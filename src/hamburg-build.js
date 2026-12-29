// Hamburg, part one: turns the packed map (assets/hamburg/world.bin, made by tools/hamburg/build.py) into plain
// arrays of vertices. No three.js in here, so it runs in a worker (hamburg-worker.js) and the game never stops
// to build a street. Coordinates: x east, s north in metres; drawn at (x, height, -s).
import { facade, opening, hash, FRONT } from './hamburg-facade.js';
import { bridges } from './hamburg-bridge.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export async function inflate(bytes) {
  const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')); return new Uint8Array(await new Response(st).arrayBuffer());
}
export const ROAD_CLASS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'];

/** the whole road network: nodes, edges with their points and heights, and a grid to find them by place */
export class Net {
  constructor(head, bytes) {
    this.gas = head.gas || [];
    const a = new Int32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 2), nN = head.nodes, nE = head.edges;
    this.names = head.names; this.n = nN; this.NX = new Float32Array(nN); this.NS = new Float32Array(nN); this.NH = new Float32Array(nN);
    for (let i = 0; i < nN; i++) { this.NX[i] = a[i * 2] / 10; this.NS[i] = a[i * 2 + 1] / 10; this.NH[i] = a[nN * 2 + i] / 100; }
    let q = nN * 3, f = q + nE * 8; this.edges = []; this.adj = Array.from({ length: nN }, () => []); this.cell = new Map(); this.sig = new Set(head.signals); this.trams = head.trams || []; this.rounds = head.rounds || [];
    this.hg = head.hg; { let t = a.length - (head.hg ? head.hg[3] * head.hg[4] : 0), z = 0; this.busy = head.hg ? a.slice(t - nE, t) : new Int32Array(nE); this.hz = new Float32Array(a.length - t); for (let i = 0; t < a.length; i++, t++) { z += a[t]; this.hz[i] = z / 10; } }
    for (let k = 0; k < nE; k++, q += 8) {
      const A = a[q], B = a[q + 1], fl = a[q + 2], n = a[q + 7] + 2, up = fl >> 7 & 1, X = new Float32Array(n), S = new Float32Array(n), Y = new Float32Array(n), D = new Float32Array(n);
      let px = Math.round(this.NX[A] * 10), ps = Math.round(this.NS[A] * 10); X[0] = this.NX[A]; S[0] = this.NS[A]; Y[0] = this.NH[A]; X[n - 1] = this.NX[B]; S[n - 1] = this.NS[B]; Y[n - 1] = this.NH[B];
      for (let i = 1; i < n - 1; i++) { px += a[f++]; ps += a[f++]; X[i] = px / 10; S[i] = ps / 10; }
      if (up) for (let i = 1; i < n - 1; i++) Y[i] = a[f++] / 100;
      for (let i = 1; i < n; i++) D[i] = D[i - 1] + Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]);
      const e = { id: k, a: A, b: B, cls: fl & 15, one: !!(fl >> 4 & 1), link: !!(fl >> 5 & 1), urban: !!(fl >> 6 & 1), up: !!up, ring: !!(fl >> 8 & 1), rb: !!(fl >> 9 & 1), w: a[q + 3] / 10, lanes: a[q + 4], v: a[q + 5] / 3.6, lim: a[q + 5], name: this.names[a[q + 6]], busy: this.busy[k], X, S, Y, D, n, len: D[n - 1] };
      this.edges.push(e); this.adj[A].push(k); this.adj[B].push(k);
      for (let i = 1; i < n; i++) { const m = Math.ceil((D[i] - D[i - 1]) / 25); let last = null; for (let t = 0; t <= m; t++) { const key = this._key(X[i - 1] + (X[i] - X[i - 1]) * t / m, S[i - 1] + (S[i] - S[i - 1]) * t / m); if (key === last) continue; last = key; let l = this.cell.get(key); if (!l) this.cell.set(key, (l = [])); if (l[l.length - 1] !== k) l.push(k); } }
    }
    this._merge();
    // junctions up on a bridge: the deck is widened there, so that cars can take the corner; node -> radius
    this.knee = new Map(); for (let n = 0; n < nN; n++) { const l = this.adj[n].map((k) => this.edges[k]); if (l.length < 3 || this.NH[n] < 0.6 || l.some((e) => e.ring || !e.up)) continue; this.knee.set(n, Math.max(...l.map((e) => e.w)) / 2 + 4.5); }
  }
  /** height of the ground: a grid every 50 m, each square two flat triangles, so every surface laid on it fits the next */
  H(x, s) {
    const g = this.hg; if (!g) return 0; const u = clamp((x - g[0]) / g[2], 0, g[3] - 1.001), v = clamp((s - g[1]) / g[2], 0, g[4] - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h = this.hz, k = j * g[3] + i, A = h[k], C = h[k + g[3] + 1];
    return a > b ? A + (h[k + 1] - A) * a + (C - h[k + 1]) * b : A + (h[k + g[3]] - A) * b + (C - h[k + g[3]]) * a;
  }
  /** metres of water between a place and the nearest bank, 0 on land (assets/hamburg/water.bin, one byte per 10 m) */
  setWater(w, x0, s0, nx) { this.wd = w; this.wq = [x0, s0, nx, w.length / nx]; }
  wet(x, s) { const q = this.wq; if (!q) return 0; const i = Math.floor((x - q[0]) / 10), j = Math.floor((s - q[1]) / 10); return i < 0 || j < 0 || i >= q[2] || j >= q[3] ? 0 : this.wd[j * q[2] + i]; }
  _key(x, s) { return (Math.floor(x / 50) + 1000) * 4096 + Math.floor(s / 50) + 1000; }
  /** edges within reach of a place (about 25 to 75 m) */
  near(x, s, out = []) { out.length = 0; const c = Math.floor(x / 50) + 1000, d = Math.floor(s / 50) + 1000; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.cell.get((c + i) * 4096 + d + j); if (l) for (const k of l) if (!out.includes(k)) out.push(k); } return out; }
  /** nearest point of an edge: distance along, side (+ right of its direction), height */
  proj(e, x, s, o = {}) {
    let best = 1e9; for (let i = 0; i < e.n - 1; i++) { const ax = e.X[i], as = e.S[i], vx = e.X[i + 1] - ax, vs = e.S[i + 1] - as, L2 = vx * vx + vs * vs || 1e-6, t = clamp(((x - ax) * vx + (s - as) * vs) / L2, 0, 1), dx = x - ax - vx * t, ds = s - as - vs * t, d = dx * dx + ds * ds;
      if (d < best) { best = d; const l = Math.sqrt(L2); o.i = i; o.t = t; o.tx = vx / l; o.ts = vs / l; o.lat = dx * o.ts - ds * o.tx; o.d = e.D[i] + (e.D[i + 1] - e.D[i]) * t; o.h = e.Y[i] + (e.Y[i + 1] - e.Y[i]) * t; } }
    o.dist = Math.sqrt(best); o.e = e; return o;
  }
  /** place at distance d along an edge */
  /** is this place on the widened deck at one of the ends of e */
  disc(e, x, s, m = 0) { for (const n of [e.a, e.b]) { const R = this.knee.get(n); if (R && Math.hypot(this.NX[n] - x, this.NS[n] - s) < R + m) return true; } return false; }
  /** ramps of the Ring: level with the motorway wherever the two lie side by side, and the whole climb before that */
  _merge() {
    const P = {}; for (const e of this.edges) { if (!e.link || e.ring) continue; for (const end of [0, 1]) {
      const rg = this.adj[end ? e.b : e.a].map((k) => this.edges[k]).filter((r) => r.ring); if (!rg.length) continue; const I = (i) => (end ? e.n - 1 - i : i), old = Float32Array.from(e.Y); let m = 0;
      for (let i = 0; i < e.n - 3; i++) { const j = I(i); let h = null, w = 1e9; for (const r of rg) { this.proj(r, e.X[j], e.S[j], P); if (P.dist < w) { w = P.dist; h = P.dist < r.w / 2 + e.w / 2 + 1.2 ? P.h : null; } } if (h === null) break; e.Y[j] = h; m = i; }
      let k = m + 1; { const j = I(m), t = I(k); e.Y[t] += (e.Y[j] - e.Y[t]) * 0.75; } const y0 = old[I(e.n - 1)], y1 = e.Y[I(k)], o1 = old[I(k)], z = Math.abs(o1 - y0) > 1 ? (y1 - y0) / (o1 - y0) : 0; for (let i = k + 1; i < e.n - 1; i++) { const j = I(i); if (z) e.Y[j] = y0 + (old[j] - y0) * z; else { const u = Math.abs(e.D[j] - e.D[I(e.n - 1)]) / Math.abs(e.D[I(k)] - e.D[I(e.n - 1)]); e.Y[j] = y0 + (y1 - y0) * u; } }
    } }
  }
  at(e, d, o = {}) { d = clamp(d, 0, e.len); let i = 0, j = e.n - 1; while (j - i > 1) { const m = i + j >> 1; if (e.D[m] <= d) i = m; else j = m; } const L = e.D[i + 1] - e.D[i] || 1e-6, t = (d - e.D[i]) / L; o.x = e.X[i] + (e.X[i + 1] - e.X[i]) * t; o.s = e.S[i] + (e.S[i + 1] - e.S[i]) * t; o.h = e.Y[i] + (e.Y[i + 1] - e.Y[i]) * t; o.tx = (e.X[i + 1] - e.X[i]) / L; o.ts = (e.S[i + 1] - e.S[i]) / L; o.i = i; return o; }
  /** is there a roundabout at this node */
  isRound(n) { for (const k of this.adj[n]) if (this.edges[k].rb) return true; return false; }
  /** the run of a tram line: points every few metres along the middle of its track, stops and traffic lights with their distance */
  track(i) {
    this._tr = this._tr || []; if (this._tr[i]) return this._tr[i]; const L = this.trams[i], P = L.path.map((k) => ({ e: this.edges[k >> 1], dir: k & 1 ? 1 : -1 })), n = P.length, X = [], S = [], Y = [], E = [], D = [0], stops = [], lights = [], A = {};
    const lat = (e) => (e.one ? (e.lanes > 1 ? -e.w / 4 : 0) : Math.max(1.5, e.lanes > 1 && e.w > 10 ? e.w / 8 : e.w / 4)), pt = ({ e, dir }, p) => { const o = this.at(e, dir > 0 ? p : e.len - p, A), l = lat(e); return [o.x + o.ts * dir * l, o.s - o.tx * dir * l, o.tx * dir, o.ts * dir, o.h]; };
    const add = (x, s, y, e) => { const j = X.length; if (j) { const d = Math.hypot(x - X[j - 1], s - S[j - 1]); if (d < 0.4) return; D.push(D[j - 1] + d); } X.push(x); S.push(s); Y.push(y); E.push(e); };
    const cut = (a, b) => { const nd = a.dir > 0 ? a.e.b : a.e.a; return Math.max(6, this.deg(nd) > 2 ? Math.max(this.trim(a.e, nd), this.trim(b.e, nd), 9) : 6); }; let raw = 0, q = 0;
    for (let k = 0; k < n; k++) { const c = P[k], v = P[(k + n - 1) % n], w = P[(k + 1) % n], r0 = Math.min(c.e.len * 0.45, cut(v, c)), r1 = Math.min(c.e.len * 0.45, cut(c, w)), m = Math.max(1, Math.ceil((c.e.len - r0 - r1) / 8)), at0 = X.length ? D[X.length - 1] : 0;
      while (q < L.stops.length && L.stops[q][0] < raw + c.e.len) { stops.push({ d: at0 + Math.max(16, L.stops[q][0] - raw - r0), name: L.stops[q][1], e: c.e, dir: c.dir, p: L.stops[q][0] - raw }); q++; } raw += c.e.len;
      for (let j = 0; j <= m; j++) { const o = pt(c, r0 + (c.e.len - r0 - r1) * j / m); add(o[0], o[1], o[4], c.e.id); }
      const nd = c.dir > 0 ? c.e.b : c.e.a; if (this.sig.has(nd)) lights.push([D[X.length - 1], nd, c.e]);
      const p = pt(c, c.e.len - r1), z = pt(w, Math.min(w.e.len * 0.45, cut(c, w))), gap = Math.hypot(z[0] - p[0], z[1] - p[1]), kk = gap * 0.42;
      const mm = Math.max(2, Math.ceil(gap / 2.4)); for (let j = 1; j < mm; j++) { const t = j / mm, i2 = 1 - t; const w0 = i2 * i2 * i2, w1 = 3 * i2 * i2 * t, w2 = 3 * i2 * t * t, w3 = t * t * t; add(w0 * p[0] + w1 * (p[0] + p[2] * kk) + w2 * (z[0] - z[2] * kk) + w3 * z[0], w0 * p[1] + w1 * (p[1] + p[3] * kk) + w2 * (z[1] - z[3] * kk) + w3 * z[1], p[4] + (z[4] - p[4]) * t, t < 0.5 ? c.e.id : w.e.id); } }
    D.push(D[X.length - 1] + Math.hypot(X[0] - X[X.length - 1], S[0] - S[X.length - 1])); return (this._tr[i] = { no: L.no, name: L.name, X, S, Y, E, D, n: X.length, len: D[X.length], stops, lights });
  }
  deg(n) { return this.adj[n].length; }
  /** is this place in the carriageway of a street at ground level */
  blocks(x, s) { const l = this.near(x, s, this._bl || (this._bl = [])), P = this._bp || (this._bp = {}); for (const k of l) { const e = this.edges[k]; this.proj(e, x, s, P); if (P.dist < e.w / 2 - 0.4 && P.h < 2) return true; } return false; }
  /** how much of the end of an edge belongs to the junction there */
  trim(e, node) { const l = this.adj[node]; if (l.length < 3) return 0; let w = 0; for (const k of l) if (k !== e.id) w = Math.max(w, this.edges[k].w); return Math.min(e.len * 0.42, w / 2 + 2.5); }
}

export function decode(raw, n) {
  const hi = new Uint16Array(raw.slice(n, n * 3).buffer), a = new Int32Array(n);
  for (let i = 0; i < n; i++) { const u = raw[i] | hi[i] << 8; a[i] = u >>> 1 ^ -(u & 1); } return a;
}
// ear clipping for a small ring (roof outlines)
function ears(X, Y) {
  const n = X.length, V = [...Array(n).keys()], out = []; let guard = n * n;
  const area = (a, b, c) => (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]);
  while (V.length > 3 && guard-- > 0) { let cut = false;
    for (let i = 0; i < V.length; i++) { const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (area(a, b, c) <= 1e-9) continue;
      let ok = true; for (const p of V) if (p !== a && p !== b && p !== c && area(a, b, p) >= 0 && area(b, c, p) >= 0 && area(c, a, p) >= 0) { ok = false; break; }
      if (ok) { out.push(a, b, c); V.splice(i, 1); cut = true; break; } }
    if (!cut) { out.push(V[0], V[1], V[2]); V.splice(1, 1); } }
  if (V.length === 3) out.push(...V); return out;
}
class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.k = []; this.i = []; this.r = []; this.q = []; }
  get count() { return this.p.length / 3; }
  v(x, y, s, nx, ny, ns, u, w, c, k) { this.p.push(x, y, -s); this.n.push(nx * 127 | 0, ny * 127 | 0, -ns * 127 | 0); this.u.push(u, w); if (c) this.c.push(c[0], c[1], c[2]); if (k) this.k.push(k[0], k[1], k[2]); return this.p.length / 3 - 1; }
  /** four corners in order round the face */
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  out() { const n = this.count; return n ? { p: new Float32Array(this.p), n: new Int8Array(this.n), u: new Float32Array(this.u), c: this.c.length ? new Uint8Array(this.c) : null, k: this.k.length ? new Int8Array(this.k) : null, r: this.r.length ? new Uint8Array(this.r) : null, q: this.q.length ? new Uint8Array(this.q) : null, i: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) } : null; }
}
// ground colours: 0 bare/urban, 1 grass, 2 wood, 3 field, 4 meadow, 5 yard, 6 paved, 7 sand, 8 rail, 9 gardens
const GC = [[98, 122, 66], [96, 132, 62], [62, 84, 44], [150, 138, 84], [112, 142, 66], [128, 124, 116], [142, 138, 130], [186, 168, 124], [112, 104, 96], [104, 132, 70], [104, 105, 108]];
const FIELD = [[164, 146, 88], [120, 140, 66], [136, 112, 78], [186, 170, 82], [100, 128, 62]];
// roof colours per style
const ROOFC = [[74, 112, 96], [66, 66, 72], [62, 65, 72], [138, 72, 52], [92, 96, 102], [98, 98, 98], [150, 74, 52], [128, 132, 136], [78, 116, 100], [118, 84, 58], [74, 76, 82], [104, 104, 106], [132, 76, 58]];

/** pictures on the sign sheet (drawn in citylife.js) */
/** the haulier's yard in the port, on a plot that is empty in the real map: road point, heading of the road, yard to the right of it */
export const DEPOT = { x: -1028, s: -4431, psi: 0.358, v0: 6, v1: 54, u: 31 };
/** yard metres (u along the road, v away from it) to map metres, and back */
export const yardAt = (u, v, D = DEPOT) => [D.x + Math.sin(D.psi) * u + Math.cos(D.psi) * v, D.s + Math.cos(D.psi) * u - Math.sin(D.psi) * v];
export const inYard = (x, s, m = 0, D = DEPOT) => { const dx = x - D.x, ds = s - D.s, u = dx * Math.sin(D.psi) + ds * Math.cos(D.psi), v = dx * Math.cos(D.psi) - ds * Math.sin(D.psi); return Math.abs(u) < D.u + m && v > 2 - m && v < D.v1 + m; };
/** which tree grows here (kinds: see citytrees.js): limes and maples along streets, oak and birch or spruce and pine in the woods */
const SIZE = [1.25, 1.2, 1.3, 1.1, 1.35, 1.15, 1.4];
const kindAt = (x, s, wood) => { const z = hash(x * 3 + 1, s * 5), g = hash(Math.floor(x / 140), Math.floor(s / 140)); if (wood) return g < 0.45 ? (z < 0.5 ? 2 : z < 0.75 ? 5 : z < 0.9 ? 1 : 4) : g < 0.75 ? (z < 0.6 ? 4 : z < 0.85 ? 6 : 5) : (z < 0.5 ? 6 : z < 0.75 ? 5 : 2); return z < 0.12 ? 2 : z < 0.2 ? 5 : z < 0.27 ? 3 : g < 0.45 ? 0 : g < 0.8 ? 1 : 3; };
export const SIGN = { bus: 0, table: 1, park: 2, zebra: 3, cross: 4, stop: 5, yield: 6, prio: 7, noentry: 8, oneway: 9, zone: 10, left: 11, right: 12, fuel: 13, round: 14, exit: 15, ad: 16, lim: { 20: 24, 30: 25, 40: 26, 50: 27, 60: 28, 70: 29, 80: 30, 100: 31, 120: 32, 130: 33, 10: 34 }, back: { 5: 62, 6: 61, 7: 60, 4: 59, 9: 58, 14: 57, 1: 58, 0: 57, 2: 58 } };
/** everything in one 500 m tile. a: the decoded numbers, x0/s0: its corner, low: fewer extras */
export function buildTile(net, a, x0, s0, T, low) {
  let q = 0, hills = false; if (net.hg) for (let i = -1; i <= T / 50 + 1 && !hills; i++) for (let j = -1; j <= T / 50 + 1; j++) if (net.H(x0 + i * 50, s0 + j * 50) > 0.05) { hills = true; break; }
  const R = {}, cx = (v) => x0 + v / 10, cs = (v) => s0 + v / 10;
  const verts = () => { const n = a[q++], m = a[q++], X = new Float32Array(n), S = new Float32Array(n), I = new Uint32Array(m * 3); let x = 0, s = 0, k = 0; for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; X[i] = cx(x); S[i] = cs(s); } for (let i = 0; i < m * 3; i++) { k += a[q++]; I[i] = k; } return { X, S, I }; };
  const flat = (B, m, y, uv, col) => { const b = B.count; for (let i = 0; i < m.X.length; i++) B.v(m.X[i], y, m.S[i], 0, 1, 0, m.X[i] * uv, m.S[i] * uv, col && (typeof col === 'function' ? col(m.X[i], m.S[i]) : col)); for (let i = 0; i < m.I.length; i += 3) { const A = m.I[i], C = m.I[i + 1], D = m.I[i + 2], up = (m.X[C] - m.X[A]) * (m.S[D] - m.S[A]) - (m.X[D] - m.X[A]) * (m.S[C] - m.S[A]); if (up > 0) B.i.push(b + A, b + C, b + D); else B.i.push(b + A, b + D, b + C); } };
  const segs = [], seg = (ax, as, bx, bs, k) => segs.push(ax, as, bx, bs, k);   // things to hit: 0 building, 1 quay or railing
  /* street, pavement with its kerb, water, land */
  const road = new Buf(), pave = new Buf(), water = new Buf(), ground = new Buf();
  const kerb = new Buf(), kn = [], kp = {}, kerbAt = (x, s) => { net.near(x, s, kn); for (const g of kn) { const e = net.edges[g]; if (net.proj(e, x, s, kp).dist < e.w / 2 + 2.5 && kp.h < 2) return true; } return false; };
  flat(road, verts(), 0, 1 / 7); const pv = verts(); flat(pave, pv, 0.13, 1 / 2.4, [158, 150, 138]);
  { const n = a[q++]; let k = 0; for (let r = 0; r < n; r++) { const m = a[q++]; for (let i = 0; i < m; i++) { const A = k + i, B = k + (i + 1) % m, ax = pv.X[A], as = pv.S[A], bx = pv.X[B], bs = pv.S[B], l = Math.hypot(bx - ax, bs - as);
    const edge = (v, o) => Math.abs(v - o) < 0.06 || Math.abs(v - o - T) < 0.06; if (l < 0.05 || (Math.abs(ax - bx) < 0.02 && edge(ax, x0)) || (Math.abs(as - bs) < 0.02 && edge(as, s0))) continue;
    const nx = (bs - as) / l, ns = -(bx - ax) / l, c = [140, 134, 124], b = kerb.count; kerb.v(ax, -0.03, as, nx, 0, ns, 0, 0, c); kerb.v(bx, -0.03, bs, nx, 0, ns, l / 2.4, 0, c); kerb.v(bx, 0.13, bs, nx, 0, ns, l / 2.4, 0.07, c); kerb.v(ax, 0.13, as, nx, 0, ns, 0, 0.07, c); kerb.quad(b, b + 1, b + 2, b + 3); }
    if (m > 3) { const C = [196, 194, 188], O = [], ok = [], N = []; for (let i = 0; i < m; i++) { const A = k + i, B = k + (i + 1) % m, dx = pv.X[B] - pv.X[A], ds = pv.S[B] - pv.S[A], l = Math.hypot(dx, ds) || 1; N.push([ds / l, -dx / l, l]); ok.push(!(l < 0.02 || (Math.abs(dx) < 0.02 && (Math.abs(pv.X[A] - x0) < 0.06 || Math.abs(pv.X[A] - x0 - T) < 0.06)) || (Math.abs(ds) < 0.02 && (Math.abs(pv.S[A] - s0) < 0.06 || Math.abs(pv.S[A] - s0 - T) < 0.06))) && kerbAt((pv.X[A] + pv.X[B]) / 2 + ds / l * 0.35, (pv.S[A] + pv.S[B]) / 2 - dx / l * 0.35)); }
      for (let i = 0; i < m; i++) { const p = N[(i + m - 1) % m], n = N[i]; let u = p[0] + n[0], v = p[1] + n[1]; const h = Math.hypot(u, v) || 1; u /= h; v /= h; const w = 0.17 / Math.max(0.5, u * n[0] + v * n[1]); O.push([pv.X[k + i] - u * w, pv.S[k + i] - v * w]); }
      let run = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m, l = N[i][2]; if (ok[i]) { const b = kerb.count, A = k + i, B = k + j; kerb.v(pv.X[A], 0.136, pv.S[A], 0, 1, 0, run, 0, C); kerb.v(pv.X[B], 0.136, pv.S[B], 0, 1, 0, run + l, 0, C); kerb.v(O[j][0], 0.136, O[j][1], 0, 1, 0, run + l, 1, C); kerb.v(O[i][0], 0.136, O[i][1], 0, 1, 0, run, 1, C); kerb.quad(b, b + 1, b + 2, b + 3); } run += l; } }
    k += m; } }
  flat(water, verts(), -2.2, 1 / 16);
  const trees = []; const woods = []; const nc = a[q++];
  for (let k = 0; k < nc; k++) { const c = a[q++], m = verts(); if (c === 11 || c === 6) { flat(pave, m, 0.09, 1 / 1.9, (x, s) => { const t = hash(Math.floor(x / 37), Math.floor(s / 37)) * 14; return [140 + t, 132 + t, 120 + t]; }); continue; } if (c === 10) { flat(road, m, 0.005, 1 / 7); continue; } flat(ground, m, 0, 1 / 4, c === 3 ? (x, s) => { const f = FIELD[hash(Math.floor((x * 0.8 + s * 0.6) / 90), Math.floor((s * 0.8 - x * 0.6) / 170)) * 5 | 0]; return f; } : GC[c]);
    if (c === 2) for (let i = 0; i < m.I.length; i += 3) { const A = m.I[i], B = m.I[i + 1], C = m.I[i + 2], ar = Math.abs((m.X[B] - m.X[A]) * (m.S[C] - m.S[A]) - (m.X[C] - m.X[A]) * (m.S[B] - m.S[A])) / 2, n = ar / (low ? 130 : 75) + hash(A, i) | 0; for (let t = 0; t < n; t++) { let u = hash(i * 7 + t, A), v = hash(B + t, i * 3 + 1); if (u + v > 1) { u = 1 - u; v = 1 - v; } woods.push(m.X[A] + (m.X[B] - m.X[A]) * u + (m.X[C] - m.X[A]) * v, m.S[A] + (m.S[B] - m.S[A]) * u + (m.S[C] - m.S[A]) * v); } } }
  /* quay walls and railings */
  const stone = new Buf(), rail = new Buf(), conc = new Buf(); const nl = a[q++];
  for (let k = 0; k < nl; k++) { const kind = a[q++], n = a[q++]; let x = 0, s = 0, px, ps, run = 0; for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; const X = cx(x), S = cs(s);
    if (i && net.blocks((X + px) / 2, (S + ps) / 2)) { px = X; ps = S; continue; }
    if (i) { const l = Math.hypot(X - px, S - ps) || 1, nx = (S - ps) / l, ns = -(X - px) / l, yb = kind ? -1.1 : -2.9, c = kind ? [150, 148, 142] : [146, 118, 100];
      let b = stone.count; stone.v(px, yb, ps, nx, 0, ns, run / 3, yb / 3, c); stone.v(X, yb, S, nx, 0, ns, (run + l) / 3, yb / 3, c); stone.v(X, 0.13, S, nx, 0, ns, (run + l) / 3, 0.04, c); stone.v(px, 0.13, ps, nx, 0, ns, run / 3, 0.04, c); stone.quad(b, b + 1, b + 2, b + 3);
      b = rail.count; rail.v(px, 0.1, ps, nx, 0, ns, run / 2, 0); rail.v(X, 0.1, S, nx, 0, ns, (run + l) / 2, 0); rail.v(X, 1.15, S, nx, 0, ns, (run + l) / 2, 1); rail.v(px, 1.15, ps, nx, 0, ns, run / 2, 1); rail.quad(b, b + 1, b + 2, b + 3); seg(px, ps, X, S, 1); run += l; }
    px = X; ps = S; } }
  /* buildings */
  const stuff = new Buf(), sign = new Buf(), fence = new Buf(), hedge = new Buf(), path = new Buf(), parked = [], pumps = [], farm = [], gates = [], walks = [], spots = [];
  const wall = new Buf(), trimC = new Map(), shopB = new Buf(), flatR = new Buf(), fronts = [], fineC = new Map(), fine = (x, s) => { const k = (Math.floor(x / 125) & 3) * 4 + (Math.floor(s / 125) & 3); let B = fineC.get(k); if (!B) fineC.set(k, (B = new Buf())); return B; }, trimAt = (x, s) => { const k = (Math.floor(x / 125) & 3) * 4 + (Math.floor(s / 125) & 3); let B = trimC.get(k); if (!B) trimC.set(k, (B = new Buf())); return B; }, roof = new Buf(), nb = a[q++], near = [], pr = {}, through = new Set(), ARCH = 4.8;
  const inStreet = (x, s) => { net.near(x, s, near); let r = false; for (const g of near) { const e = net.edges[g]; net.proj(e, x, s, pr); if (pr.dist < e.w / 2 + 0.7 && pr.h < 2) { through.add(g); r = true; } } return r; };
  const inside = (X, S, x, s) => { let r = false; for (let i = 0, j = X.length - 1; i < X.length; j = i++) if ((S[i] > s) !== (S[j] > s) && x < (X[j] - X[i]) * (s - S[i]) / (S[j] - S[i]) + X[i]) r = !r; return r; };
  /** does a wall look at a street? */
  const byStreet = (x, s, nx, ns) => { net.near(x + nx * 5, s + ns * 5, near); for (const g of near) { const e = net.edges[g]; if (e.cls < 2 || e.link) continue; const d0 = net.proj(e, x, s, pr).dist, h = pr.h, d1 = net.proj(e, x + nx * 3, s + ns * 3, pr).dist; if (h < 2 && d0 < e.w / 2 + 17 && d1 < d0 - 0.8) return true; } return false; };
  /** the way through a building: walls left and right and a ceiling */
  const passage = (e, X, S) => { const m = Math.max(1, Math.ceil(e.len / 1.5)), w = e.w / 2 + 0.7, c = [168, 160, 150], dark = [96, 92, 88]; let p = null;
    for (let t = 0; t <= m; t++) { const o = net.at(e, e.len * t / m), z = o.h < 2 && inside(X, S, o.x, o.s) ? { x: o.x, s: o.s, tx: o.tx, ts: o.ts } : null;
      if (p && z) { let b; const at = (v, g) => [v.x + v.ts * w * g, v.s - v.tx * w * g];
        for (const g of [-1, 1]) { const A = at(p, g), B = at(z, g); if (net.blocks((A[0] + B[0]) / 2, (A[1] + B[1]) / 2) || !inside(X, S, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) continue; const nx = -p.ts * g, ns = p.tx * g; b = stone.count; stone.v(A[0], 0, A[1], nx, 0, ns, t / 2, 0, c); stone.v(B[0], 0, B[1], nx, 0, ns, (t + 1) / 2, 0, c); stone.v(B[0], ARCH, B[1], nx, 0, ns, (t + 1) / 2, 1.6, c); stone.v(A[0], ARCH, A[1], nx, 0, ns, t / 2, 1.6, c); if (g > 0) stone.i.push(b, b + 2, b + 1, b, b + 3, b + 2); else stone.quad(b, b + 1, b + 2, b + 3); seg(A[0], A[1], B[0], B[1], 0); }
        const A = at(p, -1), B = at(p, 1), C = at(z, 1), D = at(z, -1); b = stone.count; for (const v of [A, B, C, D]) stone.v(v[0], ARCH, v[1], 0, -1, 0, v[0] / 3, v[1] / 3, dark); stone.quad(b, b + 1, b + 2, b + 3); stone.i.push(b, b + 2, b + 1, b, b + 3, b + 2); }
      p = z; } };
  for (let k = 0; k < nb; k++) {
    const n = a[q++], h = a[q++] / 10, fl = a[q++]; let st = fl & 15, rf = fl >> 4 & 7; const shop = fl >> 7 & 1, arch = fl >> 8 & 1, cat = fl >> 9 & 15, r0 = roof.count, X = [], S = []; let x = 0, s = 0, mx = 0, ms = 0;
    for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; X.push(cx(x)); S.push(cs(s)); mx += X[i] / n; ms += S[i] / n; }
    // the inner districts are mostly houses from around 1900: a share of the plain blocks there becomes one
    if ((st === 3 || st === 5) && h > 11 && n < 40) { const g = Math.hypot(mx - 200, ms), z = hash(ms * 3, mx * 5); if (z < (g < 3200 ? 0.6 : g < 6500 ? 0.35 : 0.12)) { st = 2; if (rf === 0) rf = 3; } }
    const id = hash(mx * 10, ms * 10), rc = ROOFC[st], rk = 0.8 + 0.4 * hash(ms * 7, mx * 3), rcol = rc.map((v) => clamp(v * rk, 0, 255)), top = rf === 3 ? Math.max(3, h - 2.6) : h; let L = 0, tx = 1, ts = 0, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    if (rf === 1 || rf === 2) {   // gable or hip over the longest wall's direction, if the outline is near enough a rectangle
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(X[j] - X[i], S[j] - S[i]); if (l > L) { L = l; tx = (X[j] - X[i]) / l; ts = (S[j] - S[i]) / l; } }
      let ar = 0; for (let i = 0; i < n; i++) { const u = X[i] * tx + S[i] * ts, v = X[i] * -ts + S[i] * tx, j = (i + 1) % n; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); ar += (X[i] * S[j] - X[j] * S[i]) / 2; }
      if (ar / ((u1 - u0) * (v1 - v0)) < 0.68 || v1 - v0 > 24) rf = 0; else if (v1 - v0 > u1 - u0) { [tx, ts] = [-ts, tx]; [u0, u1, v0, v1] = [v0, v1, -u1, -u0]; } }
    let b = hills ? 1e9 : 0; if (hills) for (let i = 0; i < n; i++) b = Math.min(b, net.H(X[i], S[i])); const eaves = rf === 1 || rf === 2; through.clear();
    const trim = trimAt(X[0], S[0]), fr = facade({ wall, fine, trim, shop: shopB, fronts, seg: (ax, as, bx, bs) => seg(ax, as, bx, bs, 0) }, X, S, { st, h, top, cat: shop ? cat : 0, id, base: b, low, arch, eaves, open: inStreet, street: byStreet }), w0 = wall.count, tint = fr.tint;
    /** a triangle or dormer of the same wall, with its own window */
    const extra = (pts, nx, ns, bw, fm, rect, tone = tint) => { const c = wall.count, K = [fr.sp.mat, fr.seed, rect ? 0 : -1]; for (const [x, y, s, u, v] of pts) { wall.v(x, y, s, nx, 0, ns, u, v, tone, K); wall.r.push(...(rect || [0, 0, 0, 0])); wall.q.push(Math.round(bw * 16), Math.round(fm * 16), 0, 17); } return c; };
    if (arch) for (const g of through) passage(net.edges[g], X, S);
    // roof
    const face = (pts, col) => { const [A, B, C] = pts, ux = B[0] - A[0], uy = B[1] - A[1], uz = A[2] - B[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = A[2] - C[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const m = Math.hypot(nx, ny, nz) || 1, f = ny < 0 ? -1 : 1; nx *= f / m; ny *= f / m; nz *= f / m; const b = roof.count, L = Math.hypot(ux, uz) || 1;
      for (const p of pts) { const al = ((p[0] - A[0]) * ux + (A[2] - p[2]) * uz) / L, up = Math.hypot(p[0] - A[0] - ux / L * al, p[1] - A[1], A[2] - p[2] - uz / L * al); roof.v(p[0], p[1], p[2], nx, ny, -nz, al / 2, up / 2, col); } for (let i = 1; i < pts.length - 1; i++) f > 0 ? roof.i.push(b, b + i, b + i + 1) : roof.i.push(b, b + i + 1, b + i); };
    // the pointed roof of a corner tower
    for (const t of fr.turrets) for (let k = 0; k < 8; k++) { const p = (q, R, y) => { const a = Math.atan2(t.os, t.ox) + (q - 0.5) * Math.PI / 4; return [t.x + Math.cos(a) * R, y, t.s + Math.sin(a) * R]; }; face([p(k, t.r + 0.3, t.y1 + 0.05), p(k + 1, t.r + 0.3, t.y1 + 0.05), p(k + 1, t.r * 0.62, t.y1 + 1.9), p(k, t.r * 0.62, t.y1 + 1.9)], rcol); face([p(k, t.r * 0.62, t.y1 + 1.9), p(k + 1, t.r * 0.62, t.y1 + 1.9), [t.x, t.y1 + 5, t.s]], rcol); }
    if (eaves) { {
        const W = v1 - v0, rise = clamp(W * (st === 9 ? 0.55 : st === 7 ? 0.14 : id < 0.5 ? 0.42 : 0.34), 0.8, 7.5), o = 0.45, vm = (v0 + v1) / 2, dh = rise * o / (W / 2), P = (u, y, v) => [u * tx - v * ts, y, u * ts + v * tx], hip = rf === 2 ? Math.min(W / 2, (u1 - u0) / 2 - 0.2) : 0;
        const a1 = P(u0 - o, h - dh, v0 - o), b1 = P(u1 + o, h - dh, v0 - o), c1 = P(u1 + o, h - dh, v1 + o), d1 = P(u0 - o, h - dh, v1 + o), r0 = P(u0 - (hip ? -hip : o), h + rise, vm), r1 = P(u1 + (hip ? -hip : o), h + rise, vm);
        face([a1, b1, r1, r0], rcol); face([c1, d1, r0, r1], rcol);
        if (!low && st !== 7 && st !== 12 && u1 - u0 > 7 && id > 0.25) { const cu = u0 + (u1 - u0) * (0.25 + 0.5 * id), cv = vm + (id > 0.6 ? 0.9 : -0.9), q = P(cu, 0, cv); box(roof, q[0], q[2], 0.35, 0.5, h + rise * 0.55, h + rise + 0.9, [118, 74, 60], tx, ts); }
        if (!low && rise > 2.2 && u1 - u0 > 9 && id < 0.7 && st !== 9 && st !== 12) for (const sg of [-1, 1]) { const n2 = Math.max(1, Math.floor((u1 - u0) / 7)); for (let k2 = 0; k2 < n2; k2++) { const cu = u0 + (u1 - u0) * (k2 + 0.5) / n2, v = vm + sg * (W / 2 - 1.1), y0 = h + rise * 1.1 / (W / 2) - 0.1, w2 = 0.85, y1 = y0 + 1.35; if (y1 > h + rise - 0.2) continue; const nx = -ts * sg, ns = tx * sg, A = P(cu + w2 * sg, 0, v), B2 = P(cu - w2 * sg, 0, v), rect = opening(1.2, 1.0, 0.18, 1.7, 1.35), c = extra([[A[0], y0, A[2], 0, 1], [B2[0], y0, B2[2], 1, 1], [B2[0], y1, B2[2], 1, 2], [A[0], y1, A[2], 0, 2]], nx, ns, 1.7, 1.35, rect); wall.quad(c, c + 1, c + 2, c + 3); fronts.push(A[0], A[2], (B2[0] - A[0]) / 1.7, (B2[2] - A[2]) / 1.7, b + y0 - 1.35, 1.7, 1.35, 1, 1, 2, ...rect, 0, 17, 14869218, (tint[0] | 0) * 65536 + (tint[1] | 0) * 256 + (tint[2] | 0), fr.seed + k2, fr.sp.mat * 4);
          const depth = Math.min(W / 2 - 1.1, 1.35 / (rise / (W / 2)) + 0.2), T0 = P(cu - w2 - 0.12, y1, v + sg * 0.2), T1 = P(cu + w2 + 0.12, y1, v + sg * 0.2), T2 = P(cu + w2 + 0.12, y1 + 0.12, v - sg * depth), T3 = P(cu - w2 - 0.12, y1 + 0.12, v - sg * depth); face([T0, T1, T2, T3], rcol); for (const e of [-w2, w2]) { const c0 = P(cu + e, y0, v), c1 = P(cu + e, y1, v), c2 = P(cu + e, y1 + 0.1, v - sg * depth); face([c0, c1, c2], rcol); } } }
        if (hip) { face([b1, c1, r1], rcol); face([d1, a1, r0], rcol); }
        else for (const [ue, sg] of [[u0, -1], [u1, 1]]) { const G = [P(ue, h, sg > 0 ? v0 : v1), P(ue, h, sg > 0 ? v1 : v0), P(ue, h + rise, vm)], win = rise > 2.5 && W > 6 && st !== 12, rect = win ? opening(1.05, Math.min(1.25, rise * 0.36), 0.35, W, rise) : null, c = extra([[G[0][0], h, G[0][2], 0, 1], [G[1][0], h, G[1][2], 1, 1], [G[2][0], h + rise, G[2][2], 0.5, 2]], tx * sg, ts * sg, Math.min(15.9, W), rise, W < 15.9 ? rect : null); wall.i.push(c, c + 1, c + 2); if (win && W < 15.9) fronts.push(G[0][0], G[0][2], (G[1][0] - G[0][0]) / W, (G[1][2] - G[0][2]) / W, b + h - rise, W, rise, 1, 1, 2, ...rect, 0, 17, 14869218, (tint[0] | 0) * 65536 + (tint[1] | 0) * 256 + (tint[2] | 0), fr.seed, fr.sp.mat * 4); }
        // gutters under the eaves, boards along the gables
        { const g = [52, 56, 58], bar = fr.bar, T = fr.T, len = u1 - u0 + 2 * o; for (const sg of [-1, 1]) { const q = P(sg < 0 ? u0 - o : u1 + o, 0, sg < 0 ? v0 - o : v1 + o); Object.assign(T, { x: q[0], s: q[2], tx: -tx * sg, ts: -ts * sg, nx: -ts * sg, ns: tx * sg }); bar(0, len, b + h - dh - 0.12, b + h - dh + 0.02, 0, 0.13, g); if (!low) bar(0, len, b + h - dh - 0.06, b + h - dh - 0.02, -o, 0, fr.pale, false); }
          if (!hip && !low) for (const [ue, sg] of [[u0 - o, -1], [u1 + o, 1]]) for (const vs of [-1, 1]) { const A = P(ue, h - dh, vm + vs * (W / 2 + o)), B = P(ue, h + rise, vm), c = trim.count, nx = tx * sg, ns = ts * sg; for (const [p, d] of [[A, -0.24], [B, -0.24], [B, 0.02], [A, 0.02]]) trim.v(p[0] + nx * 0.02, b + p[1] + d, p[2] + ns * 0.02, nx, 0, ns, 0, 0, fr.pale); trim.quad(c, c + 1, c + 2, c + 3); trim.i.push(c, c + 2, c + 1, c, c + 3, c + 2); } } }
    }
    if (rf === 0 || rf === 3) {
      let RX = X, RS = S, y = h, ok = rf === 3;
      if (rf === 3) {   // steep mansard: the outline moved in, tiles on the slope, flat on top
        const inX = [], inS = []; for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, j = (i + 1) % n; let ax = X[i] - X[p], as = S[i] - S[p], bx = X[j] - X[i], bs = S[j] - S[i]; const la = Math.hypot(ax, as) || 1, lb = Math.hypot(bx, bs) || 1; ax /= la; as /= la; bx /= lb; bs /= lb; let nx = -as - bs, ns = ax + bx; const m = Math.hypot(nx, ns); if (m < 0.2) { ok = false; break; } nx /= m; ns /= m; const c = Math.max(0.45, nx * -as + ns * ax), d = 1.5 / c; inX.push(X[i] + nx * d); inS.push(S[i] + ns * d); }
        if (ok) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((inX[j] - inX[i]) * (X[j] - X[i]) + (inS[j] - inS[i]) * (S[j] - S[i]) <= 0) { ok = false; break; } }
        if (ok) { for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([[X[i], top, S[i]], [X[j], top, S[j]], [inX[j], h, inS[j]], [inX[i], h, inS[i]]], rcol); } RX = inX; RS = inS; } else y = top; }
      const c = flatR.count, g = st === 0 || st === 1 ? [96 * rk, 92 * rk, 88 * rk] : id < 0.4 ? [134 * rk, 130 * rk, 122 * rk] : [98 * rk, 99 * rk, 100 * rk]; for (let i = 0; i < n; i++) flatR.v(RX[i], y + b, RS[i], 0, 1, 0, RX[i] / 5, RS[i] / 5, g); for (const t of ears(RX, RS)) flatR.i.push(c + t);
      if (ok && st !== 7) for (let i = 0; i < n; i++) {   // dormers along the slope
        const j = (i + 1) % n, l = Math.hypot(X[j] - X[i], S[j] - S[i]); if (l < 6) continue; const ux = (X[j] - X[i]) / l, us = (S[j] - S[i]) / l, nx = us, ns = -ux; if (low && !byStreet((X[i] + X[j]) / 2, (S[i] + S[j]) / 2, nx, ns)) continue; const m = Math.max(1, Math.floor((l - 3) / 5.4)), at = (u, o) => [X[i] + ux * u + nx * o, S[i] + us * u + ns * o];
        for (let k = 0; k < m; k++) { const u = l * (k + 0.5) / m, w = 0.8, y0 = top + 0.3, y1 = top + 1.75, A = at(u - w, -0.22), B = at(u + w, -0.22), rect = opening(1.05, 1.18, 0.14, 1.6, 1.45), wc = extra([[A[0], y0, A[1], 0, 1], [B[0], y0, B[1], 1, 1], [B[0], y1, B[1], 1, 2], [A[0], y1, A[1], 0, 2]], nx, ns, 1.6, 1.45, rect, fr.pale); wall.quad(wc, wc + 1, wc + 2, wc + 3);
          fronts.push(A[0], A[1], ux, us, b + y0 - 1.45, 1.6, 1.45, 1, 1, 2, ...rect, 0, 17, 14869218, (fr.pale[0] | 0) * 65536 + (fr.pale[1] | 0) * 256 + (fr.pale[2] | 0), fr.seed + k, 4);
          const e0 = at(u - w - 0.16, 0), e1 = at(u + w + 0.16, 0), g = at(u, 0.04), b0 = at(u - w - 0.16, -1.42), b1 = at(u + w + 0.16, -1.42), gb = at(u, -1.5); face([[e0[0], y1 - 0.02, e0[1]], [g[0], y1 + 0.62, g[1]], [gb[0], y1 + 0.62, gb[1]], [b0[0], y1 - 0.02, b0[1]]], rcol); face([[g[0], y1 + 0.62, g[1]], [e1[0], y1 - 0.02, e1[1]], [b1[0], y1 - 0.02, b1[1]], [gb[0], y1 + 0.62, gb[1]]], rcol);
          const t = extra([[A[0], y1 - 0.02, A[1], 0, 0], [B[0], y1 - 0.02, B[1], 1, 0], [at(u, -0.22)[0], y1 + 0.55, at(u, -0.22)[1], 0.5, 1]], nx, ns, 1.6, 1, null, fr.pale); wall.i.push(t, t + 1, t + 2);
          for (const sg of [-1, 1]) { const p0 = at(u + sg * w, -0.22), p1 = at(u + sg * w, -1.3), t2 = extra([[p0[0], y0, p0[1], 0, 0], [p0[0], y1, p0[1], 0, 1], [p1[0], y1, p1[1], 1, 1]], ux * sg, us * sg, 1.6, 1, null, rcol.map((v) => v * 0.6)); if (sg < 0) wall.i.push(t2, t2 + 1, t2 + 2); else wall.i.push(t2, t2 + 2, t2 + 1); } } }
      if (!low && h > 11 && n < 9 && id > 0.3) box(flatR, mx, ms, 1.4 + id * 1.6, 1.8, y + b, y + b + 2.3, id > 0.6 ? [120, 118, 114] : [84, 88, 92], tx, ts, true);
    }
    if (net.hg) dress(X, S, n, shop ? cat : 0, id, b); { if (b > 0.01) { for (let v = w0; v < wall.count; v++) wall.p[v * 3 + 1] += b; for (let v = r0; v < roof.count; v++) roof.p[v * 3 + 1] += b; } }
  }
  /** no tree in a carriageway, and none growing through a raised road */
  const byPump = (x, s, d) => net.gas.some((g) => Math.hypot(g[0] - x, g[1] - s) < d);
  const treeAt = (x, s, k, kind) => { if (byPump(x, s, 19)) return; net.near(x, s, near); for (const g of near) { const e = net.edges[g], d = net.proj(e, x, s, pr).dist - e.w / 2; if (d < (pr.h > 0.6 ? 4.5 * k : e.cls < 2 ? 2.6 * k : 0.8)) return; } trees.push(x, s, k, kind); };
  /** a tree in a street stands in a bed of earth with a stone edge, in line with the street */
  const bed = (x, s) => { net.near(x, s, near); let b = 26, tx = 0, ts = 1, w = 0; for (const g of near) { const e = net.edges[g]; net.proj(e, x, s, pr); const d = pr.dist - e.w / 2; if (d < b && pr.h < 1) { b = d; tx = pr.tx; ts = pr.ts; w = 1; } } if (!w) return; const h = Math.min(0.85, Math.max(0.5, b - 0.25)), l = 1.05, X = [x - tx * l, x + tx * l], S = [s - ts * l, s + ts * l], z = hash(x, s) * 16; strip(ground, X, S, -h, h, 0.17, [84 + z, 66 + z, 48 + z], 1 / 2); for (const q of [-1, 1]) { strip(stone, X, S, q * h - 0.06, q * h + 0.06, 0.2, [158, 154, 146], 1 / 2); strip(stone, [x + tx * q * l - tx * 0.06, x + tx * q * l + tx * 0.06], [s + ts * q * l - ts * 0.06, s + ts * q * l + ts * 0.06], -h - 0.06, h + 0.06, 0.2, [158, 154, 146], 1 / 2); } };
  /* mapped trees, railway lines */
  { const n = a[q++]; let x = 0, s = 0; for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; const z = hash(x, s); if (low && z > 0.6) continue; const k = kindAt(cx(x), cs(s)); const n0 = trees.length; treeAt(cx(x), cs(s), (0.75 + 0.45 * z) * SIZE[k], k); if (trees.length > n0) bed(cx(x), cs(s)); } }
  for (let i = 0; i < woods.length; i += 2) { const k = kindAt(woods[i], woods[i + 1], true); treeAt(woods[i], woods[i + 1], (0.75 + 0.55 * hash(i, woods[i])) * SIZE[k], k); }
  { const n = a[q++]; for (let k = 0; k < n; k++) { const lev = a[q++], m = a[q++], X = [], S = []; let x = 0, s = 0; for (let i = 0; i < m; i++) { x += a[q++]; s += a[q++]; X.push(cx(x)); S.push(cs(s)); }
    const y = lev ? 6.2 : 0.2; strip(ground, X, S, -1.7, 1.7, y, [108, 100, 92], 1 / 9); for (const o of [-0.75, 0.75]) strip(stone, X, S, o - 0.05, o + 0.05, y + 0.12, [170, 166, 160], 1 / 3);
    if (lev) { for (const sg of [-1, 1]) side(conc, X, S, sg * 1.95, y + 0.25, y - 0.9, [176, 172, 164], sg); { const b0 = conc.count; strip(conc, X, S, -1.95, 1.95, y - 0.9, [118, 116, 110], 1 / 4); for (let v = b0; v < conc.count; v++) conc.n[v * 3 + 1] = -127; const L = conc.i, from = L.length - (m - 1) * 6; for (let t = from; t < L.length; t += 3) { const z = L[t + 1]; L[t + 1] = L[t + 2]; L[t + 2] = z; } } let g = 9; for (let i = 1; i < m; i++) { g += Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]); if (g > 16) { g = 0; if (!net.blocks(X[i], S[i])) { tube(conc, X[i], S[i], 0.55, -0.3, y - 0.9, [172, 168, 160], 12, 0.5); } } } } } }
  /** tables outside a cafe; everything else on a front is in hamburg-facade.js */
  function dress(X, S, n, cat, id, base) {
    let tables = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = X[j] - X[i], ds = S[j] - S[i], l = Math.hypot(dx, ds); if (l < 5) continue; const tx = dx / l, ts = ds / l, nx = ts, ns = -tx; const at = (u, o) => [X[i] + tx * u + nx * o, S[i] + ts * u + ns * o];
      const part = (u, o, y0, y1, wd, dp, c) => { const [x, s] = at(u, o), g = base - (hills ? net.H(x, s) : 0); box(stuff, x, s, dp / 2, wd / 2, y0 + g, y1 + g, c, tx, ts, true); };
      if ((cat === 2 || cat === 3 || cat === 11) && l > 6 && tables < 3) { const [mx, ms] = at(l / 2, 1.5); net.near(mx, ms, near); if (!near.some((k) => { const e = net.edges[k]; net.proj(e, mx, ms, pr); return e.urban && pr.dist < e.w / 2 + 11 && pr.dist > e.w / 2 + 1.6; })) continue; const col = [[150, 36, 34], [34, 74, 58], [214, 200, 170]][id * 91 % 3 | 0];
        for (let u = 2; u < l - 1.6 && tables < 4; u += 3.1) { const o = 1.35, [x, s] = at(u, o); if (net.blocks(...at(u, 2.3))) continue; tables++; part(u, o, 0.7, 0.75, 0.75, 0.75, [206, 200, 188]); part(u, o, 0, 0.7, 0.08, 0.08, [70, 72, 74]); for (const sg of [-1, 1]) { part(u + sg * 0.72, o, 0.42, 0.47, 0.42, 0.42, [122, 88, 56]); part(u + sg * 0.92, o, 0.47, 0.9, 0.04, 0.42, [122, 88, 56]); if (hash(x + sg, s) > 0.35) spots.push(x + tx * sg * 0.74, s + ts * sg * 0.74, Math.atan2(-tx * sg, -ts * sg), 1); } if (id > 0.4) { part(u, o, 0.75, 2.25, 0.05, 0.05, [230, 228, 220]); part(u, o, 2.2, 2.34, 2.3, 2.3, col); part(u, o, 2.34, 2.5, 1.2, 1.2, col); } } } }
  }
  /* street furniture, fences, hedges, paths and car parks, all from the map */
  const put = (x, s, a) => { const fx = Math.sin(a), fs = Math.cos(a); return (r, f, y0, y1, w, d, c) => box(stuff, x + fs * r + fx * f, s - fx * r + fs * f, w / 2, d / 2, y0, y1, c, fx, fs, true); };
  const fxs = (a, r) => [Math.cos(a) * r, -Math.sin(a) * r];
  /** an upright round thing: silo, bale, heap; r1: radius at the top */
  function tube(B, x, s, r, y0, y1, c, n, r1 = r) { const b = B.count, sl = (r - r1) / Math.max(0.1, y1 - y0), m = Math.hypot(1, sl); for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, X = Math.cos(a), Z = Math.sin(a); B.v(x + X * r, y0, s + Z * r, X / m, sl / m, Z / m, i / n * 6, y0 / 3, c); B.v(x + X * r1, y1, s + Z * r1, X / m, sl / m, Z / m, i / n * 6, y1 / 3, c); if (i) { const k = b + i * 2; B.i.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } } const t = B.count; B.v(x, y1, s, 0, 1, 0, 0, 0, c); for (let i = 0; i <= n; i++) { const a = i / n * 6.28318; B.v(x + Math.cos(a) * r1, y1, s + Math.sin(a) * r1, 0, 1, 0, 0, 0, c); if (i) B.i.push(t, t + i, t + i + 1); } }
  /** a sign: the picture number k of the sign sheet (8 by 8), looking in direction a, with a grey back */
  const plate = (x, s, a, y, w, h, k, back = true) => { const fx = Math.sin(a), fs = Math.cos(a), rx = -fs, rs = fx, u0 = (k % 8) / 8 + 0.002, u1 = u0 + 0.121, v1 = 1 - (k >> 3) / 8 - 0.002, v0 = v1 - 0.121; const quad = (o, ua, ub, va, vb, sg) => { const b = sign.count, X = x + fx * o, S = s + fs * o; sign.v(X - rx * w / 2, y - h / 2, S - rs * w / 2, fx * sg, 0, fs * sg, ua, va); sign.v(X + rx * w / 2, y - h / 2, S + rs * w / 2, fx * sg, 0, fs * sg, ub, va); sign.v(X + rx * w / 2, y + h / 2, S + rs * w / 2, fx * sg, 0, fs * sg, ub, vb); sign.v(X - rx * w / 2, y + h / 2, S - rs * w / 2, fx * sg, 0, fs * sg, ua, vb); if (sg > 0) sign.quad(b, b + 1, b + 2, b + 3); else sign.i.push(b, b + 2, b + 1, b, b + 3, b + 2); };
    quad(0.03, u0, u1, v0, v1, 1); if (back) { const g = SIGN.back[k] ?? 63, a0 = (g % 8) / 8 + 0.002, b1 = 1 - (g >> 3) / 8 - 0.002; quad(-0.02, a0, a0 + 0.121, b1 - 0.121, b1, -1); } };
  const post = (x, s, h) => box(stuff, x, s, 0.035, 0.035, 0, h, [150, 154, 156], 0, 1);
  const WD = [134, 98, 62], MT = [74, 80, 82], GN = [52, 84, 62], RD = [176, 44, 36], YL = [228, 186, 40], GL = [150, 176, 184];
  /** a stop: the round H sign, the timetable and, with sh, a shelter; people wait there */
  function halt(x, s, an, z, sh) { for (let i = 0; i < 1 + z * 4; i++) spots.push(x + Math.cos(an) * (1.2 + i * 0.95) - Math.sin(an) * (0.3 + 0.5 * hash(i, x)), s - Math.sin(an) * (1.2 + i * 0.95) - Math.cos(an) * (0.3 + 0.5 * hash(i, x)), an + hash(x, i) - 0.5, 0); post(x, s, 2.9); plate(x, s, an + Math.PI / 2, 2.6, 0.62, 0.62, SIGN.bus); plate(x, s, an + Math.PI / 2, 1.5, 0.42, 0.6, SIGN.table);
        if (sh) { const c = put(x + Math.cos(an) * 2.6 - Math.sin(an) * 0.9, s - Math.sin(an) * 2.6 - Math.cos(an) * 0.9, an); c(0, 0, 2.35, 2.47, 3.9, 1.6, [62, 68, 72]); c(-1.85, -0.7, 0, 2.35, 0.08, 0.08, MT); c(1.85, -0.7, 0, 2.35, 0.08, 0.08, MT); c(-1.85, 0.6, 0, 2.35, 0.08, 0.08, MT); c(1.85, 0.6, 0, 2.35, 0.08, 0.08, MT); c(0, -0.72, 0.3, 2.2, 3.6, 0.04, GL); c(0.2, -0.42, 0.42, 0.48, 2.2, 0.36, WD); const X = x + Math.cos(an) * 4.5 - Math.sin(an) * 0.9, S = s - Math.sin(an) * 4.5 - Math.cos(an) * 0.9; put(X, S, an)(0, 0, 0.3, 2.2, 0.12, 1.25, [48, 52, 56]); plate(X + Math.cos(an) * 0.08, S - Math.sin(an) * 0.08, an + Math.PI / 2, 1.25, 1.1, 1.7, SIGN.ad + (z * 3 | 0), false); } }
  if (net.hg) {
    const nt = a[q++];
    for (let k = 0; k < nt; k++) { const ty = a[q++], x = cx(a[q++]), s = cs(a[q++]), an = a[q++] / 1000, b = put(x, s, an), z = hash(x * 10, s * 10);
      if (ty === 0) { b(0, 0, 0.42, 0.48, 1.7, 0.42, WD); b(0, -0.24, 0.55, 0.95, 1.7, 0.05, WD); b(-0.65, 0, 0, 0.42, 0.07, 0.4, MT); b(0.65, 0, 0, 0.42, 0.07, 0.4, MT); if (z > 0.72) spots.push(x + Math.cos(an) * 0.4, s - Math.sin(an) * 0.4, an, 1); }
      else if (ty === 1) { if (z > 0.4) { b(0, 0, 0.35, 0.95, 0.36, 0.3, RD); b(0, 0, 0, 0.35, 0.06, 0.06, MT); } else b(0, 0, 0, 0.9, 0.4, 0.4, GN); }
      else if (ty === 2 || ty === 3) halt(x, s, an, z, ty === 3);
      else if (ty === 4) { b(0, 0, 0.55, 1.35, 0.55, 0.4, YL); b(0, 0, 0, 0.55, 0.1, 0.1, MT); }
      else if (ty === 5) for (let i = 0; i < 3; i++) {   // bottle banks: round bins with a domed lid, dark openings and a sticker
        const c = [[56, 88, 68], [168, 172, 170], [64, 82, 112]][i], X = x + Math.cos(an) * (i * 1.65 - 1.65) - Math.sin(an) * 0.6, S = s - Math.sin(an) * (i * 1.65 - 1.65) - Math.cos(an) * 0.6; tube(stuff, X, S, 0.66, 0.06, 1.25, c, 14, 0.72); tube(stuff, X, S, 0.75, 1.25, 1.34, c.map((v) => v * 0.8), 14); tube(stuff, X, S, 0.72, 1.34, 1.72, c, 14, 0.26); const g = put(X, S, an); g(0, 0.62, 1.05, 1.22, 0.2, 0.2, [24, 26, 26]); g(0, 0.68, 0.5, 0.86, 0.42, 0.06, [232, 232, 226]); g(0, 0, 1.72, 1.8, 0.12, 0.12, MT); }
      else if (ty === 6) { b(0, 0, 0, 1.6, 0.45, 0.32, [226, 230, 232]); b(0, 0.17, 1.05, 1.4, 0.3, 0.02, [40, 90, 150]); }
      else if (ty === 7) { b(-0.5, 0, 0, 1.9, 0.08, 0.08, WD); b(0.5, 0, 0, 1.9, 0.08, 0.08, WD); b(0, 0, 0.9, 1.8, 1.0, 0.06, [226, 222, 208]); }
      else if (ty === 8) {   // vending machine: a lit window with rows of packets, keypad, flap
        const c = z > 0.5 ? [150, 36, 32] : [38, 62, 104]; b(0, 0, 0.08, 1.78, 0.86, 0.66, c); b(0, 0, 0, 0.08, 0.78, 0.58, [40, 42, 44]); b(-0.12, 0.332, 0.62, 1.62, 0.54, 0.012, [22, 26, 32]); for (let v = 0; v < 4; v++) { b(-0.12, 0.342, 0.66 + v * 0.24, 0.68 + v * 0.24, 0.52, 0.02, [170, 174, 178]); if (!low) for (let i = 0; i < 5; i++) b(-0.33 + i * 0.105, 0.345, 0.69 + v * 0.24, 0.8 + v * 0.24 + hash(i, v + x) * 0.05, 0.07, 0.014, [[226, 190, 60], [196, 52, 44], [236, 236, 230], [70, 140, 90], [70, 110, 190]][hash(i + x, v) * 5 | 0]); } b(0, 0.336, 1.64, 1.76, 0.8, 0.02, [236, 232, 214]); b(0.3, 0.338, 0.98, 1.3, 0.14, 0.02, [200, 204, 206]); b(-0.12, 0.338, 0.2, 0.42, 0.5, 0.02, [28, 30, 32]); }
      else if (ty === 9) b(0, 0, 0, 0.9, 0.12, 0.12, z > 0.5 ? MT : [196, 196, 190]);
      else if (ty === 10) { b(0, 0, 0.1, 1.2, 1.1, 0.34, [142, 148, 144]); b(0, 0, 1.2, 1.26, 1.18, 0.42, [122, 128, 124]); b(0, 0, 0, 0.1, 1.14, 0.38, [96, 96, 92]); b(0, 0.172, 0.14, 1.16, 0.012, 0.01, [70, 74, 72]); b(0.1, 0.18, 0.62, 0.74, 0.03, 0.03, MT); }
      else if (ty === 13) { b(0, 0, 0, 0.5, 4.2, 4.2, [164, 160, 150]); b(0, 0, 0.5, 0.54, 3.7, 3.7, [70, 110, 124]); b(0, 0, 0.5, 1.7, 0.6, 0.6, [164, 160, 150]); }
      else if (ty === 14) { b(0, 0, 0, 1.0, 1.1, 1.1, [150, 146, 138]); b(0, 0, 1.0, 2.1, 0.5, 0.4, [76, 104, 92]); b(0, 0, 2.1, 2.7, 0.62, 0.34, [76, 104, 92]); b(0, 0, 2.7, 3.0, 0.24, 0.24, [76, 104, 92]); }
      else if (ty === 15) { const e = net.near(x, s, near).map((g) => net.edges[g]).find((g) => net.proj(g, x, s, pr).dist < 2.5); if (e) { gates.push(x, s, 0, e.id); for (const sd of [-1, 1]) { const X = x + Math.cos(an) * sd * (e.w / 2 + 0.8), S = s - Math.sin(an) * sd * (e.w / 2 + 0.8); post(X, S, 2.7); plate(X, S, an + Math.PI, 2.4, 0.66, 0.66, SIGN.zebra, false); plate(X, S, an, 2.4, 0.66, 0.66, SIGN.zebra, false); } } }
      else if (ty === 17) for (let i = -2; i <= 2; i++) { b(i * 0.7, 0, 0, 0.75, 0.05, 0.6, [170, 174, 176]); if (hash(i + x, s) > 0.45) { const c = [[40, 60, 100], [150, 40, 40], [40, 44, 46], [60, 110, 80]][hash(s, i + x) * 4 | 0]; b(i * 0.7 + 0.15, 0, 0.05, 0.62, 0.05, 1.6, [38, 40, 42]); b(i * 0.7 + 0.15, 0, 0.62, 0.95, 0.06, 0.8, c); } }
      else if (ty === 18) { post(x, s, 2.8); plate(x, s, an, 2.45, 0.7, 0.7, SIGN.park); }
      else if (ty === 21) { b(0, 0, 0, 9, 0.24, 0.24, [106, 84, 62]); b(0, 0, 8.3, 8.45, 1.8, 0.12, [106, 84, 62]); }
      else if (ty === 19) { const e = net.near(x, s, near).map((g) => net.edges[g]).find((g) => net.proj(g, x, s, pr).dist < 2.5); if (e) for (const sd of [-1, 1]) { const X = x - Math.sin(an) * sd * 4.6 + Math.cos(an) * sd * (e.w / 2 + 0.9), S = s - Math.cos(an) * sd * 4.6 - Math.sin(an) * sd * (e.w / 2 + 0.9); post(X, S, 2.9); plate(X, S, an + (sd > 0 ? Math.PI : 0), 2.4, 0.95, 0.95, SIGN.cross); } }
      else if (ty === 22) for (let i = 0; i < 1 + (z * 2.4 | 0); i++) { const X = x + fxs(an, i * 4.6)[0], S = s + fxs(an, i * 4.6)[1], h = 7 + hash(i + x, s) * 4.5, r = 1.9, c = z > 0.5 ? [186, 192, 190] : [92, 116, 98]; tube(stone, X, S, r, 0, h, c, 14); tube(stone, X, S, r + 0.08, h, h + 1.5, [150, 154, 152], 14, 0.2); if (!low) tube(stone, X, S, r + 0.04, h * 0.5, h * 0.5 + 0.12, [120, 126, 124], 14); const p = fxs(an, i * 4.6 - 1.5), p2 = fxs(an, i * 4.6 + 1.5); seg(x + p[0], s + p[1], x + p2[0], s + p2[1], 0); }
      else if (ty === 23) for (let i = 0; i < 3 + z * 6; i++) { const u = (i % 4) * 1.5, v = (i >> 2) * 1.6 + hash(i, x) * 0.4, X = x + Math.cos(an) * u + Math.sin(an) * v, S = s - Math.sin(an) * u + Math.cos(an) * v; tube(stuff, X, S, 0.68, 0, 1.25, z > 0.55 ? [214, 222, 208] : [198, 170, 96], 10); }
      else if (ty === 28) { tube(stuff, x, s, 2.8, 0, 0.9, [92, 70, 48], 9, 1.6); tube(stuff, x, s, 1.6, 0.9, 1.5, [104, 80, 54], 9, 0.3); b(4.2, 0, 0, 0.6, 2.4, 0.7, [146, 152, 154]); }
      else if (ty === 26) { spots.push(x, s, an, 2); if (z > 0.4) walks.push(new Float32Array([x, s, x + 7, s + 2, x + 9, s - 5, x + 1, s - 6])); }
      else if (ty === 24 || ty === 25 || ty === 27) farm.push(ty, x, s, an);
      else if (ty === 11) {   // a petrol station: forecourt, canopy, pumps, shop and the price board by the road
        const fx = Math.sin(an), fs = Math.cos(an), A = (r, f) => [x + fs * r + fx * f, s - fx * r + fs * f], n = z * 4 | 0, col = [[196, 40, 36], [30, 92, 168], [236, 176, 30], [24, 128, 92]][n], b0 = path.count; for (const [r, f] of [[-10, -7], [10, -7], [10, 9.5], [-10, 9.5]]) { const c = A(r, f); path.v(c[0], 0.15, c[1], 0, 1, 0, c[0] / 5, c[1] / 5, [104, 104, 106]); } path.quad(b0, b0 + 1, b0 + 2, b0 + 3);
        // two ways in and out across the pavement, with the kerb lowered (the road's edge is always 12 m from the middle)
        for (const r of [-7, 7]) { const F = [[9.5, 0.15], [11.7, 0.15], [12.4, 0.02]]; for (let i = 0; i < 2; i++) { const q0 = path.count, w = [2.6, 3.0, 3.6]; for (const [g, j] of [[-1, i], [1, i], [1, i + 1], [-1, i + 1]]) { const c = A(r + g * w[j], F[j][0]); path.v(c[0], F[j][1], c[1], 0, 1, 0, c[0] / 5, c[1] / 5, [104, 104, 106]); } path.quad(q0, q0 + 1, q0 + 2, q0 + 3); } }
        b(0, 2.6, 4.6, 5.3, 15, 8, [196, 197, 196]); b(0, 2.6, 4.75, 5.15, 15.1, 8.1, col); for (const r of [-4.6, 0, 4.6]) { b(r, 2.6, 0, 4.6, 0.3, 0.3, [200, 202, 204]); b(r, 1.4, 0.15, 1.75, 0.7, 0.5, col); b(r, 3.8, 0.15, 1.75, 0.7, 0.5, col); b(r, 2.6, 0, 0.16, 1.1, 3.8, [170, 170, 168]); { const p0 = A(r, 0.9), p1 = A(r, 4.3); seg(p0[0], p0[1], p1[0], p1[1], 0); } }
        b(0, -4.6, 0, 3.2, 12, 4, [226, 224, 218]); b(0, -2.55, 0.5, 2.4, 9, 0.1, [88, 116, 128]); b(0, -2.55, 2.55, 3.1, 12, 0.12, col); { const p0 = A(-6, -2.6), p1 = A(6, -2.6), p2 = A(6, -6.6), p3 = A(-6, -6.6); seg(...p0, ...p1, 0); seg(...p1, ...p2, 0); seg(...p2, ...p3, 0); seg(...p3, ...p0, 0); }
        const t = A(10.4, 9.6); put(t[0], t[1], an)(0, 0, 0, 5.4, 1.7, 0.3, col); for (const o of [0, Math.PI]) plate(t[0] + fx * (o ? -0.17 : 0.17), t[1] + fs * (o ? -0.17 : 0.17), an + o, 3.6, 1.6, 3, SIGN.fuel, false); for (const r of [0, -4.6, 4.6]) { const c = A(r, 2.6); pumps.push(c[0], c[1], an); } }
    }
    const nl2 = a[q++];
    for (let k = 0; k < nl2; k++) { const kd = a[q++], n = a[q++], X = [], S = []; let x = 0, s = 0; for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; X.push(cx(x)); S.push(cs(s)); }
      if (kd === 0 || kd === 2) { let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]); if (L < 12) continue; }   // odd ends of fence and wall standing alone look like a mistake
      if (kd === 6) { const w = []; for (let i = 0; i < n; i++) w.push(X[i], S[i]); walks.push(new Float32Array(w)); }
      if (kd === 6) strip(path, X, S, -0.95, 0.95, 0.045, [168, 154, 126], 1 / 4);
      else if (kd === 7) { strip(path, X, S, -1.5, -0.45, 0.045, [146, 122, 92], 1 / 4); strip(path, X, S, -0.45, 0.45, 0.04, [104, 122, 70], 1 / 4); strip(path, X, S, 0.45, 1.5, 0.045, [146, 122, 92], 1 / 4); }
      else { const kind = kd === 0 ? (hash(X[0], S[0]) > 0.45 ? 0 : 1) : 2; for (let i = 1; i < n; i++) { if (net.blocks((X[i] + X[i - 1]) / 2, (S[i] + S[i - 1]) / 2)) continue; if (kd === 1) bush(X[i - 1], S[i - 1], X[i], S[i]); else if (kd === 2) { const dx = X[i] - X[i - 1], ds = S[i] - S[i - 1], l = Math.hypot(dx, ds) || 1; box(stone, (X[i] + X[i - 1]) / 2, (S[i] + S[i - 1]) / 2, 0.14, l / 2, 0, 1.25, [172, 128, 106], dx / l, ds / l, true); } else pale(X[i - 1], S[i - 1], X[i], S[i], kind); seg(X[i - 1], S[i - 1], X[i], S[i], 1); } } }
    const np = a[q++]; for (let k = 0; k < np; k++) { const x = cx(a[q++]), s = cs(a[q++]), r = a[q++] / 1000; if ((low && hash(x, s) > 0.6) || byPump(x, s, 14)) continue; parked.push(x, s, r, hash(s * 3, x * 7) * 0.999); }
  }
  function bush(ax, as, bx, bs) { const dx = bx - ax, ds = bs - as, l = Math.hypot(dx, ds) || 1, z = 1.1 + 0.7 * hash(ax, as), c = [70 + 26 * hash(as, bx), 100, 52]; box(hedge, (ax + bx) / 2, (as + bs) / 2, 0.4, l / 2, 0, z, c, dx / l, ds / l, true); }
  /** a fence, railing or crash barrier; picture band k of the fence sheet */
  function pale(ax, as, bx, bs, k) { const l = Math.hypot(bx - ax, bs - as) || 1, nx = (bs - as) / l, ns = -(bx - ax) / l, h = k === 2 ? 0.85 : k ? 1.15 : 1.5, v0 = k / 3 + 0.004, v1 = (k + 1) / 3 - 0.004, b = fence.count; fence.v(ax, 0, as, nx, 0, ns, 0, v0); fence.v(bx, 0, bs, nx, 0, ns, l / 2, v0); fence.v(bx, h, bs, nx, 0, ns, l / 2, v1); fence.v(ax, h, as, nx, 0, ns, 0, v1); fence.quad(b, b + 1, b + 2, b + 3); }
  function strip(B, X, S, o0, o1, y, c, uv) { let l = 0; for (let i = 0; i < X.length; i++) { const p = Math.max(0, i - 1), j = Math.min(X.length - 1, i + 1), dx = X[j] - X[p], ds = S[j] - S[p], m = Math.hypot(dx, ds) || 1; if (i) l += Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]); const Y = typeof y === 'number' ? y : y[i]; for (const o of [o0, o1]) B.v(X[i] + ds / m * o, Y, S[i] - dx / m * o, 0, 1, 0, o * uv, l * uv, c); if (i) { const b = B.count; B.i.push(b - 4, b - 3, b - 2, b - 3, b - 1, b - 2); } } }
  function side(B, X, S, o, y1, y0, c, sg) { let l = 0; for (let i = 0; i < X.length; i++) { const p = Math.max(0, i - 1), j = Math.min(X.length - 1, i + 1), dx = X[j] - X[p], ds = S[j] - S[p], m = Math.hypot(dx, ds) || 1, nx = ds / m * sg, ns = -dx / m * sg; if (i) l += Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]); const a1 = typeof y1 === 'number' ? y1 : y1[i], a0 = typeof y0 === 'number' ? y0 : y0[i]; B.v(X[i] + ds / m * o, a0, S[i] - dx / m * o, nx, 0, ns, l / 3, a0 / 3, c); B.v(X[i] + ds / m * o, a1, S[i] - dx / m * o, nx, 0, ns, l / 3, a1 / 3, c); if (i) { const b = B.count; if (sg < 0) B.i.push(b - 4, b - 3, b - 2, b - 3, b - 1, b - 2); else B.i.push(b - 4, b - 2, b - 3, b - 3, b - 2, b - 1); } } }
  function box(B, x, s, hw, hl, y0, y1, c, tx, ts, lid = false) { const P = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([u, v]) => [x + u * ts + v * tx, s - u * tx + v * ts]); for (let i = 0; i < 4; i++) { const A = P[i], C = P[(i + 1) % 4], l = Math.hypot(C[0] - A[0], C[1] - A[1]), nx = (C[1] - A[1]) / l, ns = -(C[0] - A[0]) / l, b = B.count; B.v(A[0], y0, A[1], nx, 0, ns, 0, y0 / 3, c); B.v(C[0], y0, C[1], nx, 0, ns, l / 3, y0 / 3, c); B.v(C[0], y1, C[1], nx, 0, ns, l / 3, y1 / 3, c); B.v(A[0], y1, A[1], nx, 0, ns, 0, y1 / 3, c); B.quad(b, b + 1, b + 2, b + 3); } if (lid || B === roof) { const b = B.count; for (const p of P) B.v(p[0], y1, p[1], 0, 1, 0, 0, 0, c); B.quad(b, b + 1, b + 2, b + 3); } }
  /* what belongs to the streets themselves: bridges and ramps, lines, lamps, parked cars */
  const mark = new Buf(), lamps = [], signs = [], nodes = new Set(), o = {}, W8 = [186, 186, 180];
  bridges(net, { road, conc, stuff, stone, rail, fence, tube, seg, near, low, tile: [x0, s0, T] });
  for (const e of net.edges) {
    const mi = net.at(e, e.len / 2, o); if (mi.x < x0 || mi.x >= x0 + T || mi.s < s0 || mi.s >= s0 + T) continue;
    if (e.up) { nodes.add(e.a); nodes.add(e.b); }
    const t0 = net.trim(e, e.a), t1 = e.len - net.trim(e, e.b), urban = e.urban; if (t1 - t0 < 4) continue;
    const line = (off, from, to, w) => { const st = Math.max(1, Math.ceil((to - from) / 9)); let px, ps, ph; for (let k = 0; k <= st; k++) { net.at(e, from + (to - from) * k / st, o); const X = o.x + o.ts * off, S = o.s - o.tx * off; if (k) { const b = mark.count, l = Math.hypot(X - px, S - ps) || 1, rx = (S - ps) / l * w / 2, rs = -(X - px) / l * w / 2; mark.v(px - rx, ph, ps - rs, 0, 1, 0, 0, 0, W8); mark.v(px + rx, ph, ps + rs, 0, 1, 0, 0, 0, W8); mark.v(X + rx, o.h + 0.03, S + rs, 0, 1, 0, 0, 0, W8); mark.v(X - rx, o.h + 0.03, S - rs, 0, 1, 0, 0, 0, W8); mark.quad(b, b + 1, b + 2, b + 3); } px = X; ps = S; ph = o.h + 0.03; } };
    const dash = (off, on, gap) => { for (let d = t0 + 1; d + on < t1; d += on + gap) line(off, d, d + on, 0.13); };
    const fast = e.cls < 2, nl = Math.max(1, e.lanes);
    if (e.one) { if (nl > 1) for (let k = 1; k < nl; k++) dash(-e.w / 2 + (fast ? 0.6 : 0.2) + (e.w - (fast ? 1.2 : 0.4)) * k / nl, fast ? 6 : 3, fast ? 12 : 6); }
    else if (e.cls < 5 || (!urban && e.cls === 6)) { if (nl > 1 && e.w > 10) { line(0, t0, t1, 0.14); for (const sg of [-1, 1]) dash(sg * e.w / 4, 3, 6); } else dash(0, urban ? 3 : 4, urban ? 6 : 8); }
    if (fast || (!urban && e.cls < 5)) for (const sg of [-1, 1]) {   // the edge line; where a ramp lies alongside only the main road has one, and it is broken
      const off = sg * (e.w / 2 - 0.35); if (!fast) { line(off, t0, t1, 0.16); continue; } let from = -1; const shut = (d) => { if (from >= 0 && d - from > 0.5) line(off, from, d, 0.16); from = -1; };
      for (let d = t0; ; d = Math.min(t1, d + 6)) { net.at(e, d, o); const X = o.x + o.ts * off, S = o.s - o.tx * off, h = o.h; let j = null; for (const k of net.near(X, S, near)) { const f = net.edges[k]; if (k === e.id || f.cls > 1 || (f.link === e.link && !e.link && f.ring === e.ring)) continue; net.proj(f, X, S, pr); if (pr.dist < f.w / 2 - 0.1 && Math.abs(pr.h - h) < 1.2) { j = f; break; } } if (j) { shut(d); if (!e.link && d + 3 < t1 && Math.round((d - t0) / 6) % 2) line(off, d, d + 4, 0.26); } else if (from < 0) from = d; if (d >= t1) { shut(d); break; } }
    }
    // stop lines where the street meets a bigger one or a traffic light
    for (const [node, end] of [[e.b, 1], [e.a, 0]]) { if (net.deg(node) < 3 || (e.one && !end)) continue; const big = net.adj[node].some((k) => net.edges[k].cls < e.cls && !net.edges[k].link) || (!e.rb && net.isRound(node)); if (e.rb) continue; if (!(net.sig.has(node) || big) || fast) continue;
      const sg = end ? 1 : -1; if (urban && net.sig.has(node) && t1 - t0 > 14) for (const q of [0.5, 3.2]) { net.at(e, end ? t1 - q + 0.4 : t0 + q - 0.4, o); const y = o.h + 0.03; for (let u = -e.w / 2 + 0.3; u < e.w / 2 - 0.4; u += 0.8) { const b = mark.count; for (const [a, v] of [[u, -0.07], [u + 0.45, -0.07], [u + 0.45, 0.07], [u, 0.07]]) mark.v(o.x + o.ts * a + o.tx * v, y, o.s - o.tx * a + o.ts * v, 0, 1, 0, 0, 0, W8); mark.quad(b, b + 1, b + 2, b + 3); } }
      const back = urban && net.sig.has(node) && t1 - t0 > 14 ? 4 : 0; net.at(e, end ? t1 - back : t0 + back, o); const  r0 = e.one ? -e.w / 2 + 0.2 : 0.15 * sg, r1 = sg * (e.w / 2 - 0.2), b = mark.count, y = o.h + 0.03, P = (u, v) => mark.v(o.x + o.ts * u + o.tx * v, y, o.s - o.tx * u + o.ts * v, 0, 1, 0, 0, 0, W8); const lo = Math.min(r0, r1), hi = Math.max(r0, r1); P(lo, -0.2); P(hi, -0.2); P(hi, 0.2); P(lo, 0.2); mark.quad(b, b + 1, b + 2, b + 3); }
    if (urban && !fast && nl > 1 && !e.rb) for (const [node, end] of [[e.b, 1], [e.a, 0]]) if (net.sig.has(node) && net.deg(node) > 2 && (end || !e.one) && t1 - t0 > 34) for (let k = 0; k < nl; k++) { const W = e.one ? e.w : e.w / 2, lat = (e.one ? e.w / 2 : e.w / 2) - W * (k + 0.5) / nl; for (const q of t1 - t0 > 60 ? [14, 34] : [14]) arrow(e, end ? t1 - q : t0 + q, end ? 1 : -1, lat, k === 0 ? (nl > 2 ? 1 : 2) : k === nl - 1 ? (nl > 2 ? 3 : 0) : 0); }
    roadside(e, t0, t1);
    if (urban) { let sd = hash(e.id, 3) < 0.5 ? -1 : 1; for (let d = t0 + 6; d < t1; d += 34) { net.at(e, d, o); if (o.h < 0.05) lamps.push(o.x + o.ts * sd * (e.w / 2 + 0.55), o.s - o.tx * sd * (e.w / 2 + 0.55), Math.atan2(o.ts * -sd, -o.tx * -sd)); if (e.cls > 4) sd = sd; else sd = -sd; }
      if (e.cls >= 4 && e.cls !== 6 && e.len > 30 && !e.rb) for (const sg of [-1, 1]) for (let d = t0 + 7; d < t1 - 7; d += 6.4) { const z = hash(e.id * 2 + sg, d * 10); if (z > (low ? 0.3 : 0.52)) continue; net.at(e, d - 5, o); if (byPump(o.x, o.s, 24)) continue; const h0 = Math.atan2(o.tx, o.ts); net.at(e, d + 5, o); const dh = Math.atan2(o.tx, o.ts) - h0; if (Math.cos(dh) < 0.985) continue; net.at(e, d, o); if (o.h > 0.02) continue; const lat = sg * (e.w / 2 + 0.55), X = o.x + o.ts * lat, S = o.s - o.tx * lat; net.near(X, S, near); if (near.some((k) => k !== e.id && net.proj(net.edges[k], X, S, pr).dist < net.edges[k].w / 2 + 3)) continue; parked.push(X, S, Math.atan2(o.tx, o.ts) + (e.one || sg > 0 ? 0 : Math.PI), z * 7919 % 1); } }
    else if (!fast && e.cls < 7) for (let d = t0 + 20; d < t1; d += 50) for (const sg of [-1, 1]) { net.at(e, d, o); if (o.h < 0.05) signs.push(o.x + o.ts * sg * (e.w / 2 + 1), o.s - o.tx * sg * (e.w / 2 + 1)); }
  }
  /** a lane arrow, 5 m long: 0 straight on, 1 right, 2 straight on and right, 3 left */
  function arrow(e, d, dir, lat, kind) {
    net.at(e, d, o); const tx = o.tx * dir, ts = o.ts * dir, X = o.x + ts * lat, S = o.s - tx * lat, y = o.h + 0.03, tri = (l) => { const b = mark.count; for (const [u, v] of l) mark.v(X + ts * u + tx * v, y, S - tx * u + ts * v, 0, 1, 0, 0, 0, W8); for (let i = 1; i < l.length - 1; i++) mark.i.push(b, b + i, b + i + 1); }, w = 0.075;
    if (kind === 0 || kind === 2) { tri([[-w, -2.5], [w, -2.5], [w, 1.1], [-w, 1.1]]); tri([[-0.3, 1.1], [0.3, 1.1], [0, 2.5]]); } else tri([[-w, -2.5], [w, -2.5], [w, 0.4], [-w, 0.4]]);
    if (kind) { const g = kind === 3 ? -1 : 1, f = (l) => tri(g > 0 ? l : l.map(([u, v]) => [-u, v]).reverse()), v0 = kind === 2 ? -1.0 : 0.3; f([[-w, v0], [w, v0 - 0.1], [0.42, v0 + 0.75], [0.42, v0 + 1.0], [0.3, v0 + 1.0]]); f([[0.36, v0 + 0.45], [0.95, v0 + 0.95], [0.36, v0 + 1.45]]); }
  }
  /** traffic signs where the rules put them, crash barriers along fast roads and round tight bends */
  function roadside(e, t0, t1) {
    if (!net.hg) return; const at = (d, sg, lat) => { net.at(e, d, o); const X = o.x + o.ts * sg * lat, S = o.s - o.tx * sg * lat; return { x: X, s: S, a: Math.atan2(o.tx, o.ts), h: o.h }; }, free = (p) => !net.near(p.x, p.s, near).some((k) => net.proj(net.edges[k], p.x, p.s, pr).dist < net.edges[k].w / 2 + 0.4);
    const show = (d, dir, k, y = 2.3, z = 0.66, k2 = -1) => { const p = at(clamp(d, 0, e.len), dir, e.w / 2 + 1.0); if (p.h > 0.05 || !free(p)) return; post(p.x, p.s, y + 0.35); const f = p.a + (dir > 0 ? Math.PI : 0); plate(p.x, p.s, f, y, z, z, k); if (k2 >= 0) plate(p.x, p.s, f, y - z * 0.98, z, z, k2); };
    if (e.rb) return;
    for (const dir of e.one ? [1] : [1, -1]) if (net.isRound(dir > 0 ? e.b : e.a)) show(dir > 0 ? t1 - 1 : t0 + 1, dir, SIGN.yield, 2.5, 0.72, SIGN.round);
    if (e.ring) { const off = net.adj[e.b].some((k) => net.edges[k].link && net.edges[k].a === e.b); if (off) show(t1 - 4, 1, SIGN.exit, 2.6, 1.7); }
    if (!e.link) for (const dir of e.one ? [1] : [1, -1]) { const from = dir > 0 ? e.a : e.b, to = dir > 0 ? e.b : e.a, D = (d) => (dir > 0 ? d : e.len - d), bef = net.adj[from].filter((k) => k !== e.id).map((k) => net.edges[k]), aft = net.adj[to].filter((k) => k !== e.id).map((k) => net.edges[k]);
      if (e.len > 45 && bef.length && !bef.some((f) => f.lim === e.lim && f.cls === e.cls) && SIGN.lim[e.lim] !== undefined && !(e.urban && e.lim === 50)) show(D((dir > 0 ? t0 : e.len - t1) + 7), dir, e.lim === 30 && e.cls >= 5 && e.urban ? SIGN.zone : SIGN.lim[e.lim], 2.35, e.cls < 2 ? 1.0 : 0.68);
      if (net.deg(to) > 2 && e.len > 25 && !net.sig.has(to) && !net.isRound(to)) { const big = Math.min(...aft.map((f) => f.cls)); if (e.cls > big && e.cls > 1) show(D(e.len - (dir > 0 ? e.len - t1 : t0) - 1.5), dir, hash(e.id, dir + 5) < 0.16 ? SIGN.stop : SIGN.yield); else if (e.cls > 1 && e.cls < 5 && aft.length > 1 && !aft.some((f) => f.cls < e.cls) && aft.some((f) => f.cls > e.cls) && hash(e.id, 8 + dir) < (e.urban ? 0.25 : 0.7)) show(D(e.len - (dir > 0 ? e.len - t1 : t0) - 14), dir, SIGN.prio); } }
    if (e.one && e.urban && !e.link && e.cls > 3 && e.len > 35 && net.deg(e.a) > 2) { show(t0 + 2, 1, SIGN.oneway, 2.3, 0.8); if (net.deg(e.b) > 2) { const p = at(t1 - 1.5, 1, e.w / 2 + 1.0); if (p.h < 0.05 && free(p)) { post(p.x, p.s, 2.6); plate(p.x, p.s, p.a, 2.3, 0.66, 0.66, SIGN.noentry); } } }
    if (e.cls < 2 || (!e.urban && e.cls < 5)) for (const sg of [-1, 1]) { let pv = null; for (let d = t0; d < t1; d += 8) { net.at(e, d, o); const h0 = Math.atan2(o.tx, o.ts); net.at(e, d + 24, o); let tn = Math.atan2(o.tx, o.ts) - h0; tn -= Math.round(tn / 6.28318) * 6.28318; const lat = e.w / 2 + (e.cls < 2 ? 0.9 : 1.3), p = at(d, sg, lat), want = e.cls < 2 ? 1 : tn * -sg > 0.2; const ok = want && p.h < 0.05 && !net.near(p.x, p.s, near).some((k) => k !== e.id && net.proj(net.edges[k], p.x, p.s, pr).dist < net.edges[k].w / 2 + 1.6); if (ok && pv) { pale(pv.x, pv.s, p.x, p.s, 2); seg(pv.x, pv.s, p.x, p.s, 1); } pv = ok ? p : null; if (e.cls > 1 && Math.abs(tn) > 0.55 && tn * -sg > 0 && (d - t0) % 16 < 8 && p.h < 0.05) { const w = at(d, sg, lat + 0.7); if (free(w)) { post(w.x, w.s, 1.6); plate(w.x, w.s, w.a + Math.PI, 1.3, 0.6, 0.6, sg > 0 ? SIGN.left : SIGN.right, false); plate(w.x, w.s, w.a, 1.3, 0.6, 0.6, sg > 0 ? SIGN.right : SIGN.left, false); } } } }
  }
  // zebra crossings: broad bars along the street
  for (let i = 0; i < gates.length; i += 4) { const e = net.edges[gates[i + 3]]; net.proj(e, gates[i], gates[i + 1], o); net.at(e, o.d, o); for (let u = -e.w / 2 + 0.35; u < e.w / 2 - 0.5; u += 1) { const b = mark.count; for (const [c, v] of [[u, -1.6], [u + 0.5, -1.6], [u + 0.5, 1.6], [u, 1.6]]) mark.v(o.x + o.ts * c + o.tx * v, 0.03, o.s - o.tx * c + o.ts * v, 0, 1, 0, 0, 0, W8); mark.quad(b, b + 1, b + 2, b + 3); } }
  for (const n of nodes) { const y = net.NH[n]; if (y <= 0.02) continue; let w = 0; for (const k of net.adj[n]) w = Math.max(w, net.edges[k].w / 2 + 0.55); const b = road.count, x = net.NX[n], s = net.NS[n]; road.v(x, y + 0.01, s, 0, 1, 0, x / 7, s / 7); for (let k = 0; k <= 12; k++) { const an = k / 12 * Math.PI * 2, X = x + Math.cos(an) * w, S = s + Math.sin(an) * w; road.v(X, y + 0.01, S, 0, 1, 0, X / 7, S / 7); if (k) road.i.push(b, b + k, b + k + 1); } }
  /* the haulier's yard: concrete, a hall with loading docks, an office, a fence, a wash bay and pallets */
  if (DEPOT.x >= x0 && DEPOT.x < x0 + T && DEPOT.s >= s0 && DEPOT.s < s0 + T) { const D = DEPOT, tx = Math.sin(D.psi), ts = Math.cos(D.psi), Y = (u, v) => yardAt(u, v), bx = (B, u, v, hv, hu, y0, y1, c, lid) => box(B, ...Y(u, v), hv, hu, y0, y1, c, tx, ts, lid), sg = (u0, v0, u1, v1) => seg(...Y(u0, v0), ...Y(u1, v1), 0), W = [206, 210, 212], G = [92, 98, 104], RD = [186, 44, 32];
    bx(pave, 0, 29.4, 24.6, D.u, 0, 0.06, [150, 150, 146], true); for (let u = -24; u <= 24; u += 8) bx(mark, u, 27, 5.5, 0.07, 0.06, 0.075, [236, 236, 230], true);
    bx(stone, 5, 47, 6.5, 25, 0, 7.4, W); bx(stone, 5, 47, 6.7, 25.2, 7.4, 8, RD, true); bx(stone, 5, 47, 6.6, 25.05, 0, 0.9, G); sg(-20, 40.5, 30, 40.5); sg(-20, 40.5, -20, 53.5); sg(30, 40.5, 30, 53.5);
    for (let i = 0; i < 6; i++) { const u = -14.5 + i * 7.6; bx(stuff, u, 40.4, 0.14, 1.9, 0.9, 4.6, [62, 66, 70]); bx(stuff, u, 40.3, 0.1, 1.6, 1.1, 4.2, i === 2 ? [40, 44, 48] : [176, 182, 186]); for (const d of [-1.75, 1.75]) bx(stuff, u + d, 40.1, 0.28, 0.16, 0.9, 1.7, [24, 24, 26]); bx(stuff, u, 39.2, 1.2, 2.3, 4.9, 5.05, RD, true); bx(stuff, u, 40.2, 0.1, 0.35, 5.3, 5.9, [250, 205, 60]); }
    bx(stone, -26, 47, 5, 4, 0, 3.4, [226, 220, 204]); bx(stone, -26, 47, 5.2, 4.2, 3.4, 3.7, G, true); bx(stuff, -26, 41.9, 0.06, 2.8, 1, 2.3, [58, 82, 98]); bx(stuff, -29, 41.9, 0.07, 0.5, 0, 2.1, RD); sg(-30, 42, -22, 42); sg(-22, 42, -22, 52);
    for (const [a, c] of [[[-31, 17], [-31, 54]], [[31, 17], [31, 54]], [[-31, 54], [31, 54]]]) { sg(...a, ...c); const n = Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 3.1); for (let i = 0; i <= n; i++) { const u = a[0] + (c[0] - a[0]) * i / n, v = a[1] + (c[1] - a[1]) * i / n; bx(stuff, u, v, 0.04, 0.04, 0, 2.2, [88, 94, 92]); } const au = Math.abs(c[0] - a[0]) / 2, av = Math.abs(c[1] - a[1]) / 2; for (const y of [0.25, 0.75, 1.25, 1.75, 2.1]) bx(stuff, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, Math.max(0.015, av), Math.max(0.015, au), y, y + 0.03, [122, 128, 126]); }
    for (let i = 0; i < 14; i++) { const u = 24.5 + (i % 3) * 1.7, v = 30 + (i / 3 | 0) * 1.6, h = 1 + (hash(i, 3) * 3 | 0) * 0.15; bx(stuff, u, v, 0.6, 0.5, 0.06, h, [158, 122, 78], true); } sg(23.6, 29.4, 28.9, 29.4); sg(23.6, 29.4, 23.6, 38);
    for (const [u, v] of [[-10, 38], [3, 37.5], [12.5, 38.2], [22, 27], [-25, 38]]) spots.push(...Y(u, v), D.psi + 1.6 + u, 3);
    for (const u of [-29, 29]) lamps.push(...Y(u, 30), D.psi + (u > 0 ? Math.PI : 0)); }
  /* roundabouts: a kerb, a green mound with something on it */
  for (const [x, s, r] of net.rounds) { if (x < x0 || x >= x0 + T || s < s0 || s >= s0 + T) continue; const R0 = Math.min(r, 15) - 0.3, N = 30, z = hash(x, s), g = [96, 134, 62]; if (r > 24) continue;
    const ringAt = (B, ra, ya, rb, yb, c) => { const b = B.count; for (let i = 0; i <= N; i++) { const a = i / N * 6.28318, X = Math.cos(a), Z = Math.sin(a), sl = (yb - ya) / Math.max(0.01, ra - rb), m = Math.hypot(1, sl); B.v(x + X * ra, ya, s + Z * ra, X * sl / m, 1 / m, Z * sl / m, X * ra / 9, Z * ra / 9, c); B.v(x + X * rb, yb, s + Z * rb, X * sl / m, 1 / m, Z * sl / m, X * rb / 9, Z * rb / 9, c); if (i) { const k = b + i * 2; B.i.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } } };
    ringAt(pave, R0 + 0.9, 0.03, R0 + 0.8, 0.14, [190, 186, 178]); ringAt(pave, R0 + 0.8, 0.14, R0, 0.15, [176, 150, 138]); ringAt(ground, R0, 0.16, R0 * 0.55, 0.62, g); ringAt(ground, R0 * 0.55, 0.62, 0.02, 0.85, g);
    if (r > 6) { const n = r > 11 ? 3 : 1; if (z < 0.7) for (let i = 0; i < n; i++) trees.push(x + (n > 1 ? Math.cos(i * 2.1 + z * 6) * r * 0.32 : 0), s + (n > 1 ? Math.sin(i * 2.1 + z * 6) * r * 0.32 : 0), 0.7 + z * 0.4, i + (z * 9 | 0) & 3); else { tube(conc, x, s, 1.5, 0.6, 1.5, [168, 160, 148], 8); tube(stone, x, s, 0.45, 1.5, 4.4, [120, 96, 76], 6, 0.2); } for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + z; tube(stuff, x + Math.cos(a) * R0 * 0.62, s + Math.sin(a) * R0 * 0.62, 0.55, 0.4, 0.95, [[188, 62, 74], [226, 190, 70], [150, 96, 160]][i % 3], 7, 0.3); } const w = Math.min(2.2, R0 * 0.3); seg(x - w, s - w, x + w, s - w, 0); seg(x + w, s - w, x + w, s + w, 0); seg(x + w, s + w, x - w, s + w, 0); seg(x - w, s + w, x - w, s - w, 0); } }
  /* tram lines: the track in the street, the wire above it on poles, and the stops */
  { const done = new Set(), RC = [92, 96, 100], BED = [150, 148, 144]; net.trams.forEach((_, li) => { const t = net.track(li); let X = [], S = [], Y = []; const flush = () => { if (X.length > 1) { strip(kerb, X, S, -1.25, 1.25, Y.map((y) => y + 0.02), BED, 1); for (const o of [-0.72, 0.72]) strip(mark, X, S, o - 0.05, o + 0.05, Y.map((y) => y + 0.045), RC, 1); } X = []; S = []; Y = []; }; let gap = 0;
      for (let i = 0; i < t.n; i++) { const j = (i + 1) % t.n, mx = (t.X[i] + t.X[j]) / 2, ms = (t.S[i] + t.S[j]) / 2, key = Math.round(mx * 2) * 1e5 + Math.round(ms * 2); if (mx < x0 || mx >= x0 + T || ms < s0 || ms >= s0 + T || done.has(key)) { flush(); continue; } done.add(key); if (!X.length) { X.push(t.X[i]); S.push(t.S[i]); Y.push(t.Y[i]); } X.push(t.X[j]); S.push(t.S[j]); Y.push(t.Y[j]);
        const l = Math.hypot(t.X[j] - t.X[i], t.S[j] - t.S[i]) || 1, tx = (t.X[j] - t.X[i]) / l, ts = (t.S[j] - t.S[i]) / l, y = (t.Y[i] + t.Y[j]) / 2; box(stuff, mx, ms, 0.018, l / 2, y + 5.55, y + 5.59, [34, 36, 38], tx, ts);
        if ((gap += l) > 32) { const e = net.edges[t.E[i]]; net.proj(e, mx, ms, pr); const sd = pr.tx * tx + pr.ts * ts >= 0 ? 1 : -1, d = e.w / 2 + 0.75 - pr.lat * sd, px = mx + ts * d, ps = ms - tx * d; if (pr.dist < e.w / 2 && !net.blocks(px, ps) && d > 0 && d < 12) { gap = 0; tube(stuff, px, ps, 0.1, y, y + 6.3, [78, 86, 88], 6, 0.07); box(stuff, (px + mx) / 2, (ps + ms) / 2, 0.03, d / 2, y + 5.75, y + 5.82, [78, 86, 88], (mx - px) / d, (ms - ps) / d); } } }
      flush();
      for (const h of t.stops) { net.at(h.e, h.dir > 0 ? h.p : h.e.len - h.p, o); if (o.x < x0 || o.x >= x0 + T || o.s < s0 || o.s >= s0 + T) continue; const key = 's' + h.e.id + h.dir; if (done.has(key)) continue; done.add(key); const lat = h.e.w / 2 + 1.3, tx = o.tx * h.dir, ts = o.ts * h.dir, x = o.x + ts * lat, s = o.s - tx * lat; if (net.blocks(x, s)) continue; halt(x, s, Math.atan2(-ts, tx), 0.75, true); } }); }
  /* tall grass, weeds and bushes on the verges of country roads (0 grass, 1 flowers, 2 bush, 3 reeds) */
  const tufts = []; for (const e of net.edges) {
    if (e.urban || e.up || e.link || e.rb || e.len < 30) continue; const bx = [Math.min(...e.X), Math.max(...e.X), Math.min(...e.S), Math.max(...e.S)]; if (bx[1] < x0 || bx[0] > x0 + T || bx[3] < s0 || bx[2] > s0 + T) continue; const st = low ? 5 : 1.9;
    for (let d = 4; d < e.len - 4; d += st) for (const sg of [-1, 1]) { const z = hash(d + e.id, sg * 3.7); if (z > 0.72) continue; net.at(e, d + z * 1.5, o); const far = z * z * 9, w = sg * (e.w / 2 + (e.cls < 2 ? 5.2 : 1.7) + far), x = o.x + o.ts * w, s = o.s - o.tx * w; if (x < x0 || x >= x0 + T || s < s0 || s >= s0 + T) continue; net.near(x, s, near); if (near.some((k) => { const f = net.edges[k]; return f !== e && net.proj(f, x, s, pr).dist < f.w / 2 + 1.2; })) continue;
      let ok = true; for (let i = 0; i < segs.length && ok; i += 5) { const ax = segs[i] - x, as = segs[i + 1] - s; if (Math.abs(ax) > 45 || Math.abs(as) > 45) continue; const vx = segs[i + 2] - segs[i], vs = segs[i + 3] - segs[i + 1], u = Math.max(0, Math.min(1, -(ax * vx + as * vs) / (vx * vx + vs * vs || 1))); if (Math.hypot(ax + vx * u, as + vs * u) < (segs[i + 4] === 1 ? 6 : 1.2)) ok = false; } if (!ok) continue;
      if (inYard(x, s, 1.5)) continue; const q = hash(x, s), bush = far > 2.6 && q > 0.8; tufts.push(x, s, bush ? 1.5 + q * 1.4 : 0.55 + q * 0.6, bush ? 2 : q < 0.16 ? 1 : 0); } }
  if (hills) { for (const B of [road, pave, kerb, ground, mark, path]) drape(B, true); for (const B of [water, stone, rail, fence, hedge]) drape(B, false); for (const B of [stuff, sign, conc]) for (let i = 0; i < B.p.length; i += 3) B.p[i + 1] += net.H(B.p[i], -B.p[i + 2]); }
  /** lay a surface over the hills: every triangle is cut along the squares of the height grid, then lifted */
  function drape(B, shade) {
    const G = net.hg, st = G[2], P = B.p, f = [(v) => (P[v * 3] - G[0]) / st, (v) => (-P[v * 3 + 2] - G[1]) / st, (v) => (P[v * 3] - G[0] + P[v * 3 + 2] + G[1]) / st], out = [], old = B.i, seen = new Map();
    const mid = (a, b, t, ax, k) => { const key = Math.min(a, b) * 1e6 + Math.max(a, b) + ((ax * 64) + (k & 63)) * 2e12, h = seen.get(key); if (h !== undefined) return h; const n = P.length / 3; for (const [A, w] of [[B.p, 3], [B.n, 3], [B.u, 2], [B.c, 3]]) if (A.length >= n * w && A.length) for (let i = 0; i < w; i++) A.push(A[a * w + i] + (A[b * w + i] - A[a * w + i]) * t); seen.set(key, n); return n; };
    for (let i = 0; i < old.length; i += 3) { let list = [[old[i], old[i + 1], old[i + 2]]];
      for (let ax = 0; ax < 3; ax++) { const g = f[ax], a0 = g(old[i]), a1 = g(old[i + 1]), a2 = g(old[i + 2]), lo = Math.min(a0, a1, a2), hi = Math.max(a0, a1, a2);
        for (let k = Math.floor(lo + 1e-3) + 1; k < hi - 1e-3; k++) { const next = []; for (const poly of list) { let mn = 1e9, mx = -1e9; const V = poly.map((v) => { const d = g(v) - k; mn = Math.min(mn, d); mx = Math.max(mx, d); return d; }); if (mn > -1e-3 || mx < 1e-3) { next.push(poly); continue; }
          const L = [], Q = []; for (let j = 0; j < poly.length; j++) { const n = (j + 1) % poly.length, d = V[j], e2 = V[n]; if (d <= 1e-6) L.push(poly[j]); if (d >= -1e-6) Q.push(poly[j]); if ((d < -1e-6 && e2 > 1e-6) || (d > 1e-6 && e2 < -1e-6)) { const m = mid(poly[j], poly[n], d / (d - e2), ax, k); L.push(m); Q.push(m); } } if (L.length > 2) next.push(L); if (Q.length > 2) next.push(Q); } list = next; } }
      for (const p of list) for (let j = 1; j < p.length - 1; j++) out.push(p[0], p[j], p[j + 1]); }
    B.i = out; const n = P.length / 3; for (let v = 0; v < n; v++) { const x = P[v * 3], s = -P[v * 3 + 2]; P[v * 3 + 1] += net.H(x, s); if (shade && B.n[v * 3 + 1] > 100) { const dx = (net.H(x + 30, s) - net.H(x - 30, s)) / 60, ds = (net.H(x, s + 30) - net.H(x, s - 30)) / 60, m = Math.hypot(dx, 1, ds); B.n[v * 3] = -dx / m * 127 | 0; B.n[v * 3 + 1] = 127 / m | 0; B.n[v * 3 + 2] = ds / m * 127 | 0; } else for (let j = 0; j < 3; j++) B.n[v * 3 + j] |= 0; }
  }
  const bufs = { road, pave, kerb, water, ground, conc, stone, rail, wall, shop: shopB, roof, flat: flatR, mark, stuff, sign, fence, hedge, path }; for (const k in bufs) { bufs[k].c = bufs[k].c.length === bufs[k].p.length ? bufs[k].c : []; R[k] = bufs[k].out(); }
  R.trim = [...trimC.values()].map((B) => B.out()).filter(Boolean); R.fine = [...fineC.values()].map((B) => B.out()).filter(Boolean); R.fronts = new Float32Array(fronts); R.trees = new Float32Array(trees); R.lamps = new Float32Array(lamps); R.parked = new Float32Array(parked); R.posts = new Float32Array(signs); R.pumps = new Float32Array(pumps); R.tufts = new Float32Array(tufts); R.walks = walks; { const z = []; for (let i = 0; i < gates.length; i += 4) z.push(gates[i], gates[i + 1]); R.zebra = new Float32Array(z); } R.farm = new Float32Array(farm); R.spots = new Float32Array(spots); R.segs = new Float32Array(segs); return R;
}
/** the walls are sorted into quarters, each with its own ball: only the closest have windows with depth */
export function quarter(R, x0, s0, T, n = 2) {
  const a = R.wall; if (!a || a.cells || a.i.length < 900) return; const I = Uint32Array.from(a.i), P = a.p, L = Array.from({ length: n * n }, () => []), J = a.i;
  for (let i = 0; i < I.length; i += 3) { const A = I[i] * 3, B = I[i + 1] * 3, C = I[i + 2] * 3, u = Math.min(n - 1, Math.max(0, ((P[A] + P[B] + P[C]) / 3 - x0) / T * n | 0)), v = Math.min(n - 1, Math.max(0, (-(P[A + 2] + P[B + 2] + P[C + 2]) / 3 - s0) / T * n | 0)); L[u * n + v].push(I[i], I[i + 1], I[i + 2]); }
  a.cells = []; let o = 0; for (const l of L) { if (!l.length) continue; J.set(l, o); let p = 1e9, q = 1e9, r = 1e9, d = -1e9, e = -1e9, f = -1e9; for (const j of l) { const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2]; if (x < p) p = x; if (x > d) d = x; if (y < q) q = y; if (y > e) e = y; if (z < r) r = z; if (z > f) f = z; } a.cells.push([o, l.length, (p + d) / 2, (q + e) / 2, (r + f) / 2, Math.hypot(d - p, e - q, f - r) / 2]); o += l.length; }
}
/** what a tile looks like from afar: ground, streets, pavements and roofs in one plain piece. avg: the mean colour of each material */
export const LUMP = ['ground', 'road', 'pave', 'roof', 'flat', 'conc'];
export function lump(R, avg) {
  let n = 0, m = 0; for (const k of LUMP) if (R[k]) { n += R[k].p.length / 3; m += R[k].i.length; } if (!n) return; const p = new Float32Array(n * 3), N = new Int8Array(n * 3), c = new Uint8Array(n * 3), I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let o = 0, q = 0;
  for (const k of LUMP) { const a = R[k]; if (!a) continue; const g = avg[k] || [1, 1, 1], z = a.p.length / 3; p.set(a.p, o * 3); N.set(a.n, o * 3); for (let i = 0; i < z; i++) for (let j = 0; j < 3; j++) c[(o + i) * 3 + j] = Math.min(255, (a.c ? a.c[i * 3 + j] : 255) * g[j]); for (let i = 0; i < a.i.length; i++) I[q + i] = a.i[i] + o; o += z; q += a.i.length; }
  R.lump = { p, n: N, c, i: I };
}
export function buffers(R) { const l = []; for (const k in R) { const v = R[k]; if (!v) continue; if (k === 'fine' || k === 'trim') { for (const f of v) for (const j in f) if (f[j] && ArrayBuffer.isView(f[j])) l.push(f[j].buffer); } else if (ArrayBuffer.isView(v)) l.push(v.buffer); else for (const j in v) if (v[j] && ArrayBuffer.isView(v[j])) l.push(v[j].buffer); } return [...new Set(l)]; }
