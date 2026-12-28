// Landstraße mode: an endless two-lane country road, generated as you drive. The road is planned
// in sections (open fields, forest, villages, rolling hills, mountain passes with hairpin
// switchbacks); the ground is shaped from the road's own heights, so a switchback climbs a real
// hillside. Everything is drawn in chunks ahead of the car and dropped behind it.
import * as THREE from 'three';
import { Path, courseMats, canvasTex, forest, courseWalls, rng, clamp, lerp } from './course.js';
import { sat, resolve } from './physics.js';
import { placeSign, bake } from './village.js';
import { EVERYDAY, setFar, LOD, lodFor } from './cars.js';

const STEP = 4, KMH = 3.6;
let HW = 4.25, LANE = 1.85;   // the Drift run widens the road (Country.wide)
const VILLAGES = ['Oberried', 'Hinterzarten', 'Lenzkirch', 'Bernau', 'Todtmoos', 'Wehr', 'Menzenschwand', 'Sankt Blasien', 'Bonndorf', 'Löffingen', 'Titisee', 'Feldberg', 'Schluchsee', 'Häusern', 'Dachsberg', 'Ibach', 'Görwihl', 'Herrischried', 'Rickenbach', 'Waldshut', 'Ühlingen', 'Grafenhausen', 'Schönau', 'Todtnau', 'Aitern', 'Utzenfeld', 'Wieden', 'Münstertal', 'Staufen', 'Kirchzarten'];
const EVERY_SUM = EVERYDAY.reduce((a, [, w]) => a + w, 0);
export function everyday(r) { let x = r() * EVERY_SUM; for (const [k, w] of EVERYDAY) if ((x -= w) < 0) return k; return 'sedan'; }

// German Landstraße markings: solid edge lines, dashed centre (6 m line, 12 m gap); solid centre in villages/hairpins
function roadTex(solid) {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#4b4c50'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 58 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},0.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
    g.fillStyle = 'rgba(25,25,28,0.25)'; g.fillRect(w * 0.18, 0, w * 0.12, h); g.fillRect(w * 0.7, 0, w * 0.12, h);    // worn wheel tracks
    g.fillStyle = '#e9e9e4'; const px = w / (HW * 2); g.fillRect(0.25 * px, 0, 0.15 * px, h); g.fillRect(w - 0.4 * px, 0, 0.15 * px, h);
    if (solid) g.fillRect(w / 2 - 0.06 * px, 0, 0.12 * px, h); else g.fillRect(w / 2 - 0.06 * px, 0, 0.12 * px, h / 3);
  });
}
function roundSign(draw) { return canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); draw(g); }, false); }

export class Country {
  constructor(scene, factory, village) {
    this.scene = scene; this.factory = factory; this.village = village;
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const M = courseMats();
    this.mat = {
      road: new THREE.MeshStandardMaterial({ map: roadTex(false), roughness: 0.9 }), roadSolid: new THREE.MeshStandardMaterial({ map: roadTex(true), roughness: 0.9 }),
      shoulder: new THREE.MeshLambertMaterial({ color: 0x77705f }), verge: M.grass, ground: M.terrain,
      post: new THREE.MeshStandardMaterial({ color: 0xf3f3ef, roughness: 0.6 }), postBand: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }),
      reflect: new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff8800, emissiveIntensity: 0.4 }),
      signPole: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.4 }),
    };
    const lim = (v) => new THREE.MeshBasicMaterial({ map: roundSign((g) => { g.strokeStyle = '#d0121a'; g.lineWidth = 14; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.fillStyle = '#111'; g.font = 'bold 50px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, 64, 68); }), transparent: true });
    this.signs = { 50: lim('50'), 70: lim('70'), 100: lim('100') };
    const chev = (dir) => new THREE.MeshBasicMaterial({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#d0121a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { const x = 30 + k * 72; g.beginPath();
      if (dir > 0) { g.moveTo(x, 14); g.lineTo(x + 44, 64); g.lineTo(x, 114); g.lineTo(x + 22, 114); g.lineTo(x + 66, 64); g.lineTo(x + 22, 14); } else { g.moveTo(x + 66, 14); g.lineTo(x + 22, 64); g.lineTo(x + 66, 114); g.lineTo(x + 44, 114); g.lineTo(x, 64); g.lineTo(x + 44, 14); } g.fill(); } }, false) });
    this.chev = { [-1]: chev(-1), 1: chev(1) };
    this.reset(1);
  }
  setVisible(v) { this.group.visible = v; }

  /* ------------------------------ the plan ------------------------------ */
  reset(seed = (Math.random() * 1e9) | 0) {
    // Drift runs on a wider road: more room to hold a slide
    HW = this.wide ? 6.5 : 4.25; LANE = this.wide ? 2.9 : 1.85; this.hw = HW;
    if (this.mat && this._texW !== HW) { const k = HW === 4.25 ? 'n' : 'w', T = this._roadTex || (this._roadTex = {}); if (!T[k]) T[k] = [roadTex(false), roadTex(true)];
      this.mat.road.map = T[k][0]; this.mat.roadSolid.map = T[k][1]; this.mat.road.needsUpdate = this.mat.roadSolid.needsUpdate = true; this._texW = HW; }
    for (const c of this.chunks || []) this._drop(c);
    for (const c of this.cars || []) this._release(c);
    // the last run's ground tiles were shaped round its road: remove them, or its hills cover the new road
    for (const m of this.tiles?.values() || []) { this.group.remove(m); m.geometry.dispose(); }
    this.R = rng(seed); this.path = new Path(false); this.chunks = []; this.tiles = new Map(); this.cars = []; this.pool = this.pool || {};
    this.B = []; this.LIM = []; this.SOLID = []; this.RAIL = []; this.VIL = []; this.SQ = []; this.XR = []; this.clock = 0; this.marks = [];   // per point: biome, speed limit, solid centre line, guard rail sides
    this.gen = { x: 0, s: 0, th: 0, h: 0, d: 0, k: 0, thG: 0, queue: [], vName: 0, grade: 0 };
    this.loc = { i: 0 }; this.built = 0; this.village_i = (this.R() * VILLAGES.length) | 0;
    this.bucket = new Map(); this._farC = new Map(); this.gLo = 0;
    this.stale = new Set();
    this._plan(this.touge ? 'mountain' : 'fields', 300);
    this._extend(1400);
  }
  // queue sections: each is a list of curvature pieces plus a biome, speed limit and grade target
  _plan(biome, len) {
    const q = this.gen.queue, R = this.R, side = () => (R() < 0.5 ? -1 : 1);
    // steer the overall direction back towards the drifting target heading, so the road never loops
    const back = () => { const d = this.gen.thG - this.gen.th; return Math.abs(d) > 0.5 ? Math.sign(d) : side(); };
    const curve = (r, ang, dir, limit, extra = {}) => { const L = Math.abs(ang) * r; q.push({ len: Math.max(30, L * 0.25), k0: 0, k1: dir / r, biome, limit, ...extra }, { len: L * 0.5, k0: dir / r, k1: dir / r, biome, limit, ...extra }, { len: Math.max(30, L * 0.25), k0: dir / r, k1: 0, biome, limit, ...extra }); };
    const straight = (L, limit, extra = {}) => q.push({ len: L, k0: 0, k1: 0, biome, limit, ...extra });
    if (biome === 'fields') { let used = 0; while (used < len) { const L = 80 + R() * 220; straight(L, 100, { grade: (R() - 0.5) * 0.06 }); curve(220 + R() * 500, 0.3 + R() * 0.6, back(), 100); used += L + 300; } }
    else if (biome === 'forest') { let used = 0; while (used < len) { straight(40 + R() * 120, 100, { grade: (R() - 0.5) * 0.08 }); const r = 70 + R() * 180, d = back(); curve(r, 0.5 + R() * 0.9, d, r < 120 ? 70 : 100); if (R() < 0.5) curve(r, 0.4 + R() * 0.7, -d, r < 120 ? 70 : 100); used += 420; } }
    else if (biome === 'hills') { let used = 0; while (used < len) { const L = 120 + R() * 200; straight(L, 100, { grade: (R() < 0.5 ? 1 : -1) * (0.05 + R() * 0.04) }); curve(150 + R() * 300, 0.3 + R() * 0.8, back(), 100, { grade: (R() - 0.5) * 0.1 }); used += L + 260; } }
    else if (biome === 'village') {
      const name = VILLAGES[this.village_i++ % VILLAGES.length];
      straight(60, 70, { grade: 0 });
      if (R() < 0.45) {   // a small town: outskirts, a terraced high street with shops, a market square, outskirts
        const v = { village: name, solid: true, grade: (R() - 0.5) * 0.02 };
        straight(100, 50, { ...v, enter: true, vil: 1 }); straight(120 + R() * 140, 50, { ...v, vil: 2 }); straight(56, 50, { ...v, vil: 2, square: R() < 0.5 ? -1 : 1 });
        if (R() < 0.5) curve(120 + R() * 80, 0.3 + R() * 0.4, back(), 50, { ...v, vil: 2 }); straight(120 + R() * 140, 50, { ...v, vil: 2 }); straight(100, 50, { ...v, vil: 1, exit: true });
      } else {
        straight(Math.min(len, 260 + R() * 260), 50, { grade: (R() - 0.5) * 0.03, village: name, solid: true, enter: true, vil: 1 });
        if (R() < 0.6) curve(90 + R() * 80, 0.4 + R() * 0.5, back(), 50, { village: name, solid: true, vil: 1 }); straight(140 + R() * 120, 50, { village: name, solid: true, exit: true, vil: 1 });
      }
      straight(80, 70, {});
    } else if (biome === 'mountain') {
      // a pass: climb a valley side on switchbacks (legs ~75° off the way ahead, hairpins between),
      // then wind over the top, then down the other side the same way
      const up = this.gen.h < 380 ? 1 : -1, n = 4 + ((R() * 4) | 0), main = this.gen.thG;
      straight(120, 70, { grade: up * 0.06 }); let dir = side();
      this.gen.legTh = main + dir * 1.3;
      q.push({ turnTo: main + dir * 1.3, r: 60, biome, limit: 70, grade: up * 0.07, solid: true });
      for (let k = 0; k < n; k++) {
        q.push({ len: 120 + R() * 110, k0: 0, k1: 0, biome, limit: 70, grade: up * (0.075 + R() * 0.025), rail: dir * up });   // rail on the valley side
        dir = -dir; q.push({ turnTo: main + dir * 1.3, r: 13 + R() * 9, biome, limit: 50, grade: up * 0.055, hairpin: dir, solid: true, rail: 2 });
      }
      q.push({ len: 100, k0: 0, k1: 0, biome, limit: 70, grade: up * 0.07, rail: dir * up });
      q.push({ turnTo: main, r: 70, biome, limit: 70, grade: up * 0.04 });
      for (let k = 0; k < 3; k++) { const r = 45 + R() * 60; curve(r, 0.6 + R() * 0.9, back(), r < 70 ? 50 : 70, { grade: (R() - 0.5) * 0.06, rail: 2 }); }
    }
  }
  _nextBiome() {
    if (this.touge) { this.gen.biome = 'mountain'; this.gen.lastMtn = this.gen.d; this._plan('mountain', 900 + this.R() * 900); return; }   // the night touge: one mountain pass after another
    const R = this.R, prev = this.gen.biome; const opts = { fields: ['forest', 'village', 'hills', 'mountain'], forest: ['fields', 'mountain', 'village', 'hills'], hills: ['village', 'forest', 'mountain', 'fields'], village: ['fields', 'forest', 'hills'], mountain: ['forest', 'village', 'hills'] }[prev || 'fields'];
    // mountains come round often: the switchbacks are the point of this mode
    const sinceMtn = this.gen.d - (this.gen.lastMtn ?? -1e9);
    let b = sinceMtn > 3500 && prev !== 'mountain' && R() < 0.75 ? 'mountain' : opts[(R() * opts.length) | 0];
    if (b === 'mountain') this.gen.lastMtn = this.gen.d;
    this.gen.biome = b; this.gen.thG = clamp(this.gen.thG + (R() - 0.5) * 0.7, -0.5, 0.5); if (b === 'mountain') this.gen.thG = 0;   // switchbacks swing 75 degrees each way: only round straight on do they stay clear of themselves
    this._plan(b, b === 'village' ? 400 : 900 + R() * 900);
  }
  // walk the plan, one point every STEP metres
  _extend(until) {
    const G = this.gen, pts = [], P = this.path;
    while (G.d < until) {
      if (!G.cur) { if (!G.queue.length) this._nextBiome(); G.cur = G.queue.shift(); G.t = 0; if (G.cur.turnTo !== undefined) { let d = G.cur.turnTo - G.th; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; G.cur.turn = d; G.cur.len = Math.abs(d) * G.cur.r + 1e-3; G.cur.k0 = G.cur.k1 = Math.sign(d) / G.cur.r; } }
      const c = G.cur, f = c.len ? G.t / c.len : 1;
      let k = lerp(c.k0, c.k1, f);
      if (c.turnTo !== undefined) { const left = c.turnTo - G.th, l2 = left - Math.round(left / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(l2) < STEP / c.r) { G.th = c.turnTo; k = 0; G.t = c.len; } }
      G.k += (k - G.k) * (c.hairpin ? 0.7 : 0.35);                      // a little easement everywhere
      // the heading never passes 80 degrees either way: the road always makes ground forwards, so it cannot cross itself
      if (G.k * G.th > 0 && Math.abs(G.th) > 1.05 && c.turnTo === undefined) G.k *= clamp((1.35 - Math.abs(G.th)) / 0.3, 0, 1);
      G.th = clamp(G.th + G.k * STEP, -1.4, 1.4);
      G.x += Math.sin(G.th) * STEP; G.s += Math.cos(G.th) * STEP; G.d += STEP;
      // height: ease towards the section's grade, never steeper than 10 %
      const gt = clamp(c.grade ?? 0, -0.1, 0.1) * (G.h > 700 ? (c.grade > 0 ? 0.3 : 1.3) : G.h < -50 ? (c.grade < 0 ? 0.3 : 1.3) : 1);
      G.grade += (gt - G.grade) * 0.06; G.h += G.grade * STEP;
      pts.push({ x: G.x, s: G.s, wl: HW, wr: HW, h: G.h, sl: c.vil ? 0 : clamp(-G.k * 6, -0.06, 0.06) });   // a little crossfall into bends
      this.B.push(c.biome); this.LIM.push(c.limit); this.SOLID.push(!!c.solid || Math.abs(G.k) > 1 / 90); this.RAIL.push(c.rail || 0); this.VIL.push(c.vil || 0); this.SQ.push(c.square || 0); this.XR.push(c.cross || 0);
      if (c.village) { this.marks.push({ i: this.B.length - 1, village: c.village, enter: c.enter && G.t === 0, exit: c.exit && G.t + STEP >= c.len }); }
      if (c.hairpin && G.t === 0) this.marks.push({ i: this.B.length - 1, hairpin: c.hairpin });
      G.t += STEP; if (G.t >= c.len) G.cur = null;
    }
    if (pts.length) {
      const n0 = P.n; P.add(pts);
      for (let i = n0; i < P.n; i += 3) { const key = Math.floor(P.X[i] / 60) + ',' + Math.floor(P.S[i] / 60); let l = this.bucket.get(key); if (!l) this.bucket.set(key, (l = [])); l.push(i);
        for (const a of [-240, -80, 80, 240]) for (const b of [-240, -80, 80, 240]) { const tk = Math.floor((P.X[i] + a) / 160) + ',' + Math.floor((P.S[i] + b) / 160); if (this.tiles.has(tk)) this.stale.add(tk); } }
    }
  }
  _near(x, s, r) { const out = [], R = Math.ceil(r / 60), cx = Math.floor(x / 60), cs = Math.floor(s / 60); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const l = this.bucket.get((cx + a) + ',' + (cs + b)); if (l) for (const i of l) out.push(i); } return out; }

  _far(x, s) {
    const key = Math.floor(x / 160) + ',' + Math.floor(s / 160), hit = this._farC.get(key); if (hit && hit.n === this.path.n && hit.lo === this.gLo) return { i: hit.i, d: Math.hypot(this.path.X[hit.i] - x, this.path.S[hit.i] - s) };
    const P = this.path; let bd = 1e18, bi = this.gLo; for (let i = this.gLo; i < P.n; i += 4) { const d = (P.X[i] - x) ** 2 + (P.S[i] - s) ** 2; if (d < bd) { bd = d; bi = i; } }
    this._farC.set(key, { i: bi, n: P.n, lo: this.gLo }); return { i: bi, d: Math.sqrt(bd) };
  }
  /** ground height: the road's height blended over the nearby road, hills and mountains away from it.
   *  Only the road from gLo on counts (the stretch around the car and ahead): road left far behind can
   *  pass close by at a very different height, and must not lift or sink the ground here. */
  groundAt(x, s) {
    const P = this.path, lo = this.gLo; let ws = 0, hs = 0, dmin = 1e9, hn = 0, bi = 0, cut = 1e9; const near = this._nl || (this._nl = []); near.length = 0;
    // the weights fade out towards the edge of the search radius, so nothing jumps where a road point drops out of it
    for (const i of this._near(x, s, 240)) { if (i < lo) continue; const d = Math.hypot(P.X[i] - x, P.S[i] - s); if (d > 240) continue; if (d < 60) near.push(i); const w = clamp((240 - d) / 90, 0, 1) / (d * d + 100); ws += w; hs += w * P.H[i]; if (d < dmin) { dmin = d; hn = P.H[i]; bi = i; }
    }
    // the road is cut into the hillside: within 12 m of any road the ground stays below it, then a gentle bank
    // (about 22 degrees, so you can see across the inside of a bend) out to 40 m, and a steep mountainside beyond.
    // Distances and heights come from the road's own line between points, so a slope leaves no steps in the grass
    let best = 1e9;
    for (const i0 of near) for (let i = Math.max(lo, i0 - 2); i <= Math.min(P.n - 2, i0 + 1); i++) {
      const ax = P.X[i], as = P.S[i], vx = P.X[i + 1] - ax, vs = P.S[i + 1] - as, t = clamp(((x - ax) * vx + (s - as) * vs) / (vx * vx + vs * vs || 1), 0, 1);
      const d = Math.hypot(ax + vx * t - x, as + vs * t - s), rh = lerp(P.H[i], P.H[i + 1], t);
      if (d < best) { best = d; dmin = Math.min(dmin, d); hn = rh; bi = i; }
      cut = Math.min(cut, rh - 0.95 + clamp(d - 12, 0, 28) * 0.4 + Math.max(0, d - 40) * 1.2); }
    if (dmin > 1e8) { const f = this._far(x, s); dmin = f.d; hn = P.H[f.i]; bi = f.i; }
    const w0 = 0.15 / (240 * 240); hs += w0 * hn; ws += w0;
    const base = hs / ws, biome = this.B[bi] || 'fields';
    const amp = biome === 'mountain' ? 70 : biome === 'hills' ? 16 : biome === 'forest' ? 10 : 5;
    const n = Math.sin(x / 170 + 1.1) * Math.sin(s / 210 + 0.3) + 0.6 * Math.sin(x / 73 - s / 91) + 0.3 * Math.sin(x / 31 + s / 37);
    let h = base + amp * n * clamp((dmin - 20) / 160, 0, 1) + (biome === 'mountain' ? 40 * clamp((dmin - 60) / 300, 0, 1) : 0);
    if (this.VIL[bi]) return { h: lerp(hn - 0.35, h, clamp((dmin - (this.VIL[bi] === 3 ? 50 : 34)) / 16, 0, 1)), dmin, biome, i: bi };   // villages sit on level ground at the road's height
    if (dmin < 26) h = lerp(hn - 0.95, h, clamp((dmin - 12) / 14, 0, 1));
    h = Math.min(h, cut);
    return { h, dmin, biome, i: bi };
  }

  /* ------------------------------ meshes ------------------------------ */
  // road, shoulders and verges for points a..b
  _chunk(a, b) {
    const P = this.path, g = new THREE.Group(), M = this.mat, R = this.R;
    const gnd = (i, lat) => { const x = P.X[i] + P.TS[i] * lat, s = P.S[i] - P.TX[i] * lat; return this.groundAt(x, s).h; };
    const roadG = P.strip(a, b, (i) => -HW, () => HW, { vScale: 18, skip: (i) => this.SOLID[i] }), roadS = P.strip(a, b, () => -HW, () => HW, { vScale: 18, skip: (i) => !(this.SOLID[i] || this.SOLID[i - 1] || this.SOLID[i + 1]) });   // the solid strip reaches one point into the dashed one, or the piece between them is a hole in the road
    for (const [geo, m] of [[roadG, M.road], [roadS, M.roadSolid]]) { const me = new THREE.Mesh(geo, m); me.receiveShadow = true; g.add(me); }
    // on the inside of a hairpin a wide strip would reach past the bend's centre and fold over itself (a zigzag
    // edge): offsets on the inside are kept within 70 % of the local radius
    const inner = (i, lat) => { const sd = Math.sign(lat); let k = 0; for (let q = -5; q <= 5; q++) k = Math.max(k, P.K[P.idx(i + q)] * sd); return k > 0 ? sd * Math.max(HW + 0.4, Math.min(Math.abs(lat), 0.7 / k)) : lat; };
    g.add(new THREE.Mesh(P.strip(a, b, (i) => inner(i, -HW - 0.9), () => -HW, { dy: -0.03 }), M.shoulder));
    g.add(new THREE.Mesh(P.strip(a, b, () => HW, (i) => inner(i, HW + 0.9), { dy: -0.03 }), M.shoulder));
    // verges: from the shoulder down (or up) to the ground, like a cutting or an embankment
    g.add(new THREE.Mesh(P.strip(a, b, (i) => inner(i, -HW - 7), (i) => inner(i, -HW - 0.9), { vScale: 20, dy: -0.03, skip: (i) => this.VIL[i] === 3, yA: (i, l) => gnd(i, l) }), M.verge));
    g.add(new THREE.Mesh(P.strip(a, b, (i) => inner(i, HW + 0.9), (i) => inner(i, HW + 7), { vScale: 20, dy: -0.03, skip: (i) => this.VIL[i] === 3, yB: (i, l) => gnd(i, l) }), M.verge));
    // guard rails: valley side on the passes, both sides through hairpins
    const C = courseMats(), yb = (top) => (i, l) => P.yAt(i, l) + top;
    for (const sd of [-1, 1]) g.add(new THREE.Mesh(P.strip(a, b, () => sd * (HW + 1.3), () => sd * (HW + 1.3), { yA: yb(0.35), yB: yb(0.75), vScale: 4, skip: (i) => !(this.RAIL[i] === 2 || this.RAIL[i] === sd) }), C.armco));
    // Leitpfosten every 50 m, signs, villages, trees
    const posts = [], trees = [];
    for (let i = a; i <= b; i++) {
      const d = P.D[i];
      if (Math.floor(d / 50) !== Math.floor((d - STEP) / 50) && this.B[i] !== 'village') for (const sd of [-1, 1]) posts.push(P.at(i, sd * (HW + 1.5)));
      if (i > 0 && this.LIM[i] !== this.LIM[i - 1]) this._sign(g, i, this.signs[this.LIM[i]] || this.signs[100]);
    }
    if (posts.length) { const pg = new THREE.BoxGeometry(0.12, 1.0, 0.12); pg.translate(0, 0.5, 0); const im = new THREE.InstancedMesh(pg, M.post, posts.length), mt = new THREE.Matrix4();
      posts.forEach((p, k) => im.setMatrixAt(k, mt.makeTranslation(p.x, p.y, p.z))); g.add(im); }
    for (const m of this.marks) {
      if (m.i < a || m.i > b) continue;
      if (m.hairpin) { const i = Math.max(0, m.i - 12); this._chevron(g, i, m.hairpin); this._sign(g, Math.max(0, m.i - 30), this.signs[50]); }
      if (m.enter) { this._church = false; this._place(g, m.i, m.village, false); } if (m.exit) this._place(g, m.i, m.village, true);
    }
    this._streets(g, a, b);
    // trees: thick in the forest and on the passes, rows and copses in the fields
    for (let i = a; i <= b; i += 2) {
      const bio = this.B[i], dens = bio === 'forest' ? 3 : bio === 'mountain' ? 1.4 : bio === 'village' ? 0.15 : 0.45;
      for (let k = 0; k < dens; k++) { if (R() > dens - k) break; const sd = R() < 0.5 ? -1 : 1, lat = sd * (HW + 6 + Math.pow(R(), 1.4) * (bio === 'forest' ? 90 : 160));
        const x = P.X[i] + P.TS[i] * lat, s = P.S[i] - P.TX[i] * lat, gr = this.groundAt(x, s); if (gr.dmin < HW + 5 || (this.VIL[gr.i] && gr.dmin < 50)) continue;
        if (bio === 'fields' && Math.sin(x / 70) * Math.sin(s / 90) < 0.35 && Math.abs(lat) > 14) continue;     // fields stay open except for copses
        trees.push({ x, s, y: gr.h, size: 0.8 + R() * 0.7, kind: bio === 'mountain' || (bio === 'forest' && R() < 0.65) ? 1 : 0 }); }
      if (bio === 'fields' && i % 8 === 0 && Math.sin(P.D[i] / 400) > 0.3) for (const sd of [-1, 1]) { const p = P.at(i, sd * (HW + 3.5)); trees.push({ x: p.x, s: -p.z, y: p.y - 0.2, size: 1.1, kind: 0 }); }   // an Allee
    }
    g.add(forest(trees));
    this.group.add(g); return { a, b, g };
  }
  _sign(g, i, mat) {
    const P = this.path, p = P.at(i, HW + 1.8), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), this.mat.signPole); pole.position.set(p.x, p.y + 1.2, p.z); g.add(pole);
    const sg = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), mat); sg.position.set(p.x, p.y + 2.2, p.z); sg.rotation.y = -P.heading(i); g.add(sg);
  }
  _chevron(g, i, dir) {
    const P = this.path;
    for (const [k, off] of [[0, 0], [1, 8], [2, 16]]) { const j = Math.min(P.n - 1, i + 10 + off); const q = P.at(j, -dir * (HW + 2.5 + off * 0.3));   // on the outside of the bend
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), this.chev[dir]); m.position.set(q.x, q.y + 1.3, q.z); m.rotation.y = -P.heading(i); g.add(m);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), this.mat.signPole); pole.position.set(q.x, q.y + 0.5, q.z); g.add(pole); }
  }
  _place(g, i, name, end) {
    const P = this.path, p = P.at(i, HW + 1.8), mat = new THREE.MeshBasicMaterial({ map: placeSign(name, 'Landkreis', end, end ? VILLAGES[this.village_i % VILLAGES.length] : null) });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), mat); m.position.set(p.x, p.y + 1.9, p.z); m.rotation.y = -P.heading(i); g.add(m);
    for (const o of [-0.6, 0.6]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 6), this.mat.signPole); pole.position.set(p.x + P.TS[i] * o, p.y + 0.7, p.z + P.TX[i] * o); g.add(pole); }
  }

  // a point beside the road at distance d: x, y, z for three.js and the heading there
  _pt(d, lat) { const P = this.path, i = this._idx(d), k = Math.min(P.n - 1, i + 1), t = clamp((d - P.D[i]) / Math.max(1e-3, P.D[k] - P.D[i]), 0, 1);
    const tx = lerp(P.TX[i], P.TX[k], t), ts = lerp(P.TS[i], P.TS[k], t), x = lerp(P.X[i], P.X[k], t) + ts * lat, s = lerp(P.S[i], P.S[k], t) - tx * lat;
    return { x, s, y: lerp(P.H[i], P.H[k], t), z: -s, tx, ts, head: Math.atan2(tx, ts) }; }

  // village and town streets for points a..b: pavements with kerbs, a row of buildings on each side
  // (detached houses with front gardens in villages, terraced town houses with shops in towns), street
  // lamps, a market square with a fountain, a maypole and the church. All of it is merged by material.
  _streets(g, a, b) {
    const P = this.path, R = this.R, V = this.village, M = this.mat, VIL = this.VIL; if (!V.townHouse) return;
    let any = false; for (let i = a; i <= b; i++) if (VIL[i]) { any = true; break; } if (!any) return;
    M.pave = M.pave || new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (q, w, h) => { q.fillStyle = '#a8a49c'; q.fillRect(0, 0, w, h); for (let k = 0; k < 2500; k++) { const v = 140 + Math.random() * 50 | 0; q.fillStyle = `rgba(${v},${v - 2},${v - 6},0.5)`; q.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      q.fillStyle = 'rgba(60,58,54,0.45)'; for (let k = 0; k <= 4; k++) { q.fillRect(0, k * h / 4, w, 2); q.fillRect(k * w / 4, 0, 2, h); } }), roughness: 0.9 });
    M.cobble = M.cobble || new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (q, w, h) => { q.fillStyle = '#6a645c'; q.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -8 : 0; x < w; x += 16) { const v = 120 + Math.random() * 60 | 0; q.fillStyle = `rgb(${v},${v - 6},${v - 14})`; q.beginPath(); q.roundRect(x + 1.5, y + 1.5, 13, 13, 4); q.fill(); } }), roughness: 0.85 });
    M.kerb = M.kerb || new THREE.MeshStandardMaterial({ color: 0xc4c0b8, roughness: 0.8, side: THREE.DoubleSide });
    const XR = this.XR, on = (i) => !VIL[i], xon = (i) => !VIL[i] || XR[i] === 1, up = (i, l) => P.yAt(i, l) + 0.12, low = (i, l) => P.yAt(i, l) - 0.4;
    for (const sd of [-1, 1]) {
      const A = (x) => (sd < 0 ? -x : x);
      g.add(new THREE.Mesh(P.strip(a, b, sd < 0 ? () => -HW - 3.3 : () => HW + 0.25, sd < 0 ? () => -HW - 0.25 : () => HW + 3.3, { dy: 0.12, vScale: 2, uB: 1.5, skip: xon }), M.pave));
      g.add(new THREE.Mesh(P.strip(a, b, () => A(HW + 0.25), () => A(HW + 0.25), { yA: (i, l) => P.yAt(i, l) - 0.03, yB: up, vScale: 2, skip: xon }), M.kerb));
      g.add(new THREE.Mesh(P.strip(a, b, () => A(HW + 3.3), () => A(HW + 3.3), { yA: low, yB: up, vScale: 2, skip: (i) => !VIL[i] || this.SQ[i] === sd || this.XR[i] === 1 }), M.kerb));
      // market square: cobbles from the pavement back to the church
      g.add(new THREE.Mesh(P.strip(a, b, sd < 0 ? () => -HW - 23 : () => HW + 3.3, sd < 0 ? () => -HW - 3.3 : () => HW + 23, { dy: 0.12, vScale: 4, uB: 5, skip: (i) => this.SQ[i] !== sd }), M.cobble));
      // a side street at each crossroads, 12 m wide, running off between the blocks
      g.add(new THREE.Mesh(P.strip(a, b, sd < 0 ? () => -HW - 45 : () => HW, sd < 0 ? () => -HW : () => HW + 45, { dy: 0.005, vScale: 18, skip: (i) => !(XR[i] === 1 || XR[P.idx(i - 1)] === 1 || XR[P.idx(i + 1)] === 1) }), M.road));
      g.add(new THREE.Mesh(P.strip(a, b, () => A(HW + 23), () => A(HW + 23), { yA: low, yB: up, vScale: 2, skip: (i) => this.SQ[i] !== sd }), M.kerb));
    }
    const town = new THREE.Group(), st = this._st || (this._st = { [-1]: 0, 1: 0, bus: false, church: false, sq: {} });
    const put = (o, j, lat, sd, dy = 0.1, turn = 0) => { const p = P.at(j, lat); o.position.set(p.x, P.H[j] + dy, p.z); o.rotation.y = -P.heading(j) - sd * Math.PI / 2 + turn; town.add(o); return o; };
    const jAt = (i, metres) => Math.min(P.n - 1, i + Math.round(metres / STEP));
    for (let i = a; i <= b; i++) {
      const vil = VIL[i]; if (!vil) continue; const D = P.D[i];
      if (XR[i] === 1) { st[-1] = Math.max(st[-1], D + 10); st[1] = Math.max(st[1], D + 10); continue; }   // the crossroads: no buildings or people on it
      if (i > 0 && !VIL[i - 1]) { st[-1] = st[1] = D + 6; st.bus = false; st.church = false; }   // the place-name sign
      // lamps every 32 m, alternating sides
      if (Math.floor(D / 32) !== Math.floor((D - STEP) / 32)) { const sd = Math.floor(D / 32) % 2 ? 1 : -1; for (const q of [sd]) if (this.SQ[i] !== q) put(V.item('lamp'), i, q * (HW + 0.6), q, 0.12); }
      for (const sd of [-1, 1]) {
        if (D < st[sd]) continue;
        if (this.SQ[i] === sd) {   // the square: 56 m of cobbles with a fountain, a maypole, benches, trees and the church at the back
          const c = jAt(i, 28); st[sd] = D + 56;
          put(V.item('fountain'), c, sd * (HW + 13), sd, 0.12);
          put(V.item('maypole'), jAt(i, 12), sd * (HW + 6.5), sd, 0.12);
          for (const [al, l] of [[-5, 9], [5, 9], [-5, 17], [5, 17]]) put(V.item('bench'), jAt(i, 28 + al), sd * (HW + l), sd, 0.12, al < 0 ? Math.PI / 2 : -Math.PI / 2);
          for (const al of [4, 52]) for (const l of [7, 19]) put(V.item('streetTree'), jAt(i, al), sd * (HW + l), sd, 0.12);
          for (let k = 1; k < 19; k++) if (k % 3) put(V.item('bollard'), jAt(i, k * 3), sd * (HW + 3.1), sd, 0.12);
          put(V.churchMesh(), c, sd * (HW + 38.5), sd, 0.12); st.church = true;
          continue;
        }
        let o, w, d, front, dx = 0, gap;
        if (vil === 2) { o = V.townHouse(); w = o.userData.w; d = o.userData.d; front = HW + 3.35; gap = R() < 0.12 ? 3 + R() * 3 : 0.05; }
        else if (!st.church && R() < 0.05) { o = V.churchMesh(); w = 12; d = 15.5; front = HW + 5; gap = 6; st.church = true; }
        else { o = V.house(); w = o.userData.w; d = o.userData.d; dx = o.userData.dx; front = HW + 3.4 + 3 + R() * 4; gap = 3 + R() * 6; }
        const jEnd = i + Math.ceil(w / STEP); let blocked = jEnd >= P.n - 1 || !VIL[jEnd]; for (let q = i; q <= jEnd + 1 && !blocked; q++) if (XR[P.idx(q)] === 1) blocked = true;
        if (blocked) { st[sd] = D + 4; continue; }
        const c = jAt(i, w / 2); put(o, c, sd * (front + d / 2), sd, vil >= 2 ? 0.12 : 0.1);
        if (dx) { const p = P.at(jAt(i, w / 2 + sd * dx), sd * (front + d / 2)); o.position.x = p.x; o.position.z = p.z; }
        if (vil === 1 && front > HW + 4.5) {   // front garden: a hedge or a picket fence along the pavement
          const kind = R() < 0.5 ? 'hedge' : 'fence'; for (let m = 0.5; m < w + gap - 1; m += 1) put(V.item(kind), jAt(i, m), sd * (HW + 3.6), sd, 0.1);
          if (R() < 0.5) put(V.item('streetTree'), jAt(i, w + gap / 2), sd * (front + 2), sd, 0.1);
        }
        if (!st.bus && vil && R() < 0.15) { put(V.item('busStop'), jAt(i, w + gap / 2), sd * (HW + 2.3), sd, 0.12); st.bus = true; }
        st[sd] = D + w + gap;
      }
    }
    if (town.children.length) g.add(bake(town));
  }
  _drop(c) { this.group.remove(c.g); c.g.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }

  // ground tiles on a fixed grid around the car
  _tile(tx, ts) {
    const T = 160, n = 20, cell = T / n, P = this.path, pos = new Float32Array((n + 1) ** 2 * 3), col = new Float32Array((n + 1) ** 2 * 3), idx = [], c = new THREE.Color();
    const FIELDS = [[0.73, 0.64, 0.3], [0.42, 0.55, 0.22], [0.52, 0.42, 0.28], [0.85, 0.78, 0.2], [0.38, 0.5, 0.24]];
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) {
      const k = a * (n + 1) + b, x = tx * T + b * cell, s = ts * T + a * cell, gr = this.groundAt(x, s);
      pos[k * 3] = x; pos[k * 3 + 1] = gr.h - 0.05; pos[k * 3 + 2] = -s;
      const v = 0.94 + 0.06 * Math.sin(x * 0.07 + s * 0.05);
      if (gr.biome === 'fields' && gr.dmin > 12) { const fx = Math.floor((x * 0.8 + s * 0.6) / 70), fs = Math.floor((s * 0.8 - x * 0.6) / 110), f = FIELDS[((fx * 73856093) ^ (fs * 19349663)) >>> 0 & 3 ? (((fx * 31 + fs * 17) % 5) + 5) % 5 : 1]; c.setRGB(f[0] * 0.62, f[1] * 0.62, f[2] * 0.62); }
      else if (gr.biome === 'mountain') { const rock = clamp((gr.h - 250) / 220, 0, 1) * clamp((gr.dmin - 30) / 60, 0, 1); c.setRGB(lerp(0.26, 0.47, rock), lerp(0.37, 0.45, rock), lerp(0.18, 0.42, rock)); if (gr.h > 560 && gr.dmin > 80) c.setRGB(0.86, 0.88, 0.9); }
      else if (gr.biome === 'forest') c.setRGB(0.2, 0.3, 0.14); else c.setRGB(0.29, 0.42, 0.2);
      c.multiplyScalar(v); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      if (a < n && b < n) idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, this.mat.ground); m.receiveShadow = true; this.group.add(m); return m;
  }

  /* ------------------------------ per frame ------------------------------ */
  start(seed) {
    this.reset(seed); const P = this.path;
    this.loc = P.locate(P.X[25], P.S[25], 25, {}); this.dist = 0; this.lastAlong = P.D[25];
    this._stream(true);
    return { x: P.X[25] + P.TS[25] * LANE, s: P.S[25] - P.TX[25] * LANE, psi: P.heading(25), i: 25 };
  }
  _stream(all) {
    const P = this.path, i = this.loc.i, px = P.X[i], ps = P.S[i];
    this.gLo = Math.max(this.gLo, i - 300);      // road more than ~1.2 km behind no longer shapes the ground
    // keep the road generated well ahead in a straight line (switchbacks fold a lot of road into little distance)
    let guard = 0; while (Math.hypot(P.X[P.n - 1] - px, P.S[P.n - 1] - ps) < 1500 && guard++ < 50) this._extend(this.gen.d + 400);
    // road chunks up to ~1 km of road ahead, dropped ~400 m behind
    let budget = all ? 99 : 1;
    while (budget-- > 0 && this.built < P.n - 2 && P.D[this.built] < P.D[i] + 1100) { const b = Math.min(P.n - 2, this.built + 60); this.chunks.push(this._chunk(this.built, b)); this.built = b; }
    this.chunks = this.chunks.filter((c) => { if (P.D[c.b] < P.D[i] - 450) { this._drop(c); return false; } return true; });
    // ground tiles in a radius around the car
    const T = 160, cx = Math.floor(px / T), cs = Math.floor(ps / T), RAD = 5; let made = all ? 999 : 2;
    for (let r = 0; r <= RAD && made > 0; r++) for (let a = -r; a <= r && made > 0; a++) for (let b = -r; b <= r && made > 0; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const key = (cx + a) + ',' + (cs + b); if (this.tiles.has(key)) continue; this.tiles.set(key, this._tile(cx + a, cs + b)); made--; }
    // tiles laid before the road came near them: rebuilt to its shape, nearest to the car first
    if (this.stale.size) { const dist = (k) => { const [a, b] = k.split(',').map(Number); return Math.max(Math.abs(a - cx), Math.abs(b - cs)); }, list = [...this.stale].sort((a, b) => dist(a) - dist(b));
      for (const key of all ? list : list.slice(0, 2)) { this.stale.delete(key); const old = this.tiles.get(key); if (!old) continue; const [a, b] = key.split(',').map(Number); this.tiles.set(key, this._tile(a, b)); this.group.remove(old); old.geometry.dispose(); } }
    for (const [key, m] of this.tiles) { const [a, b] = key.split(',').map(Number); if (Math.abs(a - cx) > RAD + 1 || Math.abs(b - cs) > RAD + 1) { this.group.remove(m); m.geometry.dispose(); this.tiles.delete(key); } }
  }
  update(dt, veh) {
    const ev = [], P = this.path;
    P.locate(veh.x, veh.s, this.loc.i, this.loc);
    const d = this.loc.along - this.lastAlong; if (Math.abs(d) < 200) this.dist = Math.max(this.dist, this.dist + d); this.lastAlong = this.loc.along;
    this._stream(false);
    // a village name when you pass its sign
    for (const m of this.marks) if (m.enter && !m.shown && Math.abs(P.D[m.i] - this.loc.along) < 8) { m.shown = true; ev.push({ type: 'village', name: m.village }); }
    for (const m of this.marks) if (m.hairpin && !m.passed && this.loc.along > P.D[m.i] + 60 && this.loc.along < P.D[m.i] + 140) { m.passed = true; ev.push({ type: 'hairpin' }); }
    if ((this._prune = (this._prune || 0) + 1) % 120 === 0) this.marks = this.marks.filter((m) => P.D[m.i] > this.loc.along - 600 || !m.shown && m.enter);
    this.clock += dt;
    if (!this.noTraffic) this._traffic(dt, veh);
    return ev;
  }
  biome() { return this.B[this.loc.i] || 'fields'; }
  limit() { return this.LIM[this.loc.i] || 100; }

  /* ------------------------------ traffic ------------------------------ */
  _get(kind) { const p = this.pool[kind] || (this.pool[kind] = []); const m = p.pop() || this.factory.create(kind); m.visible = true; this.group.add(m); m.rotation.order = 'YXZ'; return m; }
  _release(c) { this.group.remove(c.mesh); (this.pool[c.kind] || (this.pool[c.kind] = [])).push(c.mesh); }
  _traffic(dt, veh) {
    const P = this.path, R = this.R, here = this.loc.along, G = this.npcG ?? 1;   // G: what the weather leaves of the grip
    this.spawnT = (this.spawnT || 0) - dt;
    if (this.spawnT <= 0 && this.cars.length < (this.wide ? 6 : 10)) {
      this.spawnT = this.wide ? 1.4 : 0.8; const dir = R() < (this.wide ? 0.25 : 0.6) ? -1 : 1, d = here + (dir < 0 ? 500 + R() * 400 : 250 + R() * 300);
      if (d < P.D[P.n - 2] && !this.cars.some((c) => c.dir === dir && Math.abs(c.d - d) < 60)) {
        const tractor = dir > 0 && R() < 0.1, kind = tractor ? 'tractor' : R() < 0.12 ? 'van' : everyday(R);
        const mesh = this._get(kind); const vd = (tractor ? 25 + R() * 8 : 75 + R() * 30) / KMH;
        this.cars.push({ kind, mesh, d, dir, v: vd * 0.9, vd, x: 0, s: 0, psi: 0, L: mesh.userData.L, W: mesh.userData.W, m: tractor ? 4200 : 1500, I: 1500 * 6, vx: 0, vs: 0, r: 0, hint: -1, crashed: false, passed: false });
      }
    }
    const q = {};
    for (const c of this.cars) {
      if (!c.crashed) {
        // speed: the bend ahead, the limit, whoever is in front in the same lane, the player
        const ia = this._idx(c.d + c.dir * 40), k = Math.abs(P.K[ia]) + 1e-5, vCurve = Math.sqrt(3.4 * G / k), lim = ((this.LIM[ia] || 100) / KMH + 1.5) * (0.62 + 0.38 * G);
        let vt = Math.min(c.vd, vCurve, lim), gap = 1e9, lead = 0;
        for (const o of this.cars) if (o !== c && o.dir === c.dir) { const g = (o.d - c.d) * c.dir - (o.L + c.L) / 2; if (g > -2 && g < gap) { gap = g; lead = o.crashed ? 0 : o.v; } }
        const pg = (here - c.d) * c.dir - (veh.L + c.L) / 2; if (pg > -2 && pg < gap && Math.abs(this.loc.lat - c.dir * LANE) < 2.6) { gap = pg; lead = Math.max(0, veh.speed * Math.cos(veh.psi - P.heading(this.loc.i)) * c.dir); }
        const safe = 6 + c.v * 0.9 / G; if (gap < safe * 1.6) vt = Math.min(vt, gap < safe ? lead * clamp(gap / safe, 0, 1) : lead);
        const acc = clamp((vt - c.v) * 1.1, -8 * G, c.kind === 'tractor' ? 0.6 : 2 * G); c.v = Math.max(0, c.v + acc * dt); c.brake = acc < -1.2;
        c.d += c.dir * c.v * dt;
        const i = this._idx(c.d), j = Math.min(P.n - 1, i + 1), t = clamp((c.d - P.D[i]) / Math.max(1e-3, P.D[j] - P.D[i]), 0, 1), lat = c.dir * LANE;
        const tx = lerp(P.TX[i], P.TX[j], t), ts = lerp(P.TS[i], P.TS[j], t), x = lerp(P.X[i], P.X[j], t) + ts * lat, s = lerp(P.S[i], P.S[j], t) - tx * lat;
        c.vx = (x - c.x) / Math.max(dt, 1e-4); c.vs = (s - c.s) / Math.max(dt, 1e-4); c.x = x; c.s = s; c.psi = Math.atan2(tx, ts) + (c.dir < 0 ? Math.PI : 0); c.i = i;
        c.h = lerp(P.H[i], P.H[j], t) + lat * P.SL[i];
        c.mesh.rotation.x = Math.atan2(P.H[Math.min(P.n - 1, i + 2)] - P.H[Math.max(0, i - 2)], P.D[Math.min(P.n - 1, i + 2)] - P.D[Math.max(0, i - 2)] || 1) * c.dir;
      } else {
        const sp = Math.hypot(c.vx, c.vs); if (sp > 0.05) { const dd = Math.min(sp, 7 * G * dt); c.vx -= c.vx / sp * dd; c.vs -= c.vs / sp * dd; } else { c.vx = c.vs = 0; }
        c.r *= Math.exp(-dt * 2); c.psi += c.r * dt; c.x += c.vx * dt; c.s += c.vs * dt; P.locate(c.x, c.s, c.i ?? -1, q); c.i = q.i; c.h = P.H[q.i] + clamp(q.lat * q.sl, -3, 3); c.d = q.along;
      }
      const m = c.mesh, u = m.userData; m.position.set(c.x, c.h, -c.s); m.rotation.y = -c.psi;
      const spin = c.v * dt / u.wheelR; for (const w of u.wheels) w.rotation.z -= spin;
      u.tail.emissiveIntensity = c.brake || c.crashed ? 6 : 0.3; lodFor(m, Math.abs(c.d - here));
    }
    this.cars = this.cars.filter((c) => { if (c.done || Math.abs(c.d - here) > 1000 || (c.dir < 0 && c.d < here - 300) || (c.dir > 0 && c.d < here - 400) || c.d < 0) { this._release(c); return false; } return true; });
  }
  _idx(d) { const P = this.path, D = P.D; let lo = 0, hi = P.n - 1; d = clamp(d, 0, D[hi]); while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (D[mid] <= d) lo = mid; else hi = mid; } return lo; }
  collide(veh, onHit) {
    for (const c of this.cars) {
      if (Math.abs(c.x - veh.x) > 9 || Math.abs(c.s - veh.s) > 9) continue;
      const hit = sat(veh, c); if (!hit) continue;
      const pre = Math.hypot(veh.vx - c.vx, veh.vs - c.vs); const j = resolve(veh, c, hit, 0.15, 0.35);
      if (j > 0) { if (j / c.m > 3 || pre > 8) { c.crashed = true; c.brake = true; } c.v = Math.min(c.v, Math.hypot(c.vx, c.vs)); onHit(c, j, pre); }
    }
  }
  /** close passes with oncoming cars and overtakes, for the score */
  passes(veh) {
    const out = [];
    for (const c of this.cars) {
      if (c.crashed || c.passed) continue; const rel = (this.loc.along - c.d) * 1;
      if (c.dir < 0 ? rel > 0 : rel > (veh.L + c.L) / 2) { c.passed = true; const gap = Math.hypot(c.x - veh.x, c.s - veh.s) - (c.W + veh.W) / 2; out.push({ c, gap, oncoming: c.dir < 0, closing: c.dir < 0 ? veh.speed + c.v : veh.speed - c.v }); }
    }
    return out;
  }
  _xn(i) { const X = this.XR; return X[i] === 1 || X[this.path.idx(i - 1)] === 1 || X[this.path.idx(i + 1)] === 1; }
  _limit(i) { if (this._xn(i)) return { l: HW + 9, r: HW + 9 }; if (this.VIL[i]) return this.VIL[i] === 3 ? { l: HW + 1.2, r: HW + 1.2 } : { l: HW + 3.3, r: HW + 3.3 }; return { l: HW + 1.1 + (this.RAIL[i] === 2 || this.RAIL[i] === -1 ? 0 : 6), r: HW + 1.1 + (this.RAIL[i] === 2 || this.RAIL[i] === 1 ? 0 : 6) }; }
  walls(veh) { return courseWalls(this.path, veh, this.loc, (i) => this._limit(i)); }
  grip(x, s) { const q = this.path.locate(x, s, this.loc.i, this._g || (this._g = {})); const a = Math.abs(q.lat); return a < HW + 0.1 ? 1 : a < HW + 1 ? 0.82 : this.VIL[q.i] && a < HW + 3.4 ? 0.95 : 0.6; }
  drag(x, s) { const q = this.path.locate(x, s, this.loc.i, this._g || (this._g = {})); const a = Math.abs(q.lat); return a < HW + 1 || (this.VIL[q.i] && a < HW + 3.4) ? 0 : 0.18; }
  heightAt(x, s) { const P = this.path, q = P.locate(x, s, this.loc.i, this._h || (this._h = {})); const h = P.H[q.i] + (P.H[P.idx(q.i + 1)] - P.H[q.i]) * q.t;
    const a = Math.abs(q.lat); if (this.VIL[q.i] && a > HW + 0.25 && a < HW + 3.4 && !this._xn(q.i)) return h + 0.12;   // up the kerb onto the pavement
    return a < HW + 1 ? h + clamp(q.lat * q.sl, -3, 3) : lerp(h, this.groundAt(x, s).h, clamp((Math.abs(q.lat) - HW - 1) / 6, 0, 1)); }
  recover(veh) { const P = this.path, i = this.loc.i; veh.reset(P.X[i] + P.TS[i] * LANE, P.S[i] - P.TX[i] * LANE, 0); veh.psi = P.heading(i); veh.x = P.X[i] + P.TS[i] * LANE; veh.s = P.S[i] - P.TX[i] * LANE; }
  roadHeading() { return this.path.heading(this.loc.i); }
}
