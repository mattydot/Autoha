// Race tracks. Layouts (centre line, widths, racing line) come from the TUMFTM racetrack-database
// (github.com/TUMFTM/racetrack-database, LGPL-3.0). Heights are not in that data: the elevation
// profiles in assets/tracks are approximations pinned to the real corners (Eau Rouge, the
// Spielberg climb, Suzuka's crossover bridge, Zandvoort's banked turns).
import * as THREE from 'three';
import { Path, courseMats, canvasTex, courseWalls, rng, clamp, lerp } from './course.js';
import { sat, resolve } from './physics.js';
import { CARS } from './specs.js';
import { cornerGrip } from './vehicle.js';
import { surroundings } from './scenery.js';

export const TRACKS = [
  { id: 'spa', name: 'Spa-Francorchamps', country: 'Belgium', flag: '🇧🇪' },
  { id: 'monza', name: 'Monza', country: 'Italy', flag: '🇮🇹' },
  { id: 'silverstone', name: 'Silverstone', country: 'Great Britain', flag: '🇬🇧' },
  { id: 'suzuka', name: 'Suzuka', country: 'Japan', flag: '🇯🇵', wheel: true },
  { id: 'nuerburgring', name: 'Nürburgring GP', country: 'Germany', flag: '🇩🇪', castle: true },
  { id: 'hockenheim', name: 'Hockenheimring', country: 'Germany', flag: '🇩🇪', stadium: true },
  { id: 'zandvoort', name: 'Zandvoort', country: 'Netherlands', flag: '🇳🇱', dunes: true },
  { id: 'spielberg', name: 'Spielberg', country: 'Austria', flag: '🇦🇹', alps: true },
];
const KMH = 3.6, G = 9.81;
// cars the AI drives (looks only: they all get the player's car's performance, scaled by skill)
const NPC_CARS = ['m3', 'rs6', 'v10', 'v12', 'gt3', 'gtb', 'r6', 'm5b', 'w16', 'dakar'];

export class Track {
  constructor(scene, factory) {
    this.scene = scene; this.factory = factory; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.def = null; this.path = null; this.loc = { i: -1 }; this.npcs = []; this.cache = {};
  }

  async load(id) {
    if (this.def && this.def.id === id) return;
    let data = this.cache[id];
    if (!data) {
      const r = await fetch(`assets/tracks/${id}.json`);
      if (!r.ok) throw new Error(`track ${id}: HTTP ${r.status}`);
      data = this.cache[id] = await r.json();
    }
    // building the circuit and its landscape takes a moment on a phone: let the loading screen draw first
    await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 30)));
    this.clear();
    this.def = TRACKS.find((t) => t.id === id); this.data = data;
    const P = new Path(true); P.add(data.pts.map((p) => ({ x: p[0], s: p[1], wr: p[2], wl: p[3], h: p[4], sl: 0 })));
    // banking: the outside of the turn is higher
    data.pts.forEach((p, i) => { if (p[5]) P.SL[i] = -Math.sign(P.K[i] || 1) * Math.tan(p[5] * Math.PI / 180); });
    this.path = P;
    const R = new Path(true); R.add(data.race.map((q) => ({ x: q[0], s: q[1], wl: 1, wr: 1, h: 0 }))); this.race = R;
    this._limits(); this._build(); this._profile();
  }
  clear() {
    for (const c of this.npcs) this.factory && c.mesh.parent && c.mesh.parent.remove(c.mesh);
    this.npcs = [];
    this.group.traverse((o) => { if (o.isMesh || o.isInstancedMesh) { o.geometry.dispose(); } });
    this.scene.remove(this.group); this.group = new THREE.Group(); this.group.visible = false; this.scene.add(this.group);
  }
  setVisible(v) { this.group.visible = v; }

  /* ----------------------------- layout ----------------------------- */
  // how far out the barriers are on each side: room in fast corners, gravel outside slow ones,
  // never closer than halfway to another part of the track (unless that part is on a bridge)
  _limits() {
    const P = this.path, n = P.n, L = [], R = [], bridge = new Array(n).fill(false), gravL = [], gravR = [];
    const near = new Array(n).fill(0).map(() => ({ l: 1e9, r: 1e9 }));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const dij = Math.min(Math.abs(i - j), n - Math.abs(i - j)); if (dij < 25) continue;
      const dx = P.X[j] - P.X[i], ds = P.S[j] - P.S[i]; if (Math.abs(dx) > 90 || Math.abs(ds) > 90) continue;
      const d = Math.hypot(dx, ds); if (d > 90) continue;
      if (Math.abs(P.H[j] - P.H[i]) > 4) { if (P.H[i] > P.H[j] && d < 30) bridge[i] = true; continue; }
      const lat = dx * P.TS[i] - ds * P.TX[i], other = (P.WL[j] + P.WR[j]) / 2;
      if (lat > 0) near[i].r = Math.min(near[i].r, d - other); else near[i].l = Math.min(near[i].l, d - other);
    }
    // smooth the curvature a little to decide where corners are
    const ks = P.K.map((_, i) => { let a = 0; for (let k = -4; k <= 4; k++) a += P.K[P.idx(i + k)]; return a / 9; });
    this.ks = ks;
    for (let i = 0; i < n; i++) {
      const k = ks[i], fast = Math.abs(k) < 1 / 400;
      const outR = k < 0, room = fast ? 10 : clamp(8 + Math.abs(k) * 2600, 10, 30);   // outside of a corner: room to run wide
      let r = P.WR[i] + (outR ? room : 9), l = P.WL[i] + (!outR ? room : 9);
      r = Math.min(r, Math.max(P.WR[i] + 1.6, near[i].r / 2 - 1)); l = Math.min(l, Math.max(P.WL[i] + 1.6, near[i].l / 2 - 1));
      if (bridge[i]) { r = P.WR[i] + 1.4; l = P.WL[i] + 1.4; }
      R.push(r); L.push(l);
      gravR.push(Math.abs(k) > 1 / 160 && outR); gravL.push(Math.abs(k) > 1 / 160 && !outR);
    }
    // ease the barrier line: no saw teeth
    const ease = (a) => { const m = a.map((_, i) => { let v = 1e9; for (let k = -3; k <= 3; k++) v = Math.min(v, a[P.idx(i + k)]); return v; });
      return m.map((_, i) => { let s = 0; for (let k = -3; k <= 3; k++) s += m[P.idx(i + k)]; return s / 7; }); };
    this.barL = ease(L); this.barR = ease(R); this.bridge = bridge;
    const spread = (a) => a.map((_, i) => { for (let k = -5; k <= 5; k++) if (a[P.idx(i + k)]) return true; return false; });
    this.gravL = spread(gravL); this.gravR = spread(gravR);
    this.kerbL = ks.map((_, i) => { for (let k = -3; k <= 3; k++) if (Math.abs(ks[P.idx(i + k)]) > 1 / 240) return true; return false; });
    this.kerbR = this.kerbL;
    // pit side: whichever side of the start straight has more room
    let rl = 0, rr = 0; for (let k = -20; k <= 20; k++) { const i = P.idx(k); rl += Math.min(near[i].l, 200); rr += Math.min(near[i].r, 200); }
    this.pitSide = rr >= rl ? 1 : -1;
    for (let k = -30; k <= 18; k++) { const i = P.idx(k); if (this.pitSide > 0) this.barR[i] = P.WR[i] + 2.2; else this.barL[i] = P.WL[i] + 2.2; }
    this.limit = (i) => ({ l: this.barL[i] - 0.2, r: this.barR[i] - 0.2 });
  }

  /* ----------------------------- meshes ----------------------------- */
  _build() {
    const P = this.path, n = P.n, M = courseMats(), g = this.group, def = this.def, R = rng(n * 7919);
    const add = (geo, mat, shadow = false) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = shadow; g.add(m); return m; };
    // asphalt, white edge lines, start line
    add(P.strip(0, n, (i) => -P.WL[i], (i) => P.WR[i], { vScale: 9, uA: 0, uB: 2 }), M.asphalt, true);
    add(P.strip(0, n, (i) => -P.WL[i] + 0.15, (i) => -P.WL[i] + 0.45, { dy: 0.006 }), M.line);
    add(P.strip(0, n, (i) => P.WR[i] - 0.45, (i) => P.WR[i] - 0.15, { dy: 0.006 }), M.line);
    // kerbs, raised a touch
    add(P.strip(0, n, (i) => -P.WL[i] - 1.25, (i) => -P.WL[i] + 0.1, { vScale: 6, dy: 0.03, skip: (i) => !this.kerbL[i] }), M.kerb);
    add(P.strip(0, n, (i) => P.WR[i] - 0.1, (i) => P.WR[i] + 1.25, { vScale: 6, dy: 0.03, skip: (i) => !this.kerbR[i] }), M.kerb);
    // run-off: grass out to the barrier, gravel traps outside the slow corners
    add(P.strip(0, n, (i) => -this.barL[i] - 1, (i) => -P.WL[i], { vScale: 24, uA: 0, uB: 2, dy: -0.02 }), M.grass, true);
    add(P.strip(0, n, (i) => P.WR[i], (i) => this.barR[i] + 1, { vScale: 24, uA: 0, uB: 2, dy: -0.02 }), M.grass, true);
    add(P.strip(0, n, (i) => -this.barL[i] + 0.6, (i) => -P.WL[i] - 2.5, { vScale: 12, dy: 0.0, skip: (i) => !this.gravL[i] || this.barL[i] - P.WL[i] < 5 }), M.gravel);
    add(P.strip(0, n, (i) => P.WR[i] + 2.5, (i) => this.barR[i] - 0.6, { vScale: 12, dy: 0.0, skip: (i) => !this.gravR[i] || this.barR[i] - P.WR[i] < 5 }), M.gravel);
    // the run-off's outer edge tucked down into the ground
    add(P.strip(0, n, (i) => -this.barL[i] - 1, (i) => -this.barL[i] - 1, { yA: (i, l) => P.yAt(i, l) - 0.02, yB: (i, l) => P.yAt(i, l) - 4 }), M.grass);
    add(P.strip(0, n, (i) => this.barR[i] + 1, (i) => this.barR[i] + 1, { yA: (i, l) => P.yAt(i, l) - 0.02, yB: (i, l) => P.yAt(i, l) - 4 }), M.grass);
    // pit lane: asphalt between the pit wall and the garages
    const ps = this.pitSide, pitIn = (i) => { const d = P.D[i] > P.length / 2 ? P.D[i] - P.length : P.D[i]; return d > -180 && d < 108; };
    const pw = (i) => (ps > 0 ? P.WR[i] : P.WL[i]) + 2.2;
    add(P.strip(-30, 18, (i) => ps * pw(i), (i) => ps * (pw(i) + 14), { vScale: 9, dy: 0.01 }), M.asphalt, true);
    // barriers: steel Armco, concrete on the bridge and along the pit wall
    const yb = (top) => (i, lat) => P.yAt(i, lat) + top;
    const isPit = (i) => pitIn(i);
    add(P.strip(0, n, (i) => -this.barL[i], (i) => -this.barL[i], { yA: yb(0.3), yB: yb(1.05), vScale: 4, skip: (i) => this.bridge[i] || (ps < 0 && isPit(i)) }), M.armco);
    add(P.strip(0, n, (i) => this.barR[i], (i) => this.barR[i], { yA: yb(0.3), yB: yb(1.05), vScale: 4, skip: (i) => this.bridge[i] || (ps > 0 && isPit(i)) }), M.armco);
    for (const sd of [-1, 1]) {   // posts under the rail
      const posts = []; for (let i = 0; i < n; i += 1) { if (this.bridge[i]) continue; const lat = sd * (sd < 0 ? this.barL[i] : this.barR[i]) + sd * 0.12; posts.push([i, lat]); }
      const pg = new THREE.BoxGeometry(0.1, 0.9, 0.1); pg.translate(0, 0.45, 0); const im = new THREE.InstancedMesh(pg, M.steel, posts.length), mt = new THREE.Matrix4(), v = new THREE.Vector3();
      posts.forEach(([i, lat], k) => { P.at(i, lat, v); im.setMatrixAt(k, mt.makeTranslation(v.x, v.y, v.z)); }); g.add(im);
    }
    // concrete parapets on the bridge, pit wall
    for (const sd of [-1, 1]) {
      const off = (i) => sd * (sd < 0 ? this.barL[i] : this.barR[i]);
      add(P.strip(0, n, off, off, { yA: yb(-0.05), yB: yb(1.0), skip: (i) => !this.bridge[i] }), M.concrete);
      add(P.strip(0, n, off, off, { yA: (i, lat) => P.yAt(i, lat) - 12, yB: yb(-0.05), skip: (i) => !this.bridge[i] }), M.concrete);   // the bridge's sides down to the ground
    }
    add(P.strip(-30, 18, (i) => ps * pw(i), (i) => ps * pw(i), { yA: yb(-0.05), yB: yb(1.1) }), M.concrete);
    // advertising boards above the barrier on the straights
    const adGeo = M.ads.map(() => []);
    for (let i = 4; i < n; i += 22) {
      if (Math.abs(this.ks[i]) > 1 / 500 || this.bridge[i] || isPit(i)) continue;
      const sd = R() < 0.5 ? -1 : 1, k = (R() * M.ads.length) | 0, off = (j) => sd * ((sd < 0 ? this.barL[j] : this.barR[j]) + 0.15);
      adGeo[k].push(P.strip(i, i + 8, off, off, { yA: yb(1.2), yB: yb(2.05), vScale: 48, skip: (j) => this.bridge[j] }));
    }
    adGeo.forEach((l, k) => { for (const geo of l) { const uv = geo.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setX(q, q % 2); add(geo, M.ads[k]); } });

    this.keep = [];
    this._startArea(add, M);
    surroundings(this);
  }

  _startArea(add, M) {
    const P = this.path, g = this.group, v = new THREE.Vector3();
    // chequered start line
    const chk = canvasTex(256, 32, (q, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { q.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; q.fillRect(x * 16, y * 16, 16, 16); } }, false);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.2), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 }));
    const w0 = P.WL[0] + P.WR[0]; line.scale.x = w0; line.rotation.set(-Math.PI / 2, 0, -P.heading(0)); P.at(0, (P.WR[0] - P.WL[0]) / 2, line.position, 0.012); g.add(line);
    // grid boxes: two by two, 8 m apart, behind the line
    const gbox = new THREE.BoxGeometry(2.6, 0.01, 0.18), side = new THREE.BoxGeometry(0.15, 0.01, 1.2);
    for (let k = 0; k < 12; k++) { const slot = this.gridSlot(k), q = this.path.locate(slot.x, slot.s, this.path.idx(-3 - k * 2));
      for (const [geo, dl, da] of [[gbox, 0, 2.6], [side, -1.3, 2.0], [side, 1.3, 2.0]]) { const m = new THREE.Mesh(geo, M.line); const lat = q.lat + dl, i = q.i;
        P.at(i, lat, m.position, 0.01); m.position.x += P.TX[i] * da; m.position.z -= P.TS[i] * da; m.rotation.y = -P.heading(i); g.add(m); } }
    // gantry with five start lights
    const gx = new THREE.Group(), wl = P.WL[0] + 1.6, wr = P.WR[0] + 1.6;
    for (const lat of [-wl, wr]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), M.dark); P.at(0, lat, p.position, 3.5); gx.add(p); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(wl + wr, 1.0, 0.6), M.dark); P.at(0, (wr - wl) / 2, beam.position, 6.6); beam.rotation.y = -P.heading(0); gx.add(beam);
    this.lights = [];
    for (let k = 0; k < 5; k++) { const mat = new THREE.MeshStandardMaterial({ color: 0x1a0000, emissive: 0xff1a10, emissiveIntensity: 0 });
      for (const r of [0, 1]) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), mat); const lat = (k - 2) * 1.0 + (wr - wl) / 2;
        P.at(0, lat, b.position, 6.35 + r * 0.55); b.position.x -= P.TX[0] * 0.32; b.position.z += P.TS[0] * 0.32; b.rotation.y = -P.heading(0); gx.add(b); }
      this.lights.push(mat); }
    g.add(gx);
    // pit garages and a control tower on the pit side; grandstands on the other
    const ps = this.pitSide, i0 = P.idx(-28);
    const garTex = canvasTex(512, 128, (q, w, h) => { q.fillStyle = '#e8e8e4'; q.fillRect(0, 0, w, h); for (let x = 8; x < w; x += 64) { q.fillStyle = '#3c4148'; q.fillRect(x, 40, 52, 88); q.fillStyle = '#56606a'; for (let y = 44; y < h; y += 8) q.fillRect(x + 2, y, 48, 3); }
      q.fillStyle = '#16314f'; q.fillRect(0, 0, w, 26); });
    const gm = new THREE.MeshStandardMaterial({ map: garTex, roughness: 0.8 }), roofM = new THREE.MeshStandardMaterial({ color: 0xdedfe0, roughness: 0.6 });
    for (let k = -28; k < 16; k += 4) { const i = P.idx(k), lat = ps * ((ps > 0 ? P.WR[i] : P.WL[i]) + 22); const b = new THREE.Mesh(new THREE.BoxGeometry(24.5, 7, 12), [roofM, roofM, roofM, roofM, gm, gm]);
      P.at(i, lat, b.position, 3.4); b.rotation.y = -P.heading(i) - ps * Math.PI / 2; g.add(b); }
    const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 22, 10), [roofM, roofM, roofM, roofM, M.dark, M.dark]); P.at(i0, ps * ((ps > 0 ? P.WR[i0] : P.WL[i0]) + 24), tower.position, 11); tower.rotation.y = -P.heading(i0) - ps * Math.PI / 2; g.add(tower);
    this._stand(P.idx(-22), -ps, 34, 1); this._stand(P.idx(-4), -ps, 34, 1);
  }

  /** a covered grandstand facing the track at point i on side sd, `len` points long */
  _stand(i, sd, len, scale = 1) {
    const P = this.path, g = this.group;
    if (!this.crowdMat) {
      const t = canvasTex(256, 128, (q, w, h) => { q.fillStyle = '#4f5560'; q.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { q.fillStyle = `hsl(${Math.random() * 360},${40 + Math.random() * 40}%,${35 + Math.random() * 35}%)`; q.fillRect(Math.random() * w, Math.random() * h, 3, 4); } });
      this.crowdMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); this.standRoof = new THREE.MeshStandardMaterial({ color: 0xe6e6e2, roughness: 0.5, side: THREE.DoubleSide });
    }
    const off = sd < 0 ? this.barL[i] : this.barR[i], base = new THREE.Vector3(); P.at(i, sd * (off + 4), base);
    const st = new THREE.Group(), steps = 9;
    for (let k = 0; k < steps; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(len * scale, 0.9 + k * 0.9, 1.6), this.crowdMat); b.position.set(0, (0.9 + k * 0.9) / 2, -sd * 0 + k * 1.6); st.add(b); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len * scale + 2, 0.25, steps * 1.6 + 3), this.standRoof); roof.position.set(0, steps * 0.9 + 4.5, steps * 0.8); roof.rotation.x = -0.08; st.add(roof);
    for (const x of [-len / 2, 0, len / 2]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.4, steps * 0.9 + 4.5, 0.4), this.standRoof); c.position.set(x * scale, (steps * 0.9 + 4.5) / 2, steps * 1.6); st.add(c); }
    st.position.copy(base); st.rotation.y = -P.heading(i) + sd * Math.PI / 2; g.add(st);
    this.keep && this.keep.push({ x: base.x, s: -base.z, r: len * scale / 2 + 12 });
  }

  _ferris(p) {
    const g = new THREE.Group(), M = courseMats(), r = 28;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.5, 8, 48), M.white); g.add(ring);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(0.25, r, 0.25), M.white); sp.position.set(Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0); sp.rotation.z = a - Math.PI / 2; g.add(sp);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 2), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(k / 16, 0.7, 0.55) })); cab.position.set(Math.cos(a) * r, Math.sin(a) * r - 1.4, 0); g.add(cab); }
    for (const sd of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, r + 6, 0.7), M.steel); leg.position.set(sd * 9, -(r + 6) / 2 + 1, 0); leg.rotation.z = -sd * 0.3; g.add(leg); }
    g.position.set(p.x, this.groundAt(p.x, p.s) + r + 5, -p.s); g.rotation.y = 0.6; this.group.add(g);
  }
  _castle(p, y) {   // Nürburg: a keep and curtain wall on top of its hill
    const g = new THREE.Group(), stone = new THREE.MeshLambertMaterial({ color: 0x8b8478, flatShading: true });
    const keep = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 26, 10), stone); keep.position.y = 13; g.add(keep);
    for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 2), stone); const a = k / 10 * Math.PI * 2; m.position.set(Math.cos(a) * 6.8, 27, Math.sin(a) * 6.8); g.add(m); }
    for (const [x, z, w, r] of [[18, 10, 46, 0], [-12, 14, 30, 1.2], [4, -16, 40, -0.4]]) { const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 9, 2.5), stone); wall.position.set(x, 3, z); wall.rotation.y = r; g.add(wall); }
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4, 14, 8), stone); tw.position.set(-22, 6, -4); g.add(tw);
    g.position.set(p.x, y - 1.5, -p.s); this.group.add(g);
  }

  /* ----------------------------- queries ----------------------------- */
  gridSlot(k) {   // two by two behind the line, pole on the left/right alternating
    const P = this.path, d = 9 + k * 8, i = P.idx(-Math.round(d / (P.length / P.n))), lat = (k % 2 ? 1 : -1) * 2.6 + (P.WR[i] - P.WL[i]) / 2;
    return { x: P.X[i] + P.TS[i] * lat, s: P.S[i] - P.TX[i] * lat, psi: P.heading(i), i };
  }
  grip(x, s) {
    const q = this.path.locate(x, s, this.loc.i, this._g || (this._g = {})); const i = q.i;
    if (q.lat > -q.wl - 0.1 && q.lat < q.wr + 0.1) return 1;
    if (q.lat > -q.wl - 1.3 && q.lat < q.wr + 1.3 && this.kerbL[i]) return 0.95;
    if (q.lat > 0 ? this.gravR[i] && q.lat > q.wr + 2.5 : this.gravL[i] && q.lat < -q.wl - 2.5) return 0.5;
    if (this.pitSide * q.lat > 0 && Math.abs(q.lat) > (this.pitSide > 0 ? q.wr : q.wl) + 2) return 1;    // pit lane
    return 0.62;
  }
  drag(x, s) {
    const q = this.path.locate(x, s, this.loc.i, this._g || (this._g = {})); const i = q.i;
    if (q.lat > -q.wl - 1.3 && q.lat < q.wr + 1.3) return 0;
    if (q.lat > 0 ? this.gravR[i] && q.lat > q.wr + 2.5 : this.gravL[i] && q.lat < -q.wl - 2.5) return 0.55;
    return 0.12;
  }
  heightAt(x, s, hint = this.loc.i) { const q = this.path.locate(x, s, hint, this._h || (this._h = {})); return this.path.H[q.i] + (this.path.H[this.path.idx(q.i + 1)] - this.path.H[q.i]) * q.t + clamp(q.lat * q.sl, -3, 3); }

  /* ----------------------------- race ----------------------------- */
  // speed the AI can carry along the racing line: grip-limited in corners, then braking and
  // acceleration passes, like a lap-time simulation
  _profile() {
    const R = this.race, n = R.n; this.vLine = new Float32Array(n);
    const k = R.K.map((_, i) => { let a = 0; for (let q = -2; q <= 2; q++) a += R.K[R.idx(q + i)]; return Math.abs(a / 5); });
    this.kLine = k;
  }
  _speeds(spec, skill, gripMul = 1) {
    const R = this.race, n = R.n, v = new Float32Array(n), m = spec.mass, P = spec.ps * 735.5 * 0.86, vmax = spec.vmax / KMH * 0.98;
    // the same grip the player's car has (src/specs.js), downforce included
    const mu = (spec.grip ?? 1) * 1.02 * skill * gripMul, aero = (q) => 1 + Math.min(spec.aeroMax ?? 0.08, (spec.aero ?? 0.05) * (q / 69.4) ** 2);
    for (let i = 0; i < n; i++) { const k = Math.max(this.kLine[i], 1e-4); let q = Math.sqrt(mu * 1.8 * G / k); for (let it = 0; it < 4; it++) q = Math.sqrt(mu * cornerGrip(q) * aero(q) * G / k); v[i] = Math.min(vmax, q); }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = n - 1; i >= 0; i--) { const j = R.idx(i + 1), ds = 6; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * mu * G * 0.95 * ds)); }
      for (let i = 0; i < n; i++) { const j = R.idx(i + 1), ds = 6, a = Math.min(mu * G * 0.8, P / (m * Math.max(v[i], 5))) * (1 - (v[i] / vmax) ** 3); v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * Math.max(0.2, a) * ds)); }
    }
    // less skilled drivers are slower everywhere, not just in the corners (lifting early, braking early)
    const f = 1 - (1 - Math.min(1, skill)) * 0.3; for (let i = 0; i < n; i++) v[i] *= f;
    return v;
  }
  /** lap time along the racing line at this skill (for the weekly challenge's medal times) */
  lapEstimate(spec, skill) { const v = this._speeds(spec, skill); let t = 0; for (let i = 0; i < v.length; i++) t += 6 / Math.max(v[i], 5); return t; }
  /** set up a session: `race` with n AI cars, or a solo time trial */
  /** opts: laps, drivers (a fixed field for a championship: [{ name, kind, skill }]), wet (a rain race: the AI drives to the grip) */
  start(race, playerSpec, opts = {}) {
    for (const c of this.npcs) this.group.remove(c.mesh); this.npcs = [];
    const nAi = opts.drivers ? opts.drivers.length : 7, wet = opts.wet ? 0.66 : 1; this.planG = wet;
    this.race_ = race; this.laps = race ? opts.laps || 3 : 0;
    // elimination: each time the leader crosses the line (before the last lap) the last cars are out
    this.elim = race && !!opts.elim; this.outCars = []; this.elimAt = 2; this.elimN = opts.elimN || 2; this.lap = 0; this.cross = 0; this.lapStart = null; this.lapTimes = []; this.best = null; this.sectors = 0; this.finished = false; this.lastAlong = null;
    this.clock = 0; this.countdown = race ? 5.6 : 0; this.lightsOut = !race; this.loc = { i: -1 };
    const start = this.gridSlot(race ? nAi : 0);
    if (race) {
      const R = rng(Date.now() & 0xffff), names = [...AI_NAMES].sort(() => R() - 0.5);   // seven different drivers
      for (let k = 0; k < nAi; k++) {
        const dr = opts.drivers?.[k], slot = this.gridSlot(k), id = dr ? dr.kind : NPC_CARS[(k + ((R() * NPC_CARS.length) | 0)) % NPC_CARS.length];
        const mesh = this.factory.create(id); this.group.add(mesh);
        // pace is only loosely tied to the grid slot, so quicker drivers start behind slower ones and race through
        const q = this.race.locate(slot.x, slot.s, -1), skill = (dr ? dr.skill : 0.83 + 0.02 * (1 - k / nAi) + R() * 0.11) * (dr ? 0.97 + R() * 0.05 : 1);
        // each driver has a line of their own (a little left or right of the ideal line, wandering a bit
        // through the lap) and is quicker in some parts of the lap than others, so the field spreads out
        const bias = (R() - 0.5) * 2.4;
        const c = { kind: id, mesh, d: q.along, lat: q.lat, latT: bias, bias, ph: [R() * 6.28, R() * 6.28, R() * 6.28], passT: 0, v: 0, skill, speeds: this._speeds(playerSpec, skill, wet), i: q.i, cross: 0, done: false, x: slot.x, s: slot.s, psi: slot.psi,
          L: mesh.userData.L, W: mesh.userData.W, m: playerSpec.mass, I: playerSpec.mass * (mesh.userData.L ** 2 + mesh.userData.W ** 2) / 12, vx: 0, vs: 0, r: 0, hitT: 0, name: dr ? dr.name : names[k] };
        mesh.rotation.order = 'YXZ'; this.npcs.push(c);
      }
    }
    return start;
  }

  /** per frame: AI cars, start lights, lap timing. Returns events for the HUD/toasts. */
  update(dt, veh, input) {
    const ev = [], P = this.path; this.clock += dt;
    if (this.countdown > 0) {
      this.countdown -= dt; const on = Math.min(5, Math.floor(5.6 - this.countdown + 0.0));
      this.lights.forEach((m, k) => { m.emissiveIntensity = k < on ? 6 : 0; });
      if (this.countdown <= 0) { this.lightsOut = true; this.lights.forEach((m) => { m.emissiveIntensity = 0; }); ev.push({ type: 'go' }); }
      else if (on !== this._on) { this._on = on; if (on > 0) ev.push({ type: 'light', n: on }); }
    }
    // the player on the track
    P.locate(veh.x, veh.s, this.loc.i, this.loc);
    const along = this.loc.along, Lp = P.length;
    if (this.lastAlong !== null && this.lightsOut) {
      const d = along - this.lastAlong;
      if (this.sectors === 0 && along > Lp * 0.33 && along < Lp * 0.5) this.sectors = 1;
      if (this.sectors === 1 && along > Lp * 0.66 && along < Lp * 0.8) this.sectors = 2;
      if (d > Lp * 0.5) this.cross--;   // backwards over the line
      if (d < -Lp * 0.5) {   // crossed the line going forward
        this.cross++;
        if (this.lapStart === null) { this.lapStart = this.clock; this.sectors = 0; ev.push({ type: 'lapstart' }); }
        else if (this.sectors === 2) {
          const t = this.clock - this.lapStart; this.lapTimes.push(t); const pb = this.best === null || t < this.best; if (pb) this.best = t;
          this.lap++; this.lapStart = this.clock; this.sectors = 0; ev.push({ type: 'lap', t, pb });
          if (this.race_ && this.lap >= this.laps && !this.finished) { this.finished = true; this.finishT = this.clock; ev.push({ type: 'finish', pos: this.position() }); }
        } else { this.lapStart = this.clock; this.sectors = 0; ev.push({ type: 'lapreset' }); }
      }
    }
    if (this.race_ && this.lapStart === null && this.lightsOut && this.lastAlong !== null) { this.lapStart = this.clock; }
    if (this.elim && this.lightsOut && !this.finished) this._eliminate(ev);
    this.lastAlong = along;
    this._npcs(dt, veh);
    return ev;
  }
  _eliminate(ev) {
    let lead = this.cross; for (const c of this.npcs) lead = Math.max(lead, c.cross);
    if (lead < this.elimAt || this.elimAt >= this.laps) return;
    this.elimAt = lead + 1;
    const st = this.standings().filter((q) => q.finishT === null && !q.out), cut = st.slice(-this.elimN);
    for (const q of cut) {
      if (q.player) { this.playerOut = true; ev.push({ type: 'eliminated', pos: st.indexOf(q) + 1 }); continue; }
      const c = this.npcs.find((n) => n.name === q.name); if (!c) continue;
      this.group.remove(c.mesh); this.npcs.splice(this.npcs.indexOf(c), 1); this.outCars.unshift({ name: c.name, kind: c.kind, lap: lead - 1 });
      ev.push({ type: 'out', name: c.name });
    }
  }
  /** cars still in an elimination race that would be out if the leader crossed the line now */
  dangerZone() { if (!this.elim || this.elimAt >= this.laps) return false; const st = this.standings().filter((q) => !q.out); return st.slice(-this.elimN).some((q) => q.player); }
  lapTime() { return this.lapStart === null ? 0 : this.clock - this.lapStart; }
  /** race position: by line crossings and distance round the lap */
  position() {
    if (!this.race_) return 1;
    const L = this.path.length, me = this.cross * L + this.loc.along;
    let p = 1; for (const c of this.npcs) if (c.cross * L + c.along > me) p++; return p;
  }

  /** the race order with each car's progress (m), for the HUD gaps and the results table */
  standings() {
    const L = this.path.length, me = { name: null, player: true, prog: this.cross * L + this.loc.along, finishT: this.finished ? this.finishT : null, v: 0 };
    const all = [me, ...this.npcs.map((c) => ({ name: c.name, kind: c.kind, prog: c.cross * L + (c.along ?? 0), finishT: c.done ? c.finishT : null, v: c.v }))];
    // finished cars first, in the order they finished; then by distance covered
    all.sort((a, b) => (a.finishT !== null || b.finishT !== null) ? (a.finishT ?? 1e9) - (b.finishT ?? 1e9) : b.prog - a.prog);
    for (const o of this.outCars || []) all.push({ name: o.name, kind: o.kind, prog: -1, finishT: null, v: 0, out: o.lap });
    return all;
  }
  _npcs(dt, veh) {
    const R = this.race, P = this.path, n = R.n, Lr = R.length, go = this.lightsOut;
    const q = {}, tq = {};
    for (const c of this.npcs) {
      // where it is on the track (for its lap count and to stay on the asphalt)
      const i = Math.floor(c.d / Lr * n) % n, t = (c.d / Lr * n) % 1, j = R.idx(i + 1);
      const ua = c.d / Lr * 6.2832, pace = 1 + 0.04 * Math.sin(ua * 3 + c.ph[0]) + 0.025 * Math.sin(ua * 7 + c.ph[1]);
      let vt = go && !c.done ? lerp(c.speeds[i], c.speeds[j], t) * pace : 0;
      if (c.hitT > 0) { c.hitT -= dt; vt *= 0.6; }
      // traffic: the car ahead on the line (AI or player), and anyone alongside
      let gap = 1e9, lead = 0, leadLat = 0, push = 0;
      for (const o of this.npcs) {
        if (o === c) continue; let dd = o.d - c.d; if (dd < -Lr / 2) dd += Lr; if (dd > Lr / 2) dd -= Lr;
        const dl = o.lat - c.lat;
        if (dd > 0 && dd < gap && Math.abs(dl) < 2.4) { gap = dd; lead = o.v; leadLat = o.lat; }
        if (Math.abs(dd) < 5.5 && Math.abs(dl) < 2.6) push -= Math.sign(dl || (c.bias - o.bias) || 1) * (2.6 - Math.abs(dl));   // side by side: leave room
      }
      R.locate(veh.x, veh.s, c.pi ?? -1, tq); c.pi = tq.i;
      { let dd = tq.along - c.d; if (dd < -Lr / 2) dd += Lr; if (dd > Lr / 2) dd -= Lr; const dl = tq.lat - c.lat;
        if (dd > -2 && dd < gap && Math.abs(dl) < 2.4) { gap = dd; lead = veh.speed; leadLat = tq.lat; }
        if (Math.abs(dd) < 5.5 && Math.abs(dl) < 2.6) push -= Math.sign(dl || 1) * (2.6 - Math.abs(dl)); }
      const safe = 6 + c.v * 0.35;
      // slipstream: right behind another car on a straight it pulls along a little quicker
      if (gap < 40 && gap > safe * 0.6) vt *= 1.03;
      c.passT = Math.max(0, c.passT - dt);
      if (gap < safe * 3 && lead < vt) {
        // catching it: pull out to the side with more room and go round, and commit to that side for a while
        if (gap < safe * 2.2 && c.passT <= 0) { const tp = P.locate(c.x, c.s, c.ti ?? -1, q); c.ti = tp.i; const roomL = tp.wl + tp.lat, roomR = tp.wr - tp.lat; const side = roomL - roomR > 2 ? -1 : roomR - roomL > 2 ? 1 : leadLat >= c.lat ? -1 : 1; c.latT = leadLat + side * 3.2; c.passT = 2.5; }
        if (gap < safe) vt = Math.min(vt, lead * clamp(gap / safe, 0, 1));
      } else if (c.passT <= 0) c.latT += (c.bias + 0.9 * Math.sin(ua * 5 + c.ph[2]) - c.latT) * Math.min(1, dt * 0.5);   // back to its own line
      if (push) c.lat += clamp(push, -3, 3) * dt * 1.5;
      // the weather now against the weather the lap was planned for: rain that sets in slows the field like it slows you
      const wk = clamp((this.npcG ?? 1) / this.planG, 0.45, 1); vt *= Math.sqrt(wk);
      const acc = clamp((vt - c.v) * 2.2, -11 * c.skill * wk, 7 * wk);
      c.v = Math.max(0, c.v + acc * dt); c.brake = acc < -2;
      c.d = (c.d + c.v * dt) % Lr;
      c.lat += (c.latT - c.lat) * Math.min(1, dt * 1.2);
      // place it: racing line point plus the sideways offset, kept inside the track
      const i2 = Math.floor(c.d / Lr * n) % n, t2 = (c.d / Lr * n) % 1, j2 = R.idx(i2 + 1);
      const tx = lerp(R.TX[i2], R.TX[j2], t2), ts = lerp(R.TS[i2], R.TS[j2], t2), bx = lerp(R.X[i2], R.X[j2], t2), bs = lerp(R.S[i2], R.S[j2], t2);
      let x = bx + ts * c.lat, s = bs - tx * c.lat;
      const tp = P.locate(x, s, c.ti ?? -1, q); c.ti = tp.i;
      const lo = -tp.wl + c.W / 2 + 0.2, hi = tp.wr - c.W / 2 - 0.2;
      if (tp.lat < lo || tp.lat > hi) { const fix = clamp(tp.lat, lo, hi) - tp.lat; x += tp.ts * fix; s -= tp.tx * fix; c.lat += fix * 0.5; }
      c.vx = (x - c.x) / Math.max(dt, 1e-4); c.vs = (s - c.s) / Math.max(dt, 1e-4); c.x = x; c.s = s; c.psi = Math.atan2(tx, ts) + Math.atan2(c.latT - c.lat, 30) * 0.3; c.r = 0;
      if (c.along !== undefined && tp.along - c.along < -P.length / 2) c.cross++; c.along = tp.along; c.h = P.H[tp.i] + (P.H[P.idx(tp.i + 1)] - P.H[tp.i]) * tp.t + clamp(tp.lat * tp.sl, -3, 3);
      if (this.laps && c.cross > this.laps && !c.done) { c.done = true; c.finishT = this.clock; }
      // mesh
      const m = c.mesh, u = m.userData; m.position.set(x, c.h, -s); m.rotation.set(0, -c.psi, 0);
      const ga = P.H[P.idx(tp.i + 2)] - P.H[P.idx(tp.i - 2)]; m.rotation.x = Math.atan2(ga, 24) * Math.cos(c.psi - P.heading(tp.i)) * 1;
      m.rotation.z = Math.atan(tp.sl);
      const spin = c.v * dt / u.wheelR; for (const w of u.wheels) w.rotation.z -= spin;
      u.tail.emissiveIntensity = c.brake ? 6 : 0.3;
    }
  }
  /** contacts between the player and the AI cars; returns the hardest impulse */
  collide(veh, onHit) {
    for (const c of this.npcs) {
      if (Math.abs(c.x - veh.x) > 8 || Math.abs(c.s - veh.s) > 8) continue;
      const hit = sat(veh, c); if (!hit) continue;
      const pre = Math.hypot(veh.vx - c.vx, veh.vs - c.vs);
      const j = resolve(veh, c, hit, 0.15, 0.35);
      if (j > 0) { c.hitT = 1.2; c.latT = clamp(c.latT + Math.sign(c.lat - (veh.x - c.x) * 0) * 0.5, -4, 4); onHit(c, j, pre); }
      // the AI car is kinematic: take its new velocity back into its speed along the line
      const sp = Math.hypot(c.vx, c.vs); c.v = Math.max(0, Math.min(c.v, sp));
    }
  }
  walls(veh) { return courseWalls(this.path, veh, this.loc, this.limit); }
  /** back on the track where you left it, pointing the right way */
  recover(veh) {
    const P = this.path, q = P.locate(veh.x, veh.s, this.loc.i), i = q.i, lat = clamp(q.lat, -P.WL[i] + 2, P.WR[i] - 2);
    veh.reset(P.X[i] + P.TS[i] * lat, P.S[i] - P.TX[i] * lat, 0); veh.psi = P.heading(i); veh.x = P.X[i] + P.TS[i] * lat; veh.s = P.S[i] - P.TX[i] * lat; this.loc.i = i;
  }
  roadHeading() { return this.path.heading(this.loc.i < 0 ? 0 : this.loc.i); }
}
export const AI_NAMES = ['M. Weber', 'L. Hartmann', 'S. Novak', 'K. Brandt', 'A. Rossi', 'J. Lindqvist', 'T. Okada', 'R. Fischer', 'C. Dubois', 'P. Kowalski', 'D. Moreau', 'F. Bauer', 'H. Yamamoto', 'E. Varga', 'N. Schulz', 'I. Petrov', 'G. Costa', 'B. Jansen', 'V. Keller', 'O. Berg'];
