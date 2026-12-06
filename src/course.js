// Courses: roads that go anywhere (race tracks, the endless Landstraße), as opposed to the Autobahn,
// which is a straight strip in road coordinates. Positions use the same planar (x, s) as the car,
// drawn at (x, height, -s). A Path is a polyline of centre points with widths, height and banking;
// it answers "where on the road am I" quickly from a hint (the last answer), and builds the meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { resolve, corners } from './physics.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function canvasTex(w, h, draw, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// small deterministic random numbers, so a track looks the same every time
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Path {
  /** @param closed a loop (race track) or an open road that can grow at the end (Landstraße) */
  constructor(closed) {
    this.closed = closed; this.n = 0;
    for (const k of ['X', 'S', 'WL', 'WR', 'H', 'SL', 'TX', 'TS', 'D', 'K']) this[k] = [];
    this.length = 0;
  }
  /** append centre points {x, s, wl, wr, h, sl}; sl = height change per metre to the right (banking) */
  add(pts) {
    const n0 = this.n;
    for (const p of pts) { this.X.push(p.x); this.S.push(p.s); this.WL.push(p.wl); this.WR.push(p.wr); this.H.push(p.h); this.SL.push(p.sl || 0); this.TX.push(0); this.TS.push(1); this.D.push(0); this.K.push(0); }
    this.n = this.X.length;
    this._derive(Math.max(0, n0 - 2));
  }
  _derive(from) {
    const { X, S, n, closed } = this;
    for (let i = from; i < n; i++) {
      const a = this.idx(i - 1), b = this.idx(i + 1);
      let dx = X[b] - X[a], ds = S[b] - S[a];
      if (!closed && i === 0) { dx = X[1] - X[0]; ds = S[1] - S[0]; } if (!closed && i === n - 1) { dx = X[i] - X[i - 1]; ds = S[i] - S[i - 1]; }
      const l = Math.hypot(dx, ds) || 1; this.TX[i] = dx / l; this.TS[i] = ds / l;
      this.D[i] = i === 0 ? 0 : this.D[i - 1] + Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]);
    }
    this.length = this.D[n - 1] + (closed ? Math.hypot(X[0] - X[n - 1], S[0] - S[n - 1]) : 0);
    for (let i = Math.max(0, from - 1); i < n; i++) {    // signed curvature, + = turning right
      const a = this.idx(i - 1), b = this.idx(i + 1); if (!closed && (i === 0 || i === n - 1)) { this.K[i] = 0; continue; }
      const h0 = Math.atan2(this.TX[a], this.TS[a]), h1 = Math.atan2(this.TX[b], this.TS[b]); let dh = h1 - h0; dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI;
      const dd = this.closed ? ((this.D[b] - this.D[a]) + this.length) % this.length : this.D[b] - this.D[a]; this.K[i] = dh / Math.max(1, dd);
    }
  }
  idx(i) { const n = this.n; return this.closed ? ((i % n) + n) % n : clamp(i, 0, n - 1); }
  heading(i) { return Math.atan2(this.TX[i], this.TS[i]); }
  /** distance from i to j going forward (closed loops wrap) */
  ahead(da, db) { let d = db - da; if (this.closed) { d -= Math.round(d / this.length) * this.length; } return d; }

  /**
   * Nearest point on the centre line. Searches around `hint` (an earlier answer's .i) and only
   * falls back to a full search without one, so crossing roads (Suzuka's bridge) stay apart.
   */
  locate(x, s, hint = -1, out = {}) {
    const n = this.n; let best = Infinity, bi = 0, bt = 0;
    const seg = (i) => { const j = this.idx(i + 1); if (!this.closed && i >= n - 1) return;
      const ax = this.X[i], as = this.S[i], vx = this.X[j] - ax, vs = this.S[j] - as, L2 = vx * vx + vs * vs || 1;
      const t = clamp(((x - ax) * vx + (s - as) * vs) / L2, 0, 1), px = ax + vx * t - x, ps = as + vs * t - s, d = px * px + ps * ps;
      if (d < best) { best = d; bi = i; bt = t; } };
    if (hint < 0 || hint >= n) for (let i = 0; i < n; i++) seg(i);
    else {
      let lo = hint - 12, hi = hint + 12;
      for (let k = lo; k <= hi; k++) seg(this.idx(k));
      // walked off the window: keep following in that direction (fast cars, long frames)
      for (let g = 0; g < 40 && (bi === this.idx(hi) || bi === this.idx(lo)); g++) {
        if (bi === this.idx(hi)) { for (let k = hi + 1; k <= hi + 12; k++) seg(this.idx(k)); hi += 12; } else { for (let k = lo - 12; k < lo; k++) seg(this.idx(k)); lo -= 12; }
        if (!this.closed && (hi >= n || lo < 0)) break;
      }
    }
    const j = this.idx(bi + 1), t = bt;
    const cx = lerp(this.X[bi], this.X[j], t), cs = lerp(this.S[bi], this.S[j], t);
    const tx = lerp(this.TX[bi], this.TX[j], t), ts = lerp(this.TS[bi], this.TS[j], t), tl = Math.hypot(tx, ts) || 1;
    out.i = bi; out.t = t; out.tx = tx / tl; out.ts = ts / tl;
    out.lat = (x - cx) * out.ts - (s - cs) * out.tx;                         // + = right of the centre line
    out.along = this.D[bi] + t * Math.hypot(this.X[j] - this.X[bi], this.S[j] - this.S[bi]);
    out.wl = lerp(this.WL[bi], this.WL[j], t); out.wr = lerp(this.WR[bi], this.WR[j], t);
    out.h = lerp(this.H[bi], this.H[j], t); out.sl = lerp(this.SL[bi], this.SL[j], t);
    out.k = lerp(this.K[bi], this.K[j], t);
    return out;
  }
  /** height of the road surface (or its extension) at a lateral offset from point i */
  yAt(i, lat) { return this.H[i] + clamp(lat * this.SL[i], -3, 3); }
  /** world position of lateral offset `lat` at point i */
  at(i, lat, v = new THREE.Vector3(), dy = 0) { return v.set(this.X[i] + this.TS[i] * lat, this.yAt(i, lat) + dy, -(this.S[i] - this.TX[i] * lat)); }

  /**
   * A strip along the road between two lateral offsets (functions of i), points i0..i1.
   * `vScale` metres per texture repeat along the road; `uA`/`uB` the texture's u at the two edges.
   * `yA`/`yB` optional height functions (i, lat) -> y; default is the road surface + dy.
   */
  strip(i0, i1, offA, offB, { vScale = 10, uA = 0, uB = 1, dy = 0.0, yA = null, yB = null, color = null, skip = null } = {}) {
    const pos = [], uv = [], col = [], v3 = new THREE.Vector3(); const idx = [];
    let k = 0, open = false;
    for (let ii = i0; ii <= i1; ii++) {
      const i = this.idx(ii);
      if (skip && skip(i)) { open = false; continue; }
      const a = offA(i), b = offB(i), v = (this.D[i] + (this.closed && ii >= this.n ? this.length : 0)) / vScale;
      this.at(i, a, v3, dy); if (yA) v3.y = yA(i, a); pos.push(v3.x, v3.y, v3.z);
      this.at(i, b, v3, dy); if (yB) v3.y = yB(i, b); pos.push(v3.x, v3.y, v3.z);
      uv.push(uA, v, uB, v); if (color) { const c = color(i); col.push(c.r, c.g, c.b, c.r, c.g, c.b); }
      if (open) idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      k += 2; open = true;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
}

/* ------------------------------ shared materials ------------------------------ */
let M = null;
export function courseMats() {
  if (M) return M;
  const asphalt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4a4b4e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 55 + Math.random() * 45 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},0.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(30,30,32,0.12)'; g.fillRect(0, Math.random() * h, w, 10 + Math.random() * 30); } });
  const kerb = canvasTex(64, 256, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f2f2ee' : '#c8191e'; g.fillRect(0, i * h / 4, w, h / 4); } g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(0, 0, 6, h); });
  const grass = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4d7a35'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? 'rgba(70,110,45,0.6)' : 'rgba(95,135,60,0.5)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
    for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(0, y, w, 16); } });   // mowing stripes
  const gravel = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9a98a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 140 + Math.random() * 80 | 0; g.fillStyle = `rgb(${v},${v - 12},${v - 35})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
  const armco = canvasTex(256, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d9dde0'); gr.addColorStop(0.3, '#9aa2a8'); gr.addColorStop(0.5, '#e6e9eb'); gr.addColorStop(0.7, '#8d959b'); gr.addColorStop(1, '#c8cdd0');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#5b6166'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 3, h); });
  const ads = ['AUTOBAHN RUSH', 'VOLLGAS', 'BREMSPUNKT', 'BOXENSTOPP', 'TURBO', 'SPÄTBREMSER', 'DRIFT KING', 'NITRO'];
  const adTex = ads.map((t, i) => canvasTex(512, 64, (g, w, h) => { const bg = ['#111', '#e30613', '#0b3d91', '#f5c400', '#0a7a3a', '#fff', '#222', '#6a1b9a'][i]; g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = ['#f5c400', '#fff', '#fff', '#111', '#fff', '#c8191e', '#4fc3f7', '#fff'][i]; g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 2); }, false));
  M = {
    asphalt: new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.9, color: 0xc4c4c4 }),
    line: new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    kerb: new THREE.MeshStandardMaterial({ map: kerb, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    grass: new THREE.MeshLambertMaterial({ map: grass }),
    terrain: new THREE.MeshLambertMaterial({ vertexColors: true }),
    gravel: new THREE.MeshLambertMaterial({ map: gravel, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    armco: new THREE.MeshStandardMaterial({ map: armco, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xbdbcb6, roughness: 0.9, side: THREE.DoubleSide }),
    tyres: new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.7 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.7 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8f969c, metalness: 0.7, roughness: 0.45 }),
    trunk: new THREE.MeshLambertMaterial({ color: 0x5b4330 }),
    leaf: new THREE.MeshLambertMaterial({ color: 0x3d6b2c }),
    pine: new THREE.MeshLambertMaterial({ color: 0x2c4f2a }),
    ads: adTex.map((t) => new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })),
    rock: new THREE.MeshLambertMaterial({ color: 0x8a8580, flatShading: true }),
  };
  return M;
}

/* ------------------------------ instanced trees ------------------------------ */
// one InstancedMesh per part; positions (x, y, s), size and kind (0 deciduous, 1 conifer)
export function forest(list) {
  const m = courseMats(), out = new THREE.Group(); if (!list.length) return out;
  const trunkG = new THREE.CylinderGeometry(0.18, 0.28, 1, 6); trunkG.translate(0, 0.5, 0);
  const blobG = new THREE.IcosahedronGeometry(1, 1), coneG = new THREE.ConeGeometry(1, 1, 8); coneG.translate(0, 0.5, 0);
  const dec = list.filter((t) => !t.kind), con = list.filter((t) => t.kind);
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const trunks = new THREE.InstancedMesh(trunkG, m.trunk, list.length);
  list.forEach((t, i) => trunks.setMatrixAt(i, mat.compose(v.set(t.x, t.y - 0.3, -t.s), q, sc.set(t.size, t.kind ? t.size * 2.2 : t.size * 3.2, t.size))));
  out.add(trunks);
  if (dec.length) { const b = new THREE.InstancedMesh(blobG, m.leaf, dec.length);
    dec.forEach((t, i) => { b.setMatrixAt(i, mat.compose(v.set(t.x, t.y + t.size * 4.2, -t.s), q.setFromAxisAngle(UP, t.size * 7), sc.set(t.size * 2.4, t.size * 2.2, t.size * 2.4)));
      b.setColorAt(i, col.setHSL(0.24 + (t.size * 13 % 1) * 0.07, 0.42, 0.22 + (t.size * 7 % 1) * 0.08)); }); q.identity(); out.add(b); }
  if (con.length) { const c = new THREE.InstancedMesh(coneG, m.pine, con.length);
    con.forEach((t, i) => { c.setMatrixAt(i, mat.compose(v.set(t.x, t.y + t.size * 1.2, -t.s), q, sc.set(t.size * 1.6, t.size * 6.5, t.size * 1.6))); c.setColorAt(i, col.setHSL(0.3, 0.35, 0.16 + (t.size * 11 % 1) * 0.06)); });
    out.add(c); }
  for (const o of out.children) { o.frustumCulled = false; o.castShadow = false; }
  return out;
}

/* ------------------------------ walls and surface ------------------------------ */
const WALL = { x: 0, s: 0, vx: 0, vs: 0, r: 0, m: Infinity, I: Infinity, psi: 0, L: 1, W: 1 };
/**
 * Keep a body between the barriers. `limit(i)` gives the barrier offsets {l, r} (both positive) at
 * centre point i. Every corner of the body is checked against the road's local frame.
 */
export function courseWalls(path, body, loc, limit, e = 0.25, mu = 0.35) {
  let best = null; const q = {};
  for (const p of corners(body)) {
    path.locate(p[0], p[1], loc.i, q); const lim = limit(q.i);
    let side = 0, depth = 0;
    if (q.lat > lim.r) { side = 1; depth = q.lat - lim.r; } else if (q.lat < -lim.l) { side = -1; depth = -lim.l - q.lat; }
    if (!side) continue;
    const n = [q.ts * side, -q.tx * side];      // outward normal of the barrier
    WALL.x = p[0] + n[0]; WALL.s = p[1] + n[1];
    const j = resolve(body, WALL, { n, depth, p }, e, mu);
    if (!best || j > best.j) best = { j, n, p, depth };
  }
  return best;
}
