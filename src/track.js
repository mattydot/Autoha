// Race tracks. Layouts (centre line, widths, racing line) come from the TUMFTM racetrack-database
// (github.com/TUMFTM/racetrack-database, LGPL-3.0). Heights are not in that data: the elevation
// profiles in assets/tracks are approximations pinned to the real corners (Eau Rouge, the
// Spielberg climb, Suzuka's crossover bridge, Zandvoort's banked turns).
import * as THREE from 'three';
import { Path, courseMats, canvasTex, forest, courseWalls, rng, clamp, lerp } from './course.js';
import { sat, resolve } from './physics.js';
import { CARS } from './specs.js';

export const TRACKS = [
  { id: 'spa', name: 'Spa-Francorchamps', country: 'Belgium', flag: '🇧🇪', trees: 1.0, pine: 0.7, ground: [0.29, 0.42, 0.2] },
  { id: 'monza', name: 'Monza', country: 'Italy', flag: '🇮🇹', trees: 1.1, pine: 0.05, ground: [0.33, 0.45, 0.22] },
  { id: 'silverstone', name: 'Silverstone', country: 'Great Britain', flag: '🇬🇧', trees: 0.3, pine: 0.1, ground: [0.32, 0.47, 0.24] },
  { id: 'suzuka', name: 'Suzuka', country: 'Japan', flag: '🇯🇵', trees: 0.8, pine: 0.4, ground: [0.3, 0.45, 0.22], wheel: true },
  { id: 'nuerburgring', name: 'Nürburgring GP', country: 'Germany', flag: '🇩🇪', trees: 0.8, pine: 0.85, ground: [0.3, 0.43, 0.21], castle: true },
  { id: 'hockenheim', name: 'Hockenheimring', country: 'Germany', flag: '🇩🇪', trees: 1.0, pine: 0.6, ground: [0.31, 0.44, 0.22], stadium: true },
  { id: 'zandvoort', name: 'Zandvoort', country: 'Netherlands', flag: '🇳🇱', trees: 0.25, pine: 0.5, ground: [0.62, 0.58, 0.42], dunes: true },
  { id: 'spielberg', name: 'Spielberg', country: 'Austria', flag: '🇦🇹', trees: 0.6, pine: 0.8, ground: [0.31, 0.46, 0.22], alps: true },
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
    const data = this.cache[id] || (this.cache[id] = await (await fetch(`assets/tracks/${id}.json`)).json());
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

    this._startArea(add, M);
    this._terrain(add);
    this._scenery(R);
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
  }

  // ground around the track: heights blend between the nearby parts of the track, dropped just under
  // the run-off so the grass ribbons sit on it; further out the land rolls gently
  _terrain(add) {
    const P = this.path, n = P.n, def = this.def;
    let x0 = Infinity, x1 = -Infinity, s0 = Infinity, s1 = -Infinity; for (let i = 0; i < n; i++) { x0 = Math.min(x0, P.X[i]); x1 = Math.max(x1, P.X[i]); s0 = Math.min(s0, P.S[i]); s1 = Math.max(s1, P.S[i]); }
    const pad = 700; x0 -= pad; x1 += pad; s0 -= pad; s1 += pad;
    const C = 50, bucket = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(P.X[i] / C) + ',' + Math.floor(P.S[i] / C); let l = bucket.get(k); if (!l) bucket.set(k, (l = [])); l.push(i); }
    const near = (x, s, r) => { const out = []; const R = Math.ceil(r / C); const cx = Math.floor(x / C), cs = Math.floor(s / C); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const l = bucket.get((cx + a) + ',' + (cs + b)); if (l) out.push(...l); } return out; };
    this.nearIdx = near;
    let hMin = Infinity; for (const h of P.H) hMin = Math.min(hMin, h);
    const cell = 18, nx = Math.ceil((x1 - x0) / cell), ns = Math.ceil((s1 - s0) / cell);
    const pos = new Float32Array((nx + 1) * (ns + 1) * 3), col = new Float32Array((nx + 1) * (ns + 1) * 3), idx = [];
    const gc = new THREE.Color().setRGB(...def.ground), c = new THREE.Color();
    const hill = (x, s) => 6 * Math.sin(x / 310 + 1.3) * Math.sin(s / 270) + 4 * Math.sin(x / 130 + s / 170) + (def.alps ? 60 * Math.max(0, Math.sin(x / 900) * Math.sin(s / 700 + 1)) : 0) + (def.dunes ? 3 * Math.sin(x / 40) * Math.sin(s / 55) : 0);
    this.groundAt = (x, s) => {
      let wsum = 0, hsum = 0, dmin = 1e9, hnear = 0, lim = 0;
      for (const i of near(x, s, 260)) { const d = Math.hypot(P.X[i] - x, P.S[i] - s); if (d > 260) continue; const w = 1 / (d * d + 400); wsum += w; hsum += w * P.H[i]; if (d < dmin) { dmin = d; hnear = P.H[i]; lim = Math.max(this.barL[i], this.barR[i]); } }
      const base = wsum ? hsum / wsum : hMin, far = clamp((dmin - 40) / 300, 0, 1);
      let h = lerp(base, hMin - 4, wsum ? 0 : 1) + hill(x, s) * far;
      if (dmin < lim + 22) h = Math.min(h, hnear - 0.4 + Math.max(0, dmin - lim - 4) * 0.25);
      return h;
    };
    for (let a = 0; a <= ns; a++) for (let b = 0; b <= nx; b++) {
      const k = a * (nx + 1) + b, x = x0 + b * cell, s = s0 + a * cell, h = this.groundAt(x, s);
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = -s;
      const v = Math.sin(x * 0.013) * Math.sin(s * 0.011) * 0.08 + Math.sin(x * 0.05 + s * 0.04) * 0.04;
      c.copy(gc).multiplyScalar(0.92 + v); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      if (a < ns && b < nx) idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const t = add(geo, courseMats().terrain, true);
    // beyond: a wide flat apron and a ring of hills on the horizon
    const cx = (x0 + x1) / 2, cs = (s0 + s1) / 2, rad = Math.hypot(x1 - x0, s1 - s0) / 2;
    const ap = new THREE.Mesh(new THREE.RingGeometry(rad * 0.6, rad + 6000, 48, 1), new THREE.MeshLambertMaterial({ color: gc.clone().multiplyScalar(0.85) })); ap.rotation.x = -Math.PI / 2; ap.position.set(cx, hMin - 6, -cs); this.group.add(ap);
    const hillTex = canvasTex(2048, 128, (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = '#fff'; q.beginPath(); q.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) { const a = x / w * Math.PI * 2, amp = def.alps ? 2.2 : def.dunes ? 0.4 : 1; q.lineTo(x, h - 20 - amp * (30 + 30 * Math.sin(a * 3 + 1) + 18 * Math.sin(a * 7 + 2) + 9 * Math.sin(a * 17) + 5 * Math.sin(a * 41))); }
      q.lineTo(w, h); q.fill(); }, false);
    hillTex.wrapS = THREE.RepeatWrapping;
    const hills = new THREE.Mesh(new THREE.CylinderGeometry(rad + 3000, rad + 3000, 500, 48, 1, true), new THREE.MeshBasicMaterial({ map: hillTex, color: def.alps ? 0x3e5a4a : 0x34503a, transparent: true, alphaTest: 0.5, side: THREE.BackSide, fog: false }));
    hills.position.set(cx, hMin + 200, -cs); this.group.add(hills);
    this.center = { x: cx, s: cs, r: rad };
  }

  _scenery(R) {
    const P = this.path, n = P.n, def = this.def, trees = [];
    const clearOf = (x, s, d) => { for (const i of this.nearIdx(x, s, d + 30)) { const lim = Math.max(this.barL[i], this.barR[i]); if (Math.hypot(P.X[i] - x, P.S[i] - s) < lim + d) return false; } return true; };
    const N = Math.round(2600 * def.trees);
    for (let k = 0; k < N * 3 && trees.length < N; k++) {
      const i = (R() * n) | 0, sd = R() < 0.5 ? -1 : 1, dist = (sd < 0 ? this.barL[i] : this.barR[i]) + 8 + Math.pow(R(), 1.6) * 260;
      const x = P.X[i] + P.TS[i] * sd * dist, s = P.S[i] - P.TX[i] * sd * dist;
      if (!clearOf(x, s, 7)) continue;
      // clumps: woods, not a sprinkle
      const wood = Math.sin(x / 90 + 2) * Math.sin(s / 110) > -0.25 || def.trees > 0.9;
      if (!wood && R() < 0.75) continue;
      trees.push({ x, s, y: this.groundAt(x, s), size: 0.8 + R() * 0.7, kind: R() < def.pine ? 1 : 0 });
    }
    this.group.add(forest(trees));
    // landmarks
    const far = (k, d) => { const i = P.idx(k); return { i, x: P.X[i] + P.TS[i] * d, s: P.S[i] - P.TX[i] * d }; };
    if (def.wheel) this._ferris(far(-60, -this.pitSide * 160));
    if (def.castle) this._castle(far(Math.round(n * 0.3), 420));
    if (def.stadium) { for (let k = Math.round(n * 0.84); k < n - 4; k += 26) { const sd = this.ks[k] > 0 ? -1 : 1; this._stand(k, sd, 40, 1.1); this._stand(k, -sd, 30, 1); } }
    // a few grandstands at the big corners
    const ks = this.ks; const corners = []; for (let i = 0; i < n; i++) if (Math.abs(ks[i]) > 1 / 60 && Math.abs(ks[i]) >= Math.abs(ks[P.idx(i - 1)]) && Math.abs(ks[i]) >= Math.abs(ks[P.idx(i + 1)])) corners.push(i);
    for (const i of corners.slice(0, 5)) { const sd = ks[i] > 0 ? -1 : 1; if ((sd < 0 ? this.barL[i] : this.barR[i]) > 14 && !this.bridge[i]) this._stand(i, sd, 26, 1); }
  }
  _ferris(p) {
    const g = new THREE.Group(), M = courseMats(), r = 28;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.5, 8, 48), M.white); g.add(ring);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(0.25, r, 0.25), M.white); sp.position.set(Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0); sp.rotation.z = a - Math.PI / 2; g.add(sp);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 2), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(k / 16, 0.7, 0.55) })); cab.position.set(Math.cos(a) * r, Math.sin(a) * r - 1.4, 0); g.add(cab); }
    for (const sd of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, r + 6, 0.7), M.steel); leg.position.set(sd * 9, -(r + 6) / 2 + 1, 0); leg.rotation.z = -sd * 0.3; g.add(leg); }
    g.position.set(p.x, this.groundAt(p.x, p.s) + r + 5, -p.s); g.rotation.y = 0.6; this.group.add(g);
  }
  _castle(p) {   // a ruined keep on the hill above the track
    const g = new THREE.Group(), stone = new THREE.MeshLambertMaterial({ color: 0x8b8478, flatShading: true });
    const keep = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 26, 10), stone); keep.position.y = 13; g.add(keep);
    for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 2), stone); const a = k / 10 * Math.PI * 2; m.position.set(Math.cos(a) * 6.8, 27, Math.sin(a) * 6.8); g.add(m); }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(46, 8, 2.5), stone); wall.position.set(18, 4, 10); g.add(wall);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(60, 30, 14), new THREE.MeshLambertMaterial({ color: 0x3f5a2e, flatShading: true })); hill.position.y = -14; g.add(hill);
    g.position.set(p.x, this.groundAt(p.x, p.s) + 14, -p.s); this.group.add(g);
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
  _speeds(spec, skill) {
    const R = this.race, n = R.n, v = new Float32Array(n), m = spec.mass, P = spec.ps * 735.5 * 0.86, vmax = spec.vmax / KMH * 0.98;
    // the same grip the player's car has (src/specs.js), downforce included
    const mu = (spec.grip ?? 1) * 1.02 * skill, aero = (q) => 1 + Math.min(spec.aeroMax ?? 0.08, (spec.aero ?? 0.05) * (q / 69.4) ** 2);
    for (let i = 0; i < n; i++) { const k = Math.max(this.kLine[i], 1e-4); let q = Math.sqrt(mu * G / k); for (let it = 0; it < 3; it++) q = Math.sqrt(mu * aero(q) * G / k); v[i] = Math.min(vmax, q); }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = n - 1; i >= 0; i--) { const j = R.idx(i + 1), ds = 6; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * mu * G * 0.95 * ds)); }
      for (let i = 0; i < n; i++) { const j = R.idx(i + 1), ds = 6, a = Math.min(mu * G * 0.8, P / (m * Math.max(v[i], 5))) * (1 - (v[i] / vmax) ** 3); v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * Math.max(0.2, a) * ds)); }
    }
    // less skilled drivers are slower everywhere, not just in the corners (lifting early, braking early)
    const f = 1 - (1 - Math.min(1, skill)) * 0.3; for (let i = 0; i < n; i++) v[i] *= f;
    return v;
  }
  /** set up a session: `race` with n AI cars, or a solo time trial */
  start(race, playerSpec, nAi = 7) {
    for (const c of this.npcs) this.group.remove(c.mesh); this.npcs = [];
    this.race_ = race; this.laps = race ? 3 : 0; this.lap = 0; this.cross = 0; this.lapStart = null; this.lapTimes = []; this.best = null; this.sectors = 0; this.finished = false; this.lastAlong = null;
    this.clock = 0; this.countdown = race ? 5.6 : 0; this.lightsOut = !race; this.loc = { i: -1 };
    const start = this.gridSlot(race ? nAi : 0);
    if (race) {
      const R = rng(Date.now() & 0xffff);
      for (let k = 0; k < nAi; k++) {
        const slot = this.gridSlot(k), id = NPC_CARS[(k + ((R() * NPC_CARS.length) | 0)) % NPC_CARS.length];
        const mesh = this.factory.create(id); this.group.add(mesh);
        const q = this.race.locate(slot.x, slot.s, -1), skill = 0.8 + 0.12 * (1 - k / nAi) + R() * 0.03;
        const c = { kind: id, mesh, d: q.along, lat: q.lat, latT: 0, v: 0, skill, speeds: this._speeds(playerSpec, skill), i: q.i, cross: 0, done: false, x: slot.x, s: slot.s, psi: slot.psi,
          L: mesh.userData.L, W: mesh.userData.W, m: playerSpec.mass, I: playerSpec.mass * (mesh.userData.L ** 2 + mesh.userData.W ** 2) / 12, vx: 0, vs: 0, r: 0, hitT: 0, name: AI_NAMES[(k * 3 + ((R() * 20) | 0)) % AI_NAMES.length] };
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
          if (this.race_ && this.lap >= this.laps && !this.finished) { this.finished = true; ev.push({ type: 'finish', pos: this.position() }); }
        } else { this.lapStart = this.clock; this.sectors = 0; }
      }
    }
    if (this.race_ && this.lapStart === null && this.lightsOut && this.lastAlong !== null) { this.lapStart = this.clock; }
    this.lastAlong = along;
    this._npcs(dt, veh);
    return ev;
  }
  lapTime() { return this.lapStart === null ? 0 : this.clock - this.lapStart; }
  /** race position: by line crossings and distance round the lap */
  position() {
    if (!this.race_) return 1;
    const L = this.path.length, me = this.cross * L + this.loc.along;
    let p = 1; for (const c of this.npcs) if (c.cross * L + c.along > me) p++; return p;
  }

  _npcs(dt, veh) {
    const R = this.race, P = this.path, n = R.n, Lr = R.length, go = this.lightsOut;
    const q = {}, tq = {};
    for (const c of this.npcs) {
      // where it is on the track (for its lap count and to stay on the asphalt)
      const i = Math.floor(c.d / Lr * n) % n, t = (c.d / Lr * n) % 1, j = R.idx(i + 1);
      let vt = go && !c.done ? lerp(c.speeds[i], c.speeds[j], t) : 0;
      if (c.hitT > 0) { c.hitT -= dt; vt *= 0.6; }
      // traffic: the car ahead on the line (AI or player)
      let gap = 1e9, lead = 0, leadLat = 0;
      for (const o of this.npcs) { if (o === c) continue; let dd = o.d - c.d; if (dd < -Lr / 2) dd += Lr; if (dd > Lr / 2) dd -= Lr; if (dd > 0 && dd < gap && Math.abs(o.lat - c.lat) < 2.4) { gap = dd; lead = o.v; leadLat = o.lat; } }
      R.locate(veh.x, veh.s, c.pi ?? -1, tq); c.pi = tq.i; { let dd = tq.along - c.d; if (dd < -Lr / 2) dd += Lr; if (dd > Lr / 2) dd -= Lr; if (dd > -2 && dd < gap && Math.abs(tq.lat - c.lat) < 2.4) { gap = dd; lead = veh.speed; leadLat = tq.lat; } }
      const safe = 6 + c.v * 0.35;
      if (gap < safe * 3 && lead < c.v) {
        // try to go round it: pick the side with more room on the track
        if (gap < safe * 2.2) { const tp = P.locate(c.x, c.s, c.ti ?? -1, q); c.ti = tp.i; const roomL = tp.wl + tp.lat, roomR = tp.wr - tp.lat; c.latT = leadLat >= c.lat ? (roomL > 4 ? -3 : 3) : (roomR > 4 ? 3 : -3); }
        if (gap < safe) vt = Math.min(vt, lead * clamp(gap / safe, 0, 1));
      } else if (gap > safe * 4) c.latT *= Math.exp(-dt * 0.4);
      const acc = clamp((vt - c.v) * 2.2, -11 * c.skill, 7);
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
      if (this.laps && c.cross > this.laps) c.done = true;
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
const AI_NAMES = ['M. Weber', 'L. Hartmann', 'S. Novak', 'K. Brandt', 'A. Rossi', 'J. Lindqvist', 'T. Okada', 'R. Fischer', 'C. Dubois', 'P. Kowalski', 'D. Moreau', 'F. Bauer', 'H. Yamamoto', 'E. Varga', 'N. Schulz', 'I. Petrov', 'G. Costa', 'B. Jansen', 'V. Keller', 'O. Berg'];
