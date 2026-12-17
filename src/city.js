// The open-world city for Taxi: a 12 x 12 grid of blocks you can drive anywhere in. Streets cross at
// junctions (the big ones with traffic lights), blocks are lined with 4-6 storey buildings, some are
// parks or market squares, and traffic drives the grid, turning at junctions and stopping at red.
// It is a "course" like the country road (heightAt, grip, walls, collide, update, recover...), so the
// game loop drives it the same way. Coordinates as everywhere: x right, s ahead (three.js z = -s).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, rng, clamp, courseMats, forest } from './course.js';
import { EVERYDAY, setFar } from './cars.js';
import { sat, resolve } from './physics.js';

export const N = 12, P = 84, HW = 6, LO = 2.9, PAV = 3.35, KMH = 3.6;
const JB = HW + 1.2;                       // half size of a junction box (the stop lines)
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // E, N, W, S
const right = (d) => [D[d][1], -D[d][0]];
const left = (d) => (d + 1) % 4, rightOf = (d) => (d + 3) % 4;
const EVERY_SUM = EVERYDAY.reduce((a, [, w]) => a + w, 0);
function everyday(r) { let x = r() * EVERY_SUM; for (const [k, w] of EVERYDAY) if ((x -= w) < 0) return k; return 'sedan'; }
// facing direction (game vector) -> rotation.y, so an object's local +z points that way
const face = (fx, fs) => Math.atan2(fx, -fs);
export const STREETS_X = ['Goethestraße', 'Schillerstraße', 'Lindenallee', 'Bahnhofstraße', 'Mozartstraße', 'Gartenstraße', 'Hauptstraße', 'Kantstraße', 'Bergstraße', 'Rosenweg', 'Feldstraße', 'Uhlandstraße', 'Ringstraße'];
export const STREETS_S = ['Am Hafen', 'Kirchgasse', 'Marktstraße', 'Parkstraße', 'Ludwigstraße', 'Friedrichstraße', 'Königsallee', 'Wilhelmstraße', 'Brunnengasse', 'Schulstraße', 'Mühlweg', 'Turmstraße', 'Nordring'];
const lights = (i, j) => i % 3 === 0 && j % 3 === 0;

export class City {
  constructor(scene, factory, village, quality = 'high') {
    this.scene = scene; this.factory = factory; this.V = village; this.q = quality;
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.open = true; this.cars = []; this.pool = {}; this.loc = { i: 0, along: 0, lat: 0 }; this.dist = 0; this.clock = 0; this.built = false;
  }
  setVisible(v) { this.group.visible = v; }
  /** Christmas: a big tree on every market square, fairy lights along every street, lit up at night */
  setXmas(on) {
    this.wantXmas = on; if (!this.built) return;
    if (this.xmas) { this.xmas.visible = on; return; } if (!on) return;
    const g = this.xmas = new THREE.Group(); this.group.add(g);
    const green = new THREE.MeshLambertMaterial({ color: 0x1f5a2e }), trunk = new THREE.MeshLambertMaterial({ color: 0x5a3a22 }), star = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    const ball = new THREE.SphereGeometry(0.32, 8, 6), bulbCols = [0xff3040, 0xffd34a, 0x3aa0ff, 0x40e070, 0xffffff];
    const plazas = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (this.kind[i + j * N] === 'plaza') plazas.push([i, j]);
    if (!plazas.length) plazas.push([6, 5], [5, 6], [2, 7], [9, 2], [7, 8]);
    for (const [i, j] of plazas) {
      const x = (i + 0.5) * P + 26, s = (j + 0.5) * P - 20, t = new THREE.Group();
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 2.5, 8), trunk); tr.position.y = 1.25; t.add(tr);
      for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(5.2 - k * 0.95, 3.8, 10), green); c.position.y = 3.2 + k * 2.3; t.add(c); }
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), star); st.position.y = 15.6; t.add(st);
      for (let k = 0; k < 40; k++) { const h = 2.2 + Math.random() * 11, r = (5.2 - (h - 2.2) / 11 * 4.6) * 0.92, a = Math.random() * 6.28, b = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: bulbCols[k % 5] }));
        b.position.set(Math.cos(a) * r, h + 0.6, Math.sin(a) * r); t.add(b); }
      t.position.set(x, 0.17, -s); g.add(t);
    }
    // fairy lights: one instanced mesh, a string along each kerb, sagging between the poles
    const n = (N + 1) * N * 2 * 2 * 10, im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), n), m = new THREE.Matrix4(), col = new THREE.Color();
    let k = 0;
    for (let a = 0; a <= N; a++) for (let b = 0; b < N; b++) for (const side of [-1, 1]) for (let q = 0; q < 10; q++) {
      const u = b * P + HW + 4 + q * (P - 2 * HW - 8) / 9, y = 5.2 - Math.sin((q % 5) / 4 * Math.PI) * 0.6, o = a * P + side * (HW + 0.6);
      for (const [x, s] of [[o, u], [u, o]]) { if (k >= n) break; m.makeTranslation(x, y, -s); im.setMatrixAt(k, m); im.setColorAt(k, col.setHex(bulbCols[(k + a) % 5])); k++; }
    }
    im.count = k; im.frustumCulled = false; g.add(im);
  }
  get size() { return N * P; }

  /* ------------------------------ layout ------------------------------ */
  _layout() {
    const R = rng(4711); this.kind = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.kind.push('b');
    const set = (i, j, k) => { this.kind[i + j * N] = k; };
    set(5, 5, 'church'); set(6, 5, 'plaza'); set(5, 6, 'plaza');
    for (const [i, j] of [[1, 2], [2, 2], [9, 8], [8, 1], [3, 9], [10, 4], [6, 10]]) set(i, j, 'park');
    for (const [i, j] of [[2, 7], [9, 2], [7, 8]]) set(i, j, 'plaza');
    this.R = R;
  }
  _build() {
    if (this.built) return; this.built = true; this._layout();
    const V = this.V, M = courseMats(), g = this.group, S = N * P;
    // ---- ground: asphalt everywhere, the blocks on top ----
    const asphalt = M.asphalt.clone(); asphalt.map = M.asphalt.map.clone(); asphalt.map.wrapS = asphalt.map.wrapT = THREE.RepeatWrapping; asphalt.map.repeat.set((S + 400) / 12, (S + 400) / 12); asphalt.map.needsUpdate = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(S + 400, S + 400), asphalt); ground.rotation.x = -Math.PI / 2; ground.position.set(S / 2, 0, -S / 2); g.add(ground);
    const pave = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (q, w, h) => { q.fillStyle = '#a8a49c'; q.fillRect(0, 0, w, h); for (let k = 0; k < 2500; k++) { const v = 140 + Math.random() * 50 | 0; q.fillStyle = `rgba(${v},${v - 2},${v - 6},0.5)`; q.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      q.fillStyle = 'rgba(60,58,54,0.45)'; for (let k = 0; k <= 4; k++) { q.fillRect(0, k * h / 4, w, 2); q.fillRect(k * w / 4, 0, 2, h); } }), roughness: 0.9 });
    const cobble = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (q, w, h) => { q.fillStyle = '#8a8378'; q.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) for (let x = (y / 10) % 2 * 6; x < w; x += 12) { const v = 120 + Math.random() * 50 | 0; q.fillStyle = `rgb(${v},${v - 6},${v - 14})`; q.fillRect(x + 1, y + 1, 10, 8); } }), roughness: 0.95 });
    const slabs = [], greens = [], plazas = [];
    const blockGeo = (i, j, y, inset) => { const w = P - 2 * HW - 2 * inset, b = new THREE.BoxGeometry(w, y, w); b.translate(i * P + P / 2, y / 2, -(j * P + P / 2)); return b; };
    // the outer ring: one more row of blocks around the city, so it does not end in nothing
    this.blocks = [];
    for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) {
      const inside = i >= 0 && j >= 0 && i < N && j < N, k = inside ? this.kind[i + j * N] : 'ring';
      this.blocks.push({ i, j, k }); slabs.push(blockGeo(i, j, 0.15, 0));
      if (k === 'park') greens.push(blockGeo(i, j, 0.17, PAV));
      if (k === 'plaza' || k === 'church') plazas.push(blockGeo(i, j, 0.17, PAV));
    }
    g.add(new THREE.Mesh(mergeGeometries(slabs.map((b) => b.toNonIndexed())), pave));
    if (greens.length) g.add(new THREE.Mesh(mergeGeometries(greens.map((b) => b.toNonIndexed())), M.grass));
    if (plazas.length) g.add(new THREE.Mesh(mergeGeometries(plazas.map((b) => b.toNonIndexed())), cobble));
    // ---- markings: dashed centre lines, stop lines and zebra crossings at the lights ----
    const marks = [], quad = (x, s, w, l, rot) => { const q = new THREE.PlaneGeometry(w, l); q.rotateX(-Math.PI / 2); q.rotateY(rot); q.translate(x, 0.02, -s); marks.push(q); };
    for (let a = 0; a <= N; a++) for (let b = 0; b < N; b++) {
      for (let u = JB + 3; u < P - JB - 3; u += 9) { quad(a * P, b * P + u + 1.5, 0.15, 3, 0); quad(b * P + u + 1.5, a * P, 0.15, 3, Math.PI / 2); }
    }
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      if (!lights(i, j)) continue;
      for (let d = 0; d < 4; d++) { const [dx, ds] = D[d], [rx, rs] = right(d), x = i * P - dx * JB, s = j * P - ds * JB;
        if (i * P - dx * P < -1 || i * P - dx * P > N * P + 1 || j * P - ds * P < -1 || j * P - ds * P > N * P + 1) continue;
        quad(x + rx * HW / 2, s + rs * HW / 2, dx ? 0.4 : HW, dx ? HW : 0.4, 0);   // stop line on the approach lane
        for (let k = -HW + 0.5; k < HW; k += 1.1) quad(x - dx * 2.4 + rx * k, s - ds * 2.4 + rs * k, dx ? 3 : 0.55, dx ? 0.55 : 3, 0);   // zebra
      }
    }
    g.add(new THREE.Mesh(mergeGeometries(marks), M.line));
    this._lights(); this._districts();
  }
  // traffic lights: a pole on the corner before each approach, the head facing the cars that come
  _lights() {
    const g = this.group, poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 3.4, 6), headGeo = new THREE.BoxGeometry(0.42, 1.1, 0.32), lampGeo = new THREE.SphereGeometry(0.11, 8, 6);
    const poles = [], heads = [], lamps = {};   // lamps[group][axis][colour] -> matrices
    this.lampMats = {};
    for (let gq = 0; gq < 2; gq++) for (const ax of ['x', 's']) for (const c of ['r', 'a', 'g']) { const col = { r: 0xff2a1a, a: 0xffa000, g: 0x2aff6a }[c]; this.lampMats[gq + ax + c] = new THREE.MeshBasicMaterial({ color: col }); lamps[gq + ax + c] = []; }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      if (!lights(i, j)) continue; const gq = ((i + j) / 3) % 2;
      for (let d = 0; d < 4; d++) { const [dx, ds] = D[d], [rx, rs] = right(d);
        const px = i * P - dx * (JB + 0.4) + rx * (HW + 0.7), ps = j * P - ds * (JB + 0.4) + rs * (HW + 0.7), rot = face(-dx, -ds); q.setFromAxisAngle(up, rot);
        poles.push(m4.clone().compose(new THREE.Vector3(px, 1.7, -ps), q, one)); heads.push(m4.clone().compose(new THREE.Vector3(px, 3.3, -ps), q, one));
        const ax = dx ? 'x' : 's'; [['r', 3.65], ['a', 3.3], ['g', 2.95]].forEach(([c, y]) => lamps[gq + ax + c].push(m4.clone().compose(new THREE.Vector3(px - dx * 0.17, y, -(ps - ds * 0.17)), q, one)));
      }
    }
    const inst = (geo, mat, list) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, k) => im.setMatrixAt(k, m)); im.computeBoundingSphere(); g.add(im); return im; };
    const dark = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.6 });
    inst(poleGeo, dark, poles); inst(headGeo, dark, heads); for (const k in lamps) inst(lampGeo, this.lampMats[k], lamps[k]);
  }
  _lampsUpdate() {
    for (let gq = 0; gq < 2; gq++) for (const ax of ['x', 's']) { const st = this._state(gq, ax);
      for (const c of ['r', 'a', 'g']) { const on = st === c || (st === 'ra' && (c === 'r' || c === 'a')); this.lampMats[gq + ax + c].color.setHex(on ? { r: 0xff2a1a, a: 0xffa000, g: 0x2aff6a }[c] : 0x1a1a1a); } }
  }
  // two-phase lights, 26 s: along x first, then along s; the second group runs 6 s later
  _state(gq, ax) {
    const t = (this.clock + gq * 6) % 26;
    if (ax === 'x') return t < 10 ? 'g' : t < 12.5 ? 'a' : t < 13 ? 'r' : t < 25.5 ? 'r' : 'ra';
    return t < 12.5 ? 'r' : t < 13 ? 'ra' : t < 23 ? 'g' : t < 25.5 ? 'a' : 'r';
  }
  light(i, j, ax) { return lights(i, j) ? this._state(((i + j) / 3) % 2, ax) : null; }

  /* ------------------------------ buildings ------------------------------ */
  // the city is cut into 2 x 2-block districts. Near the car a district shows its detailed houses
  // (instanced per house template), further away a cheap version: one box per house with painted windows.
  _districts() {
    const V = this.V, temps = V.cities, R = this.R, box = new THREE.Box3();
    for (const t of temps) if (!t.userData.h) { box.setFromObject(t); t.userData.h = box.max.y; }
    this.items = { lamp: V.F.lamp, tree: V.F.streetTree, cafe: V.F.cafe, bench: V.F.bench, bollard: V.F.bollard, fountain: V.F.fountain, busStop: V.F.busStop, maypole: V.F.maypole };
    V.item('lamp'); V.ped(); V.stall();   // make sure the furniture exists
    this.items.cafe = V.F.cafe; const peds = V.F.peds, stalls = V.F.stalls;
    const DS = 2, nd = Math.ceil((N + 2) / DS); this.dist_ = [];
    const lod = this._lodMat();
    const districts = new Map(), get = (bi, bj) => { const k = Math.floor((bi + 1) / DS) + ',' + Math.floor((bj + 1) / DS); if (!districts.has(k)) districts.set(k, { k, near: new Map(), lodGeo: [], cx: 0, cs: 0, n: 0, trees: [] }); return districts.get(k); };
    const add = (dd, tmpl, x, s, rot, y = 0.15) => { const key = tmpl.uuid; if (!dd.near.has(key)) dd.near.set(key, { t: tmpl, m: [] }); const o = new THREE.Object3D(); o.position.set(x, y, -s); o.rotation.y = rot; o.updateMatrix(); dd.near.get(key).m.push(o.matrix.clone()); };
    const WALLC = ['#e8c07a', '#d98a6a', '#9cc4d8', '#e6dcc8', '#b8d08a', '#e8a0a8', '#f0e0a0', '#c8b8e0', '#d0d0d0', '#f2c49a'];
    for (const B of this.blocks) {
      const dd = get(B.i, B.j), x0 = B.i * P + HW, s0 = B.j * P + HW, x1 = (B.i + 1) * P - HW, s1 = (B.j + 1) * P - HW, cx = (x0 + x1) / 2, cs = (s0 + s1) / 2;
      dd.cx += cx; dd.cs += cs; dd.n++;
      // the four sides: where they run, which way the fronts face
      const sides = [{ ax: 'x', a: x0 + PAV, b: x1 - PAV, at: s0, f: [0, -1] }, { ax: 'x', a: x0 + PAV, b: x1 - PAV, at: s1, f: [0, 1] }, { ax: 's', a: s0 + PAV + 13, b: s1 - PAV - 13, at: x0, f: [-1, 0] }, { ax: 's', a: s0 + PAV + 13, b: s1 - PAV - 13, at: x1, f: [1, 0] }];
      const pos = (sd, u, inset) => sd.ax === 'x' ? [u, sd.at - sd.f[1] * inset] : [sd.at - sd.f[0] * inset, u];
      if (B.k === 'b' || B.k === 'ring') {
        for (const sd of sides) { let u = sd.a + 0.3;
          while (true) { const t = temps[(R() * temps.length) | 0], w = t.userData.w; if (u + w > sd.b - 0.2) break;
            const [x, s] = pos(sd, u + w / 2, PAV + 6.5); add(dd, t, x, s, face(sd.f[0], sd.f[1]));
            dd.lodGeo.push(this._lodBox(w, t.userData.h, 13, x, s, face(sd.f[0], sd.f[1]), WALLC[(R() * WALLC.length) | 0])); u += w + (R() < 0.06 ? 3 : 0.05); }
        }
        // the courtyard is hidden behind the houses: a flat roof over it keeps the skyline solid
        const inner = P - 2 * HW - 2 * (PAV + 13); if (inner > 1) dd.lodGeo.push(this._lodBox(inner, 9, inner, cx, cs, 0, '#8a857c', true));
      } else if (B.k === 'park') {
        for (let k = 0; k < 26; k++) dd.trees.push({ x: x0 + PAV + 3 + R() * (x1 - x0 - 2 * PAV - 6), s: s0 + PAV + 3 + R() * (s1 - s0 - 2 * PAV - 6), y: 0.15, size: 0.9 + R() * 0.6, kind: R() < 0.25 ? 1 : 0 });
        if (this.items.fountain) add(dd, this.items.fountain, cx, cs, 0, 0.17);
        for (const sd of sides) for (let u = sd.a + 8; u < sd.b - 6; u += 16) { const [x, s] = pos(sd, u, PAV + 1.5); add(dd, this.items.bench, x, s, face(sd.f[0], sd.f[1]), 0.17); }
      } else {   // market squares, and the old church in the middle
        if (B.k === 'church') { const c = V.church; add(dd, c, cx, cs, 0, 0.17); }
        else { for (let k = 0; k < 8; k++) add(dd, stalls[k % stalls.length], cx - 18 + (k % 4) * 12, cs + (k < 4 ? -9 : 9), k < 4 ? 0 : Math.PI, 0.17);
          for (let k = 0; k < 6; k++) add(dd, this.items.cafe, cx - 20 + k * 8, cs + 22, 0, 0.17);
          if (this.items.maypole) add(dd, this.items.maypole, cx, cs, 0, 0.17); }
        for (let k = 0; k < 16; k++) add(dd, peds[k % peds.length], cx + (R() - 0.5) * 50, cs + (R() - 0.5) * 50, R() * 6.28, 0.17);
      }
      // the pavement: lamps on the kerb, trees in planters, people, the odd café table
      for (const sd of [{ ax: 'x', a: x0, b: x1, at: s0, f: [0, -1] }, { ax: 'x', a: x0, b: x1, at: s1, f: [0, 1] }, { ax: 's', a: s0, b: s1, at: x0, f: [-1, 0] }, { ax: 's', a: s0, b: s1, at: x1, f: [1, 0] }]) {
        const rot = face(sd.f[0], sd.f[1]);
        for (let u = sd.a + 6; u < sd.b - 4; u += 24) { const [x, s] = pos(sd, u, 0.6); add(dd, this.items.lamp, x, s, rot); }
        for (let u = sd.a + 18; u < sd.b - 6; u += 24) { const [x, s] = pos(sd, u, 1.9); add(dd, this.items.tree, x, s, rot); }
        if (B.k !== 'park') for (let u = sd.a + 4; u < sd.b - 4; u += 6 + R() * 10) { const [x, s] = pos(sd, u, 1.6 + R() * 1.4); add(dd, peds[(R() * peds.length) | 0], x, s, rot + Math.PI / 2 + (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.6); }
        if (B.k === 'b' && R() < 0.35) { const u = sd.a + 10 + R() * (sd.b - sd.a - 20); for (let k = 0; k < 3; k++) { const [x, s] = pos(sd, u + k * 2.6, 2.4); add(dd, this.items.cafe, x, s, rot); } }
        if (B.k === 'b' && R() < 0.12 && this.items.busStop) { const [x, s] = pos(sd, (sd.a + sd.b) / 2, 2.3); add(dd, this.items.busStop, x, s, rot); }
      }
    }
    // build each district: near (instanced detail) and far (one merged box mesh)
    this.districts = [];
    for (const dd of districts.values()) {
      dd.cx /= dd.n; dd.cs /= dd.n; const near = new THREE.Group(), far = new THREE.Group();
      for (const { t, m } of dd.near.values()) for (const ch of t.children) { if (!ch.isMesh) continue; const im = new THREE.InstancedMesh(ch.geometry, ch.material, m.length); m.forEach((mm, k) => im.setMatrixAt(k, mm)); im.computeBoundingSphere(); near.add(im); }
      if (dd.trees.length) near.add(forest(dd.trees));
      if (dd.lodGeo.length) { const lg = new THREE.Mesh(mergeGeometries(dd.lodGeo), lod); lg.geometry.computeBoundingSphere(); far.add(lg); }
      near.visible = false; this.group.add(near); this.group.add(far);
      this.districts.push({ cx: dd.cx, cs: dd.cs, near, far, half: DS * P / 2 });
    }
  }
  _lodMat() {
    if (this.lodMat) return this.lodMat;
    const tex = canvasTex(64, 64, (q, w, h) => { q.fillStyle = '#ffffff'; q.fillRect(0, 0, w, h); q.fillStyle = '#4d5a6a'; q.fillRect(16, 14, 32, 34); q.fillStyle = 'rgba(0,0,0,0.12)'; q.fillRect(0, 58, w, 6); });
    const lit = canvasTex(64, 64, (q, w, h) => { q.fillStyle = '#000'; q.fillRect(0, 0, w, h); q.fillStyle = '#ffd27a'; q.fillRect(16, 14, 32, 34); });
    tex.wrapS = tex.wrapT = lit.wrapS = lit.wrapT = THREE.RepeatWrapping;
    return (this.lodMat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.9, emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 0 }));
  }
  // one house as a box: windows every 2.4 m and 3 m, the roof plain
  _lodBox(w, h, d, x, s, rot, col, roof = false) {
    const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(), uv = b.attributes.uv, pos = b.attributes.position, c = new THREE.Color(col), cols = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const f = (k / 6) | 0, X = pos.getX(k), Y = pos.getY(k), Z = pos.getZ(k);   // faces: +x, -x, +y, -y, +z, -z
      let u = 0, v = 0; if (f === 0 || f === 1) { u = Z / 2.4; v = (Y + h / 2 - 1) / 3; } else if (f === 4 || f === 5) { u = X / 2.4; v = (Y + h / 2 - 1) / 3; }
      if (roof || f === 2 || f === 3) { u = 0.05; v = 0.05; }
      uv.setXY(k, u, v); const k2 = f === 2 || roof ? 0.6 : 1; cols[k * 3] = c.r * k2; cols[k * 3 + 1] = c.g * k2; cols[k * 3 + 2] = c.b * k2;
    }
    b.setAttribute('color', new THREE.BufferAttribute(cols, 3)); b.rotateY(rot); b.translate(x, h / 2 + 0.15, -s); return b;
  }
  setNight(n) { if (this.lodMat) this.lodMat.emissiveIntensity = n * 0.9; }
  _stream(veh, all) {
    const near = this.q === 'low' ? 70 : 110;
    for (const d of this.districts) { const dx = Math.max(0, Math.abs(veh.x - d.cx) - d.half), ds = Math.max(0, Math.abs(veh.s - d.cs) - d.half), dist = Math.hypot(dx, ds), on = dist < near;
      if (d.near.visible !== on) { d.near.visible = on; d.far.visible = !on; } d.far.visible = !on && dist < 700; }
  }

  /* ------------------------------ the run ------------------------------ */
  start() {
    this._build(); if (this.wantXmas !== undefined) this.setXmas(this.wantXmas); for (const c of this.cars) this._release(c); this.cars = []; this.clock = 0; this.dist = 0;
    this.Rt = rng((Math.random() * 1e9) | 0);
    const i = 4, j = 3, x = i * P + LO, s = j * P + JB + 6;   // northbound, just past a junction
    this.loc = { i: 0, along: 0, lat: LO }; this.prev = { x, s }; this.redSeen = null;
    this._stream({ x, s }, true); for (let k = 0; k < 24; k++) this._spawn({ x, s }, true);
    return { x, s, psi: 0, i: 0 };
  }
  update(dt, veh) {
    const ev = []; this.clock += dt; this._lampsUpdate();
    const lx = veh.x - Math.round(veh.x / P) * P, ls = veh.s - Math.round(veh.s / P) * P;
    this.loc.lat = Math.min(Math.abs(lx), Math.abs(ls)); this.loc.along += veh.speed * dt; this.dist += veh.speed * dt;
    if ((this.sT = (this.sT || 0) - dt) <= 0) { this.sT = 0.25; this._stream(veh); }
    // red light: entering a junction box along an axis that has red
    const i = Math.round(veh.x / P), j = Math.round(veh.s / P), inBox = (x, s) => Math.abs(x - i * P) < JB && Math.abs(s - j * P) < JB;
    if (inBox(veh.x, veh.s) && !inBox(this.prev.x, this.prev.s) && lights(i, j) && veh.speed > 3) {
      const ax = Math.abs(this.prev.x - i * P) > Math.abs(this.prev.s - j * P) ? 'x' : 's', st = this.light(i, j, ax);
      if ((st === 'r' || st === 'ra') && this.redSeen !== i + ',' + j) { this.redSeen = i + ',' + j; ev.push({ type: 'redlight' }); }
    }
    if (!inBox(veh.x, veh.s) && this.redSeen === i + ',' + j && !inBox(this.prev.x, this.prev.s)) this.redSeen = null;
    this.prev.x = veh.x; this.prev.s = veh.s;
    this._traffic(dt, veh);
    return ev;
  }
  /** the street name under the car */
  street(x, s) { const lx = Math.abs(x - Math.round(x / P) * P), ls = Math.abs(s - Math.round(s / P) * P);
    return lx < ls ? STREETS_X[clamp(Math.round(x / P), 0, N)] : STREETS_S[clamp(Math.round(s / P), 0, N)]; }
  limit() { return 50; }
  biome() { return 'city'; }
  heightAt() { return 0; }
  grip() { return 1; }
  drag() { return 0; }
  passes() { return []; }
  onRoad(x, s) { const lx = x - Math.floor(x / P) * P, ls = s - Math.floor(s / P) * P, S = N * P;
    if (x < -HW || s < -HW || x > S + HW || s > S + HW) return false; return lx < HW || lx > P - HW || ls < HW || ls > P - HW; }
  roadHeading() {
    const v = this._veh; if (!v) return 0; const lx = Math.abs(v.x - Math.round(v.x / P) * P), ls = Math.abs(v.s - Math.round(v.s / P) * P);
    if (lx < JB && ls < JB) return v.psi;   // in a junction any way is fine
    const opts = lx < ls ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2]; const wr = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    return Math.abs(wr(v.psi - opts[0])) < Math.abs(wr(v.psi - opts[1])) ? opts[0] : opts[1];
  }
  recover(veh) {
    const lx = veh.x - Math.round(veh.x / P) * P, ls = veh.s - Math.round(veh.s / P) * P; let x, s, psi;
    if (Math.abs(lx) <= Math.abs(ls)) { const north = Math.cos(veh.psi) >= 0; x = Math.round(veh.x / P) * P + (north ? LO : -LO); s = clamp(veh.s, -HW, N * P + HW); psi = north ? 0 : Math.PI; }
    else { const east = Math.sin(veh.psi) >= 0; s = Math.round(veh.s / P) * P + (east ? -LO : LO); x = clamp(veh.x, -HW, N * P + HW); psi = east ? Math.PI / 2 : -Math.PI / 2; }
    veh.reset(x, s, 0); veh.psi = psi; veh.x = x; veh.s = s;
  }
  // everything off the streets is solid (the kerb), and so is the edge of the city
  walls(veh) {
    this._veh = veh; let best = null; const S = N * P, cs = this._corners(veh);
    for (const p of cs) {
      const [x, s] = p; let n = null, depth = 0;
      if (x < -HW) { n = [-1, 0]; depth = -HW - x; } else if (x > S + HW) { n = [1, 0]; depth = x - S - HW; }
      else if (s < -HW) { n = [0, -1]; depth = -HW - s; } else if (s > S + HW) { n = [0, 1]; depth = s - S - HW; }
      else { const lx = x - Math.floor(x / P) * P, ls = s - Math.floor(s / P) * P;
        if (lx < HW || lx > P - HW || ls < HW || ls > P - HW) continue;
        const c = [[lx - HW, [1, 0]], [P - HW - lx, [-1, 0]], [ls - HW, [0, 1]], [P - HW - ls, [0, -1]]].sort((a, b) => a[0] - b[0])[0]; depth = c[0]; n = c[1]; }
      const W = { x: p[0] + n[0], s: p[1] + n[1], vx: 0, vs: 0, r: 0, m: Infinity, I: Infinity, psi: 0 };
      const jj = resolve(veh, W, { n, depth, p }, 0.2, 0.35); if (!best || jj > best.j) best = { j: jj, n, p, depth };
    }
    return best;
  }
  _corners(b) { const sn = Math.sin(b.psi), c = Math.cos(b.psi), hl = b.L / 2, hw = b.W / 2, fx = sn * hl, fs = c * hl, rx = c * hw, rs = -sn * hw;
    return [[b.x + fx + rx, b.s + fs + rs], [b.x + fx - rx, b.s + fs - rs], [b.x - fx - rx, b.s - fs - rs], [b.x - fx + rx, b.s - fs + rs]]; }
  collide(veh, onHit) {
    for (const c of this.cars) {
      if (Math.abs(c.x - veh.x) > 9 || Math.abs(c.s - veh.s) > 9) continue;
      const hit = sat(veh, c); if (!hit) continue;
      const pre = Math.hypot(veh.vx - c.vx, veh.vs - c.vs), j = resolve(veh, c, hit, 0.15, 0.35);
      if (j > 0) { if (j / c.m > 3 || pre > 8) c.crashed = true; onHit(c, j, pre); }
    }
  }

  /* ------------------------------ traffic ------------------------------ */
  _get(kind) { const p = this.pool[kind] || (this.pool[kind] = []); const m = p.pop() || this.factory.create(kind); m.visible = true; m.rotation.set(0, 0, 0); this.group.add(m); return m; }
  _release(c) { this.group.remove(c.mesh); (this.pool[c.kind] || (this.pool[c.kind] = [])).push(c.mesh); }
  _valid(i, j, d) { const a = i + D[d][0], b = j + D[d][1]; return a >= 0 && b >= 0 && a <= N && b <= N; }
  _spawn(veh, any) {
    const R = this.Rt;
    for (let tries = 0; tries < 12; tries++) {
      const i = (R() * (N + 1)) | 0, j = (R() * (N + 1)) | 0, d = (R() * 4) | 0; if (!this._valid(i, j, d)) continue;
      const u = 6 + R() * (P - 2 * JB - 12), mx = i * P + D[d][0] * (JB + u), ms = j * P + D[d][1] * (JB + u), dist = Math.hypot(mx - veh.x, ms - veh.s);
      if (dist > 380 || dist < (any ? 25 : 140)) continue;
      if (this.cars.some((c) => c.i === i && c.j === j && c.d === d && Math.abs(c.u - u) < 12)) continue;
      const kind = R() < 0.1 ? 'van' : R() < 0.05 ? 'bus' : everyday(R), mesh = this._get(kind);
      const c = { kind, mesh, i, j, d, u, turn: false, nd: d, v: 8, vd: (40 + R() * 14) / KMH, x: 0, s: 0, psi: 0, L: mesh.userData.L, W: mesh.userData.W, m: kind === 'bus' ? 9000 : 1500, I: 1500 * 6, vx: 0, vs: 0, r: 0, crashed: false };
      this._next(c); this._place(c, 0); this.cars.push(c); return;
    }
  }
  // at the start of each street the car decides where it turns at the end of it
  _next(c) {
    const R = this.Rt, a = c.i + D[c.d][0], b = c.j + D[c.d][1], opts = [];
    if (this._valid(a, b, c.d)) opts.push([c.d, 0.55]); if (this._valid(a, b, left(c.d))) opts.push([left(c.d), 0.2]); if (this._valid(a, b, rightOf(c.d))) opts.push([rightOf(c.d), 0.25]);
    let x = R() * opts.reduce((q, o) => q + o[1], 0); c.nd = opts[0][0]; for (const [d, w] of opts) if ((x -= w) < 0) { c.nd = d; break; }
  }
  _edgeLen() { return P - 2 * JB; }
  _turnPts(c) {   // entry B, control C, exit E of the turn at the end of the current street
    const a = c.i + D[c.d][0], b = c.j + D[c.d][1], [rx, rs] = right(c.d), [qx, qs] = right(c.nd);
    const B = [a * P - D[c.d][0] * JB + rx * LO, b * P - D[c.d][1] * JB + rs * LO], E = [a * P + D[c.nd][0] * JB + qx * LO, b * P + D[c.nd][1] * JB + qs * LO];
    const C = c.nd === c.d ? [(B[0] + E[0]) / 2, (B[1] + E[1]) / 2] : D[c.d][0] ? [E[0], B[1]] : [B[0], E[1]];
    let len = 0, px = B[0], ps = B[1]; for (let k = 1; k <= 8; k++) { const t = k / 8, x = (1 - t) * (1 - t) * B[0] + 2 * (1 - t) * t * C[0] + t * t * E[0], s = (1 - t) * (1 - t) * B[1] + 2 * (1 - t) * t * C[1] + t * t * E[1]; len += Math.hypot(x - px, s - ps); px = x; ps = s; }
    return { B, C, E, len, a, b };
  }
  _place(c, dt) {
    let x, s, fx, fs;
    if (!c.turn) { const [rx, rs] = right(c.d); x = c.i * P + D[c.d][0] * (JB + c.u) + rx * LO; s = c.j * P + D[c.d][1] * (JB + c.u) + rs * LO; fx = D[c.d][0]; fs = D[c.d][1]; }
    else { const T = c.T, t = clamp(c.u / T.len, 0, 1), m = 1 - t; x = m * m * T.B[0] + 2 * m * t * T.C[0] + t * t * T.E[0]; s = m * m * T.B[1] + 2 * m * t * T.C[1] + t * t * T.E[1];
      fx = 2 * m * (T.C[0] - T.B[0]) + 2 * t * (T.E[0] - T.C[0]); fs = 2 * m * (T.C[1] - T.B[1]) + 2 * t * (T.E[1] - T.C[1]); }
    if (dt > 0) { c.vx = (x - c.x) / dt; c.vs = (s - c.s) / dt; }
    c.x = x; c.s = s; c.psi = Math.atan2(fx, fs);
  }
  _traffic(dt, veh) {
    const want = this.q === 'low' ? 16 : 26;
    if ((this.spT = (this.spT || 0) - dt) <= 0 && this.cars.length < want) { this.spT = 0.3; this._spawn(veh, false); }
    for (const c of this.cars) {
      if (c.crashed) { const sp = Math.hypot(c.vx, c.vs); if (sp > 0.05) { const dd = Math.min(sp, 7 * dt); c.vx -= c.vx / sp * dd; c.vs -= c.vs / sp * dd; } else c.vx = c.vs = 0;
        c.r *= Math.exp(-dt * 2); c.psi += c.r * dt; c.x += c.vx * dt; c.s += c.vs * dt; c.v = 0; }
      else {
        const fx = Math.sin(c.psi), fs = Math.cos(c.psi); let gap = 1e9, lead = 0;
        const look = (o, ox, os, ov) => { const rx = ox - c.x, rs = os - c.s, al = rx * fx + rs * fs, lt = Math.abs(rx * fs - rs * fx); if (al > 0 && al < 40 && lt < 2.3) { const g = al - (c.L + o.L) / 2; if (g < gap) { gap = g; lead = ov; } } };
        for (const o of this.cars) if (o !== c) look(o, o.x, o.s, o.crashed ? 0 : o.v * Math.max(0, Math.cos(o.psi - c.psi)));
        look(veh, veh.x, veh.s, Math.max(0, veh.vx * fx + veh.vs * fs));
        let vt = c.turn ? (c.nd === c.d ? c.vd : 6.5) : c.vd;
        if (!c.turn) {   // the junction ahead: lights, or slow down for a turn
          const toB = this._edgeLen() - c.u, a = c.i + D[c.d][0], b = c.j + D[c.d][1], st = this.light(a, b, D[c.d][0] ? 'x' : 's');
          if (st && (st === 'r' || st === 'ra' || (st === 'a' && toB > 12)) && toB < gap) { gap = Math.max(0, toB - 0.5); lead = 0; }
          if (c.nd !== c.d && toB < 25) vt = Math.min(vt, 6.5 + toB * 0.3);
          if (!st && toB < 12) vt = Math.min(vt, 7);   // no lights: careful over the junction
        }
        const safe = 5 + c.v * 0.9; if (gap < safe * 1.6) vt = Math.min(vt, gap < safe ? lead * clamp(gap / safe, 0, 1) : lead);
        const acc = clamp((vt - c.v) * 1.2, -8, 2.2); c.v = Math.max(0, c.v + acc * dt); c.brake = acc < -1.2;
        c.u += c.v * dt;
        if (!c.turn && c.u >= this._edgeLen()) { c.u -= this._edgeLen(); c.turn = true; c.T = this._turnPts(c); }
        if (c.turn && c.u >= c.T.len) { c.u -= c.T.len; c.turn = false; c.i = c.T.a; c.j = c.T.b; c.d = c.nd; this._next(c); }
        this._place(c, dt);
      }
      const m = c.mesh, u = m.userData; m.position.set(c.x, 0, -c.s); m.rotation.y = -c.psi;
      const spin = c.v * dt / u.wheelR; for (const w of u.wheels) w.rotation.z -= spin;
      u.tail.emissiveIntensity = c.brake || c.crashed ? 6 : 0.3; setFar(m, Math.hypot(c.x - veh.x, c.s - veh.s) > 110);
    }
    this.cars = this.cars.filter((c) => { if (Math.hypot(c.x - veh.x, c.s - veh.s) > 460) { this._release(c); return false; } return true; });
  }

  /* ------------------------------ taxi: addresses and the route ------------------------------ */
  /** a kerbside spot on a random street between min and max metres (straight line) from (x, s) */
  spot(x, s, min, max) {
    const R = this.Rt || Math.random;
    for (let k = 0; k < 200; k++) {
      const i = (R() * (N + 1)) | 0, j = (R() * (N + 1)) | 0, d = (R() * 2) | 0; if (!this._valid(i, j, d)) continue;
      const u = JB + 8 + R() * (P - 2 * JB - 16), side = R() < 0.5 ? -1 : 1, [rx, rs] = right(d);
      const px = i * P + D[d][0] * u + rx * side * (HW + 1.4), ps = j * P + D[d][1] * u + rs * side * (HW + 1.4), dist = Math.hypot(px - x, ps - s);
      if (dist < min || dist > max) continue;
      return { x: px, s: ps, fx: -rx * side, fs: -rs * side, a: [i, j], b: [i + D[d][0], j + D[d][1]], u, street: d === 0 ? STREETS_S[j] : STREETS_X[i], no: 1 + ((u * 7) | 0) % 90 };
    }
    return null;
  }
  // shortest way through the grid (U-turns cost a little), from the car to a spot
  route(veh, sp) {
    const key = (i, j) => i + j * (N + 1), dist = new Float64Array((N + 1) * (N + 1)).fill(1e9), prev = new Int32Array((N + 1) * (N + 1)).fill(-1), done = new Uint8Array((N + 1) * (N + 1));
    const ni = Math.round(veh.x / P), nj = Math.round(veh.s / P), lx = Math.abs(veh.x - ni * P), ls = Math.abs(veh.s - nj * P), fx = Math.sin(veh.psi), fs = Math.cos(veh.psi);
    const starts = [];
    if (lx < JB && ls < JB) starts.push([ni, nj, 0]);
    else if (lx < ls) { const j0 = Math.floor(veh.s / P), i = ni; for (const j of [j0, j0 + 1]) if (j >= 0 && j <= N) { const ds = j * P - veh.s; starts.push([i, j, Math.abs(ds) + (ds * fs < 0 ? 60 : 0)]); } }
    else { const i0 = Math.floor(veh.x / P), j = nj; for (const i of [i0, i0 + 1]) if (i >= 0 && i <= N) { const dx = i * P - veh.x; starts.push([i, j, Math.abs(dx) + (dx * fx < 0 ? 60 : 0)]); } }
    for (const [i, j, c] of starts) { const k = key(i, j); if (c < dist[k]) dist[k] = c; }
    for (;;) { let best = -1, bd = 1e9; for (let k = 0; k < dist.length; k++) if (!done[k] && dist[k] < bd) { bd = dist[k]; best = k; } if (best < 0) break; done[best] = 1;
      const i = best % (N + 1), j = (best / (N + 1)) | 0; for (let d = 0; d < 4; d++) { if (!this._valid(i, j, d)) continue; const k = key(i + D[d][0], j + D[d][1]); if (bd + P < dist[k]) { dist[k] = bd + P; prev[k] = best; } } }
    const ea = key(sp.a[0], sp.a[1]), eb = key(sp.b[0], sp.b[1]), ca = dist[ea] + sp.u, cb = dist[eb] + (P - sp.u), end = ca <= cb ? ea : eb;
    const nodes = []; for (let k = end; k >= 0; k = prev[k]) nodes.unshift([(k % (N + 1)) * P, ((k / (N + 1)) | 0) * P]);
    const lenToNode = dist[end];
    return { pts: [[veh.x, veh.s], ...nodes, [sp.x, sp.s]], len: Math.min(ca, cb), lenToNode };
  }
  /** turn-by-turn: the next instruction along a route */
  instruction(rt) {
    const p = rt.pts; if (p.length < 3) return { turn: 'arrive', in: Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]) };
    for (let k = 1; k < p.length - 1; k++) {
      const ax = p[k][0] - p[k - 1][0], as = p[k][1] - p[k - 1][1], bx = p[k + 1][0] - p[k][0], bs = p[k + 1][1] - p[k][1];
      const la = Math.hypot(ax, as), lb = Math.hypot(bx, bs); if (la < 1 || lb < 1) continue;
      const cr = (ax * bs - as * bx) / (la * lb), dot = (ax * bx + as * bs) / (la * lb);
      let dd = 0; for (let q = 1; q <= k; q++) dd += Math.hypot(p[q][0] - p[q - 1][0], p[q][1] - p[q - 1][1]);
      if (dot < -0.5) return { turn: 'uturn', in: dd };
      if (cr > 0.5) return { turn: 'left', in: dd }; if (cr < -0.5) return { turn: 'right', in: dd };
    }
    let dd = 0; for (let q = 1; q < p.length; q++) dd += Math.hypot(p[q][0] - p[q - 1][0], p[q][1] - p[q - 1][1]); return { turn: 'arrive', in: dd };
  }
  /** a glowing line on the road along the route */
  drawRoute(rt) {
    if (this.rLine) { this.group.remove(this.rLine); this.rLine.geometry.dispose(); this.rLine = null; } if (!rt) return;
    const parts = [], p = rt.pts;
    for (let k = 1; k < p.length; k++) { const ax = p[k][0] - p[k - 1][0], as = p[k][1] - p[k - 1][1], l = Math.hypot(ax, as); if (l < 0.5) continue;
      const q = new THREE.PlaneGeometry(1.1, l + 1.1); q.rotateX(-Math.PI / 2); q.rotateY(Math.atan2(ax, as)); q.translate((p[k][0] + p[k - 1][0]) / 2, 0.06, -(p[k][1] + p[k - 1][1]) / 2); parts.push(q); }
    if (!parts.length) return;
    this.rMat = this.rMat || new THREE.MeshBasicMaterial({ color: 0x3ad0ff, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.rLine = new THREE.Mesh(mergeGeometries(parts), this.rMat); this.group.add(this.rLine);
  }
}
