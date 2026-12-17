// The city outside of Taxi shifts:
//  - Free roam: no clock. Hidden collectibles on the pavements (licence plates; presents at Christmas),
//    a fuel tank with petrol stations, police that chase you for red lights, crashes and speeding
//    (with a roadblock if the chase goes on), and exits out of town onto the Autobahn or a country road.
//  - Street race (at night): checkpoints through the grid against three racers.
//  - Gift run (Christmas): drop presents at the doors, each one adds time.
// Coordinates as in city.js: x right, s ahead.
import * as THREE from 'three';
import { P, N, HW, LO } from './city.js';
import { rng, clamp, canvasTex } from './course.js';
import { sat, resolve } from './physics.js';

const KMH = 3.6, JB = HW + 1.2, S = N * P;
export const PLATES = 40;
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const right = (d) => [D[d][1], -D[d][0]];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// petrol stations: on the pavement of these streets (i, j, d), halfway along
const STATIONS = [[2, 4, 0], [9, 6, 1], [5, 10, 0], [10, 10, 1], [3, 1, 1]];
// city exits: a gate at the end of a street on the edge of town
export const EXITS = [
  { id: 'autobahn', name: 'A 9 · AUTOBAHN', x: 6 * P, s: S + HW - 1, test: (v) => v.s > S - 1 && Math.abs(v.x - 6 * P) < HW && Math.cos(v.psi) > 0.5, rot: 0 },
  { id: 'land', name: 'LANDSTRASSE', x: -HW + 1, s: 7 * P, test: (v) => v.x < 1 && Math.abs(v.s - 7 * P) < HW && Math.sin(v.psi) < -0.5, rot: Math.PI / 2 },
];
const RIVALS = [{ name: 'Viper', kind: 'gtb', col: 0xe8262b }, { name: 'Ghost', kind: 'm5b', col: 0xf2f2f2 }, { name: 'Kobra', kind: 'v10', col: 0x22c55e }];

/** a kerbside spot on street (i, j, d) at u, on side +1 / -1 */
function kerb(i, j, d, u, side, out = HW + 1.6) { const [rx, rs] = right(d); return { x: i * P + D[d][0] * u + rx * side * out, s: j * P + D[d][1] * u + rs * side * out, a: [i, j], b: [i + D[d][0], j + D[d][1]], u, fx: -rx * side, fs: -rs * side }; }
const valid = (i, j, d) => { const a = i + D[d][0], b = j + D[d][1]; return a >= 0 && b >= 0 && a <= N && b <= N; };
/** the street segment the car is on, as a route target */
export function here(x, s) {
  const i = Math.round(x / P), j = Math.round(s / P), lx = Math.abs(x - i * P), ls = Math.abs(s - j * P);
  if (lx <= ls) { const j0 = clamp(Math.floor(s / P), 0, N - 1); return { x, s, a: [i, j0], b: [i, j0 + 1], u: clamp(s - j0 * P, 0, P) }; }
  const i0 = clamp(Math.floor(x / P), 0, N - 1); return { x, s, a: [i0, j], b: [i0 + 1, j], u: clamp(x - i0 * P, 0, P) };
}

export class Roam {
  constructor() { this.msgs = []; this.kind = ''; this.cop = null; this.rt = null; this.target = null; }

  /* ------------------------------ setup ------------------------------ */
  reset(city, kind, opt = {}) {
    this.clear(); this.C = city; this.kind = kind; this.msgs.length = 0; this.xmas = !!opt.xmas;
    this.group = new THREE.Group(); city.group.add(this.group);
    this.found = opt.found || []; this.fuel = opt.fuel ?? 1; this.noFuel = false; this.heat = 0; this.chaseT = 0; this.coolT = 0; this.speedT = 0; this.block = false;
    this.clock = 0; this.done = false; this.fillT = 0; this.paid = 0; this.towT = 0; this.rt = null; this.target = null; this.exitT = 0; this.items = []; this.stations = [];
    if (kind === 'roam') { this._plates(); this._stations(); this._gates(); }
    if (kind === 'street') this._race();
    if (kind === 'gifts') { this.clock = 150; this.drops = 0; this._nextGift({ x: 4 * P + LO, s: 3 * P + 20, psi: 0 }); }
  }
  clear() {
    if (this.group) { this.group.parent?.remove(this.group); this.group = null; }
    if (this.cop) { this.cop.mesh.parent?.remove(this.cop.mesh); this.cop = null; }
    if (this.C && this.blocks) { this.C.cars = this.C.cars.filter((c) => !this.blocks.includes(c)); for (const b of this.blocks) b.mesh.parent?.remove(b.mesh); }
    if (this.C) this.C.drawRoute(null);
    this.blocks = null; this.racers = null; this.rt = null; this.cps = null; this.items = []; this.stations = []; this.kind = '';
  }

  // ---- collectibles: fixed spots (the same for everyone), found ones stay found ----
  _plates() {
    const R = rng(2412), spots = []; let guard = 0;
    while (spots.length < PLATES && guard++ < 5000) { const i = (R() * (N + 1)) | 0, j = (R() * (N + 1)) | 0, d = (R() * 2) | 0; if (!valid(i, j, d)) continue;
      const u = JB + 6 + R() * (P - 2 * JB - 12), sp = kerb(i, j, d, u, R() < 0.5 ? -1 : 1, HW - 1.4 + R() * 0.8); if (spots.some((q) => Math.hypot(q.x - sp.x, q.s - sp.s) < 60)) continue; spots.push(sp); }
    this.spots = spots; this.items = [];
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 14, 10, 1, true), new THREE.MeshBasicMaterial({ color: this.xmas ? 0xff4060 : 0x40c8ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    let body;
    if (this.xmas) {   // a present: red box, gold ribbon
      body = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.5, emissive: 0x400008 }));
      const gold = new THREE.MeshStandardMaterial({ color: 0xffd34a, metalness: 0.6, roughness: 0.3, emissive: 0x403000 });
      body.add(box, new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.57, 0.12), gold), new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.57, 0.72), gold));
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 6, 12), gold); bow.position.y = 0.33; body.add(bow);
    } else {   // an old enamel number plate
      const tex = canvasTex(256, 56, (q, w, h) => { q.fillStyle = '#f4f2ea'; q.fillRect(0, 0, w, h); q.fillStyle = '#1d3fa8'; q.fillRect(0, 0, 26, h); q.strokeStyle = '#111'; q.lineWidth = 4; q.strokeRect(2, 2, w - 4, h - 4);
        q.fillStyle = '#111'; q.font = 'bold 38px monospace'; q.textAlign = 'center'; q.fillText('AR · 1955', w / 2 + 12, 42); });
      body = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.24, 0.03), new THREE.MeshStandardMaterial({ map: tex, emissive: 0x334455, emissiveMap: tex, roughness: 0.4 }));
    }
    spots.forEach((sp, k) => { if (this.found.includes(k)) return; const g = new THREE.Group(), b = body.clone(); b.position.y = 1.0; g.add(b); const bm = beam.clone(); bm.position.y = 7; g.add(bm);
      g.position.set(sp.x, 0.15, -sp.s); this.group.add(g); this.items.push({ k, sp, g, b }); });
  }
  // ---- petrol stations: a canopy, two pumps and a tall price sign ----
  _stations() {
    this.stations = STATIONS.filter(([i, j, d]) => valid(i, j, d)).map(([i, j, d]) => kerb(i, j, d, P / 2, 1, HW + 2.2));
    const roofM = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5, emissive: 0x222222 }), postM = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.5 });
    const pumpM = new THREE.MeshStandardMaterial({ color: 0x1f8cff, roughness: 0.4 }), stripe = new THREE.MeshStandardMaterial({ color: 0xffd60a, emissive: 0x664400 });
    const sign = canvasTex(128, 256, (q, w, h) => { q.fillStyle = '#123'; q.fillRect(0, 0, w, h); q.fillStyle = '#ffd60a'; q.font = 'bold 64px sans-serif'; q.textAlign = 'center'; q.fillText('⛽', w / 2, 80);
      q.fillStyle = '#fff'; q.font = 'bold 30px monospace'; q.fillText('1,79', w / 2, 140); q.fillText('1,69', w / 2, 190); q.font = 'bold 18px sans-serif'; q.fillText('SUPER · DIESEL', w / 2, 236); });
    const signM = new THREE.MeshStandardMaterial({ map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.6 });
    for (const st of this.stations) {
      const g = new THREE.Group(), rot = Math.atan2(st.fx, -st.fs);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 4.4), roofM); roof.position.y = 4.6; g.add(roof);
      const band = new THREE.Mesh(new THREE.BoxGeometry(9.05, 0.18, 4.45), stripe); band.position.y = 4.4; g.add(band);
      for (const [a, b] of [[-4, -1.8], [4, -1.8], [-4, 1.8], [4, 1.8]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.22), postM); p.position.set(a, 2.2, b); g.add(p); }
      for (const a of [-2, 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.4), pumpM); p.position.set(a, 0.8, 0); g.add(p); }
      const pole = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 0.25), signM); pole.position.set(6, 5.2, 0); g.add(pole);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.6, 0.25), postM); leg.position.set(6, 1.8, 0); g.add(leg);
      g.position.set(st.x, 0.15, -st.s); g.rotation.y = rot + Math.PI / 2; this.group.add(g);
    }
  }
  // ---- the gates out of town ----
  _gates() {
    for (const e of EXITS) {
      const g = new THREE.Group(), tex = canvasTex(512, 96, (q, w, h) => { q.fillStyle = '#1452c8'; q.fillRect(0, 0, w, h); q.strokeStyle = '#fff'; q.lineWidth = 6; q.strokeRect(5, 5, w - 10, h - 10);
        q.fillStyle = '#fff'; q.font = 'bold 50px sans-serif'; q.textAlign = 'center'; q.fillText(e.name + '  ↑', w / 2, 66); });
      const m = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.5 }), post = new THREE.MeshStandardMaterial({ color: 0x8a9099 });
      const board = new THREE.Mesh(new THREE.BoxGeometry(2 * HW, 2.2, 0.2), m); board.position.y = 6; g.add(board);
      for (const a of [-HW - 0.3, HW + 0.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 0.3), post); p.position.set(a, 3.5, 0); g.add(p); }
      g.position.set(e.x, 0, -e.s); g.rotation.y = e.rot; this.group.add(g);
    }
  }
  // ---- street race: a chain of checkpoints, three racers on the route ----
  _race() {
    const C = this.C, R = rng((Math.random() * 1e9) | 0); let from = { x: 4 * P + LO, s: 3 * P + JB + 6, psi: 0 }; const pts = [[from.x, from.s]];
    this.cps = [];
    for (let k = 0; k < 5; k++) {
      let sp = null; for (let t = 0; t < 80 && !sp; t++) { const i = (R() * (N + 1)) | 0, j = (R() * (N + 1)) | 0, d = (R() * 2) | 0; if (!valid(i, j, d)) continue; const c = kerb(i, j, d, P / 2, 1, LO), dd = Math.hypot(c.x - from.x, c.s - from.s); if (dd > 260 && dd < 520) sp = c; }
      if (!sp) break; const rt = C.route(from, sp); pts.push(...rt.pts.slice(1)); this.cps.push(sp);
      const a = pts[pts.length - 2], b = pts[pts.length - 1]; from = { x: sp.x, s: sp.s, psi: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    // the route as a polyline with the distance along it (very short pieces dropped); checkpoints at their distance
    const clean = [pts[0]]; for (const p of pts.slice(1)) { const q = clean[clean.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5) clean.push(p); }
    const cum = [0]; for (let k = 1; k < clean.length; k++) cum.push(cum[k - 1] + Math.hypot(clean[k][0] - clean[k - 1][0], clean[k][1] - clean[k - 1][1]));
    this.line = { pts: clean, cum, len: cum[cum.length - 1] };
    let near = 0; this.cps.forEach((c) => { c.d = this._proj(c.x, c.s, near, true).d; near = c.d; });
    // corner speed at each vertex, from the turn angle
    this.vmax = clean.map((p, k) => { if (k === 0 || k === clean.length - 1) return 40; const ax = p[0] - clean[k - 1][0], as = p[1] - clean[k - 1][1], bx = clean[k + 1][0] - p[0], bs = clean[k + 1][1] - p[1];
      const la = Math.hypot(ax, as), lb = Math.hypot(bx, bs); const dot = (ax * bx + as * bs) / (la * lb); return dot > 0.9 ? 40 : dot > -0.3 ? 11 : 6; });
    this.racers = RIVALS.map((r, k) => { const mesh = C.factory.create(r.kind); mesh.userData.paint.color.setHex(r.col); this.group.add(mesh);
      return { ...r, mesh, d: -8 - k * 7, off: (k % 2 ? -1 : 1) * 1.6, v: 0, skill: 0.86 + k * 0.05 + Math.random() * 0.04, x: 0, s: 0, psi: 0, L: mesh.userData.L, W: mesh.userData.W, m: 1500, I: 9000, vx: 0, vs: 0, r: 0, fin: null }; });
    // checkpoint rings
    const ringM = new THREE.MeshBasicMaterial({ color: 0xff3df0, transparent: true, opacity: 0.75 });
    this.cpMesh = this.cps.map((c, k) => { const m = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.28, 8, 40), k === this.cps.length - 1 ? new THREE.MeshBasicMaterial({ color: 0xffd60a }) : ringM);
      const a = this._at(c.d - 1), b = this._at(c.d + 1); m.position.set(c.x, 4.2, -c.s); m.rotation.y = Math.atan2(b.x - a.x, -(b.s - a.s)) + Math.PI / 2; this.group.add(m); return m; });
    this.cp = 0; this.myD = 0; this.count = 4; this.go = false; this.pos = 4; this.time = 0;
    C.drawRoute({ pts: clean }); this.rt = null;
  }
  _at(d) { const L = this.line; d = clamp(d, 0, L.len); let k = 1; while (k < L.cum.length - 1 && L.cum[k] < d) k++; const a = L.pts[k - 1], b = L.pts[k], t = (d - L.cum[k - 1]) / Math.max(0.01, L.cum[k] - L.cum[k - 1]);
    return { x: a[0] + (b[0] - a[0]) * t, s: a[1] + (b[1] - a[1]) * t, h: Math.atan2(b[0] - a[0], b[1] - a[1]), k }; }
  _proj(x, s, near, all = false) { const L = this.line; let best = { d: near, e: 1e9 };
    for (let k = 1; k < L.pts.length; k++) { if (!all && (L.cum[k] < near - 120 || L.cum[k - 1] > near + 260)) continue; if (all && L.cum[k] < near) continue; const a = L.pts[k - 1], b = L.pts[k], ax = b[0] - a[0], as = b[1] - a[1], l2 = ax * ax + as * as || 1;
      const t = clamp(((x - a[0]) * ax + (s - a[1]) * as) / l2, 0, 1), px = a[0] + ax * t, ps = a[1] + as * t, e = Math.hypot(x - px, s - ps); if (e < best.e - 0.01) best = { d: L.cum[k - 1] + Math.sqrt(l2) * t, e }; }
    return best; }

  // ---- gifts ----
  _nextGift(veh) { const C = this.C, sp = C.spot(veh.x, veh.s, 220, 480); if (!sp) return; this.target = sp; this.rt = C.route(veh, sp); this.rtT = 0;
    if (this.door) this.group.remove(this.door);
    const g = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshStandardMaterial({ color: 0x18a058, emissive: 0x0a3018 })), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 16, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    box.position.y = 0.6; beam.position.y = 8; g.add(box, beam); g.position.set(sp.x, 0.15, -sp.s); this.group.add(g); this.door = g; }

  /* ------------------------------ crimes and the police ------------------------------ */
  /** something the police care about: 'red', 'hit', 'speed' */
  crime(kind) { if (this.kind !== 'roam') return; this.heat += kind === 'hit' ? 1.2 : kind === 'red' ? 1 : 0.35; this.coolT = 0; if (this.heat >= 2.5 && !this.cop) this._copStart(); }
  _copStart() {
    const C = this.C, v = this._veh; if (!v) return;
    // the patrol comes in from a junction behind the car
    const i = clamp(Math.round((v.x - Math.sin(v.psi) * 140) / P), 0, N), j = clamp(Math.round((v.s - Math.cos(v.psi) * 140) / P), 0, N);
    const mesh = C.factory.create('police'); C.group.add(mesh);
    this.cop = { mesh, x: i * P, s: j * P, psi: v.psi, v: 12, L: mesh.userData.L, W: mesh.userData.W, m: 2000, I: 12000, vx: 0, vs: 0, r: 0, rt: null, rtT: 0, near: 0, far: 0, d: 999, k: 1 };
    this.chaseT = 0; this.block = false;
    this.msgs.push({ title: 'POLIZEI!', sub: 'A patrol is after you · lose it or pull over', kind: 'bad' });
  }
  _copEnd(caught) {
    if (this.cop) { this.cop.mesh.parent?.remove(this.cop.mesh); this.cop = null; } this.heat = 0;
    if (this.blocks) { this.C.cars = this.C.cars.filter((c) => !this.blocks.includes(c)); for (const b of this.blocks) b.mesh.parent?.remove(b.mesh); this.blocks = null; }
    if (caught) this.msgs.push({ title: 'FESTGENOMMEN', sub: 'Fine paid · −600 €', kind: 'bad', money: -600 });
    else this.msgs.push({ title: 'ENTKOMMEN!', sub: 'You lost the police · +2000', kind: 'good', pts: 2000, stat: 'escapes' });
  }
  _roadblock(v) {   // two patrol cars across the street at the junction ahead
    const fx = Math.sin(v.psi), fs = Math.cos(v.psi), ax = Math.abs(fx) > Math.abs(fs), dir = ax ? Math.sign(fx) : Math.sign(fs);
    const i = ax ? Math.floor(v.x / P) + (dir > 0 ? 1 : 0) : Math.round(v.x / P), j = ax ? Math.round(v.s / P) : Math.floor(v.s / P) + (dir > 0 ? 1 : 0);
    if (i < 0 || j < 0 || i > N || j > N) return;
    const cx = ax ? i * P - dir * (JB + 2) : i * P, cs = ax ? j * P : j * P - dir * (JB + 2); if (Math.hypot(cx - v.x, cs - v.s) < 35) return;
    this.blocks = [-1.6, 1.6].map((o) => { const mesh = this.C.factory.create('police'); this.C.group.add(mesh);
      const c = { kind: 'police', mesh, i, j, d: 0, u: 0, x: cx + (ax ? 0 : o * 1.5), s: cs + (ax ? o * 1.5 : 0), psi: ax ? 0.2 * o : Math.PI / 2 + o * 0.2, v: 0, vx: 0, vs: 0, r: 0, L: mesh.userData.L, W: mesh.userData.W, m: 9000, I: 50000, crashed: true, turn: false };
      this.C.cars.push(c); return c; });
    this.msgs.push({ title: 'STRASSENSPERRE', sub: 'Roadblock at the next junction · turn off!', kind: 'bad' });
  }
  _flash(m) { const k = ((performance.now() / 70) | 0) % 4; if (m.userData.blue) { m.userData.blue[0].emissiveIntensity = k < 2 ? 10 : 0.2; m.userData.blue[1].emissiveIntensity = k < 2 ? 0.2 : 10; } }
  _cop(dt, v) {
    const c = this.cop, C = this.C; this.chaseT += dt;
    if ((c.rtT -= dt) <= 0) { c.rtT = 0.6; c.rt = C.route({ x: c.x, s: c.s, psi: c.psi }, here(v.x, v.s)); c.k = 1; }
    const pts = c.rt.pts; while (c.k < pts.length - 1 && Math.hypot(pts[c.k][0] - c.x, pts[c.k][1] - c.s) < 3) c.k++;
    const tgt = pts[Math.min(c.k, pts.length - 1)], dTo = Math.hypot(tgt[0] - c.x, tgt[1] - c.s), corner = c.k < pts.length - 1 ? 10 : 40, dist = Math.hypot(v.x - c.x, v.s - c.s);
    const vt = dist < 45 ? Math.min(36, v.speed + 2 + dist * 0.35) : Math.min(36, Math.sqrt(corner * corner + 2 * 8 * dTo));
    c.v += clamp(vt - c.v, -12 * dt, 7 * dt);
    const want = dist < 45 ? Math.atan2(v.x - c.x, v.s - c.s) : Math.atan2(tgt[0] - c.x, tgt[1] - c.s); c.psi += clamp(wrap(want - c.psi), -2.6 * dt, 2.6 * dt);
    c.vx = Math.sin(c.psi) * c.v; c.vs = Math.cos(c.psi) * c.v; c.x += c.vx * dt; c.s += c.vs * dt;
    if (dist < 7) { const hit = sat(v, c); if (hit) { resolve(v, c, hit, 0.15, 0.3); c.v *= 0.7; } }
    const m = c.mesh; m.position.set(c.x, 0, -c.s); m.rotation.y = -c.psi; const sp = c.v * dt / (m.userData.wheelR || 0.33); for (const w of m.userData.wheels) w.rotation.z -= sp; this._flash(m);
    c.d = dist;
    if (dist < 13 && v.speed < 2.5) c.near += dt; else c.near = Math.max(0, c.near - dt * 0.5);
    if (dist > 230) c.far += dt; else c.far = 0;
    if (c.near > 2.5) return this._copEnd(true);
    if (c.far > 6) return this._copEnd(false);
    if (this.chaseT > 28 && !this.block) { this.block = true; this._roadblock(v); }
    if (this.blocks) for (const b of this.blocks) this._flash(b.mesh);
  }
  /** for the siren sound: where the patrol is */
  siren(v) { const c = this.cop; if (!c) return null; const approach = (c.vx - v.vx) * Math.sin(c.psi) + (c.vs - v.vs) * Math.cos(c.psi);
    return { x: c.x, s: c.s, level: clamp(1 - c.d / 400, 0, 1) ** 1.3, pan: clamp((c.x - v.x) / 14, -1, 1), cents: 1200 * Math.log2(343 / (343 - clamp(approach, -60, 60))) }; }

  /* ------------------------------ every frame ------------------------------ */
  update(dt, v, input) {
    this._veh = v; if (this.done) return null;
    const t = performance.now() / 1000;
    if (this.kind === 'roam') return this._roam(dt, v, input, t);
    if (this.kind === 'street') return this._street(dt, v);
    if (this.kind === 'gifts') return this._gifts(dt, v, t);
    return null;
  }
  _roam(dt, v, input, t) {
    const C = this.C;
    // collectibles
    for (const it of this.items) { it.b.rotation.y = t * 1.6 + it.k; it.b.position.y = 1 + Math.sin(t * 2 + it.k) * 0.12;
      if (!it.got && Math.hypot(v.x - it.sp.x, v.s - it.sp.s) < 3.2) { it.got = true; this.group.remove(it.g); this.found.push(it.k);
        const n = this.found.length; this.msgs.push({ title: this.xmas ? `🎁 ${n} / ${PLATES}` : `PLATE ${n} / ${PLATES}`, sub: n === PLATES ? 'All found! · +10,000 €' : '+300 € · +500', kind: 'good', pts: 500, money: n === PLATES ? 10300 : 300, found: it.k }); } }
    this.items = this.items.filter((it) => !it.got);
    // fuel: more with the throttle and the speed; a station refills (and costs)
    const use = (0.3 + 0.7 * (input.throttle || 0)) * (0.5 + 0.5 * (v.speed / 30) ** 2) * v.speed * dt / 9000; this.fuel = Math.max(0, this.fuel - use);
    const st = this.stations.find((q) => Math.hypot(q.x - v.x, q.s - v.s) < 10);
    if (st && v.speed < 2) { const add = Math.min(1 - this.fuel, dt * 0.3); this.fuel += add; this.paid += add * 90; this.fillT = 0.3; }
    else if (this.fillT > 0 && (this.fillT -= dt) <= 0 && this.paid > 1) { this.msgs.push({ title: '⛽ GETANKT', sub: `−${Math.round(this.paid)} €`, kind: 'good', money: -Math.round(this.paid) }); this.paid = 0; }
    if (this.fuel < 0.18 && !this.lowSaid) { this.lowSaid = true; this.msgs.push({ title: '⛽ RESERVE', sub: 'Fuel low · the map shows the nearest station', kind: 'bad' }); }
    if (this.fuel > 0.4) this.lowSaid = false;
    this.noFuel = this.fuel <= 0;
    if (this.noFuel && v.speed < 0.5) { this.towT += dt; if (this.towT > 3) { this.towT = 0; this.fuel = 0.3; this.msgs.push({ title: 'ABSCHLEPPDIENST', sub: 'A tow truck brought fuel · −400 €', kind: 'bad', money: -400 }); } } else this.towT = 0;
    // the nearest station on the map (and as a route) when the tank runs low
    const near = this.fuel < 0.25 ? this.stations.reduce((a, b) => (Math.hypot(b.x - v.x, b.s - v.s) < Math.hypot(a.x - v.x, a.s - v.s) ? b : a)) : null;
    if (near) { if ((this.rtT = (this.rtT || 0) - dt) <= 0) { this.rtT = 1; this.rt = C.route(v, near); C.drawRoute(this.rt); } this.target = near; }
    else if (this.rt) { this.rt = null; this.target = null; C.drawRoute(null); }
    // the police: speeding notices slowly; red lights and crashes are reported by the game
    if (v.speed * KMH > 85) { this.speedT += dt; if (this.speedT > 3) { this.speedT = 0; this.crime('speed'); } } else this.speedT = 0;
    if (!this.cop) { this.coolT += dt; if (this.coolT > 25) this.heat = Math.max(0, this.heat - dt * 0.1); }
    if (this.cop) this._cop(dt, v);
    // out of town
    for (const e of EXITS) if (e.test(v) && v.speed > 3) { if ((this.exitT += dt) > 0.1) { this.exitT = -99; this.msgs.push({ exit: e.id, title: e.name, sub: 'Leaving the city', kind: 'good' }); } }
    const fuelTxt = `⛽ ${Math.round(this.fuel * 100)}%`, got = `${this.xmas ? '🎁' : 'PLATES'} ${this.found.length}/${PLATES}`;
    if (this.cop) return { title: this.cop.near > 0.2 ? 'STOPPING…' : `POLIZEI · ${Math.round(this.cop.d)} m`, sub: `${fuelTxt} · ${this.cop.near > 0.2 ? 'stay still to give up' : 'lose them: get 230 m away'}`, bar: clamp(this.cop.d / 230, 0, 1), kind: 'chase' };
    return { title: this.noFuel ? 'OUT OF FUEL' : near ? `⛽ STATION ${Math.round(Math.hypot(near.x - v.x, near.s - v.s))} m` : 'FREE ROAM', sub: `${fuelTxt} · ${got}${this.heat > 0.5 ? ` · ${'★'.repeat(Math.min(3, Math.ceil(this.heat)))}` : ''}`, bar: this.fuel, kind: this.fuel < 0.2 ? 'warn' : 'escort' };
  }
  _street(dt, v) {
    const L = this.line;
    if (this.count > 0) { const was = Math.ceil(this.count); this.count -= dt; if (Math.ceil(this.count) !== was && this.count > 0) this.msgs.push({ title: String(Math.ceil(this.count)), sub: '', kind: '', beep: true });
      if (this.count <= 0) { this.go = true; this.msgs.push({ title: 'GO!', sub: 'Follow the pink rings', kind: 'good', beep: true }); } }
    if (this.go) this.time += dt;
    for (const r of this.racers) {
      if (this.go && r.fin === null) {
        const a = this._at(r.d); let vt = 34 * r.skill;
        for (let k = a.k; k < L.pts.length && L.cum[k] < r.d + 90; k++) { const dd = Math.max(0, L.cum[k] - r.d - 4); vt = Math.min(vt, Math.sqrt(this.vmax[k] ** 2 * r.skill + 2 * 7 * dd)); }
        vt *= 1 + clamp((this.myD - r.d) / 120, -0.25, 0.25) * 0.5;   // they stay in the race
        // traffic in the way: move over
        let blocked = false; for (const c of this.C.cars) { const rx = c.x - r.x, rs = c.s - r.s, al = rx * Math.sin(r.psi) + rs * Math.cos(r.psi), lt = rx * Math.cos(r.psi) - rs * Math.sin(r.psi); if (al > 0 && al < 16 && Math.abs(lt - r.off) < 2.4) { blocked = true; r.off = lt > 0 ? -LO : LO; } }
        if (!blocked && Math.random() < dt * 0.2) r.off = (Math.random() < 0.5 ? -1 : 1) * 1.4;
        r.v += clamp(vt - r.v, -14 * dt, 6 * dt); r.d += r.v * dt;
        if (r.d >= L.len) { r.fin = this.time; r.d = L.len; }
      } else if (!this.go) r.v = 0;
      const p = this._at(Math.max(0, r.d)), back = Math.min(0, r.d), px = p.x + Math.sin(p.h) * back + Math.cos(p.h) * r.off, ps = p.s + Math.cos(p.h) * back - Math.sin(p.h) * r.off;
      if (dt > 0) { r.vx = (px - r.x) / dt; r.vs = (ps - r.s) / dt; }
      r.x = px; r.s = ps; r.psi = this.go ? r.psi + clamp(wrap(p.h - r.psi), -4 * dt, 4 * dt) : p.h;
      const m = r.mesh; m.position.set(r.x, 0, -r.s); m.rotation.y = -r.psi; const sp = r.v * dt / (m.userData.wheelR || 0.33); for (const w of m.userData.wheels) w.rotation.z -= sp;
      if (Math.abs(r.x - v.x) < 6 && Math.abs(r.s - v.s) < 6) { const hit = sat(v, r); if (hit) { resolve(v, r, hit, 0.15, 0.3); r.v *= 0.85; } }
    }
    // the player: progress along the line, the rings in order
    const pr = this._proj(v.x, v.s, this.myD); if (pr.e < 30) this.myD = Math.max(this.myD - 5, pr.d);
    const cp = this.cps[this.cp]; if (cp && Math.hypot(v.x - cp.x, v.s - cp.s) < 14) {
      this.cpMesh[this.cp].visible = false; this.cp++;
      if (this.cp >= this.cps.length) { this.done = true; const pos = 1 + this.racers.filter((r) => r.fin !== null && r.fin < this.time).length; this.pos = pos;
        this.msgs.push({ title: pos === 1 ? 'SIEG!' : `P${pos}`, sub: `${fmt(this.time)} · street race`, kind: pos <= 2 ? 'good' : '', pts: [0, 6000, 3500, 2000, 800][pos], finish: true, pos }); return null; }
      this.msgs.push({ title: `CHECKPOINT ${this.cp}/${this.cps.length}`, sub: fmt(this.time), kind: 'good', pts: 300, beep: true });
    }
    const pos = 1 + this.racers.filter((r) => r.fin !== null || r.d > this.myD).length; this.pos = pos;
    const nx = this.cps[this.cp], dn = nx ? Math.round(Math.hypot(nx.x - v.x, nx.s - v.s)) : 0;
    return { title: this.count > 0 ? `STREET RACE · ${Math.ceil(this.count)}` : `P${pos} / 4 · CP ${this.cp + 1}/${this.cps.length}`, sub: `${fmt(this.time)} · next ring ${dn} m`, bar: this.myD / L.len, kind: 'race' };
  }
  _gifts(dt, v, t) {
    this.clock -= dt; if (this.door) this.door.children[0].rotation.y = t * 2;
    if ((this.rtT -= dt) <= 0 && this.target) { this.rtT = 0.8; this.rt = this.C.route(v, this.target); this.C.drawRoute(this.rt); }
    if (this.target && Math.hypot(v.x - this.target.x, v.s - this.target.s) < 9 && v.speed < 3) {
      this.drops++; this.clock += 22; this.msgs.push({ title: `🎁 ${this.drops} DELIVERED`, sub: `${this.target.street} ${this.target.no} · +22 s`, kind: 'good', pts: 800 + this.drops * 100 }); this._nextGift(v);
    }
    if (this.clock <= 0) { this.done = true; this.msgs.push({ title: 'SLEIGH TIME OVER', sub: `${this.drops} presents delivered`, kind: 'good', finish: true }); return null; }
    const d = this.target ? Math.round(this.rt?.len || 0) : 0;
    return { title: `GIFT RUN · ${fmt(this.clock)}`, sub: `🎁 ${this.drops} · next door ${d} m · ${this.target?.street || ''}`, bar: clamp(this.clock / 150, 0, 1), kind: this.clock < 20 ? 'warn' : 'escort' };
  }
  /** dots for the map */
  dots() { const out = []; if (this.cop) out.push({ x: this.cop.x, s: this.cop.s, col: '#3b82ff' }); if (this.racers) for (const r of this.racers) out.push({ x: r.x, s: r.s, col: '#ff3df0' });
    if (this.cps && this.cps[this.cp]) out.push({ x: this.cps[this.cp].x, s: this.cps[this.cp].s, col: '#ffd60a', r: 5 });
    if (this.kind === 'roam') for (const it of this.items) out.push({ x: it.sp.x, s: it.sp.s, col: this.xmas ? '#ff4060' : '#40c8ff', r: 2.5 });
    for (const q of this.stations) out.push({ x: q.x, s: q.s, col: '#22c55e', r: 4 });
    return out; }
}
