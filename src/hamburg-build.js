// Hamburg, part one: turns the packed map (assets/hamburg/world.bin, made by tools/hamburg/build.py) into plain
// arrays of vertices. No three.js in here, so it runs in a worker (hamburg-worker.js) and the game never stops
// to build a street. Coordinates: x east, s north in metres; drawn at (x, height, -s).
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export async function inflate(bytes) {
  const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')); return new Uint8Array(await new Response(st).arrayBuffer());
}
export const ROAD_CLASS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'];

/** the whole road network: nodes, edges with their points and heights, and a grid to find them by place */
export class Net {
  constructor(head, bytes) {
    const a = new Int32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 2), nN = head.nodes, nE = head.edges;
    this.names = head.names; this.n = nN; this.NX = new Float32Array(nN); this.NS = new Float32Array(nN); this.NH = new Float32Array(nN);
    for (let i = 0; i < nN; i++) { this.NX[i] = a[i * 2] / 10; this.NS[i] = a[i * 2 + 1] / 10; this.NH[i] = a[nN * 2 + i] / 100; }
    let q = nN * 3, f = q + nE * 8; this.edges = []; this.adj = Array.from({ length: nN }, () => []); this.cell = new Map(); this.sig = new Set(head.signals);
    for (let k = 0; k < nE; k++, q += 8) {
      const A = a[q], B = a[q + 1], fl = a[q + 2], n = a[q + 7] + 2, up = fl >> 7 & 1, X = new Float32Array(n), S = new Float32Array(n), Y = new Float32Array(n), D = new Float32Array(n);
      let px = Math.round(this.NX[A] * 10), ps = Math.round(this.NS[A] * 10); X[0] = this.NX[A]; S[0] = this.NS[A]; Y[0] = this.NH[A]; X[n - 1] = this.NX[B]; S[n - 1] = this.NS[B]; Y[n - 1] = this.NH[B];
      for (let i = 1; i < n - 1; i++) { px += a[f++]; ps += a[f++]; X[i] = px / 10; S[i] = ps / 10; }
      if (up) for (let i = 1; i < n - 1; i++) Y[i] = a[f++] / 100;
      for (let i = 1; i < n; i++) D[i] = D[i - 1] + Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]);
      const e = { id: k, a: A, b: B, cls: fl & 15, one: !!(fl >> 4 & 1), link: !!(fl >> 5 & 1), urban: !!(fl >> 6 & 1), up: !!up, w: a[q + 3] / 10, lanes: a[q + 4], v: a[q + 5] / 3.6, lim: a[q + 5], name: this.names[a[q + 6]], X, S, Y, D, n, len: D[n - 1] };
      this.edges.push(e); this.adj[A].push(k); this.adj[B].push(k);
      for (let i = 1; i < n; i++) { const m = Math.ceil((D[i] - D[i - 1]) / 25); let last = null; for (let t = 0; t <= m; t++) { const key = this._key(X[i - 1] + (X[i] - X[i - 1]) * t / m, S[i - 1] + (S[i] - S[i - 1]) * t / m); if (key === last) continue; last = key; let l = this.cell.get(key); if (!l) this.cell.set(key, (l = [])); if (l[l.length - 1] !== k) l.push(k); } }
    }
  }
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
  at(e, d, o = {}) { d = clamp(d, 0, e.len); let i = 0, j = e.n - 1; while (j - i > 1) { const m = i + j >> 1; if (e.D[m] <= d) i = m; else j = m; } const L = e.D[i + 1] - e.D[i] || 1e-6, t = (d - e.D[i]) / L; o.x = e.X[i] + (e.X[i + 1] - e.X[i]) * t; o.s = e.S[i] + (e.S[i + 1] - e.S[i]) * t; o.h = e.Y[i] + (e.Y[i + 1] - e.Y[i]) * t; o.tx = (e.X[i + 1] - e.X[i]) / L; o.ts = (e.S[i + 1] - e.S[i]) / L; o.i = i; return o; }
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
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.k = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(x, y, s, nx, ny, ns, u, w, c, k) { this.p.push(x, y, -s); this.n.push(nx * 127 | 0, ny * 127 | 0, -ns * 127 | 0); this.u.push(u, w); if (c) this.c.push(c[0], c[1], c[2]); if (k) this.k.push(k[0], k[1], k[2]); return this.p.length / 3 - 1; }
  /** four corners in order round the face */
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  out() { const n = this.count; return n ? { p: new Float32Array(this.p), n: new Int8Array(this.n), u: new Float32Array(this.u), c: this.c.length ? new Uint8Array(this.c) : null, k: this.k.length ? new Float32Array(this.k) : null, i: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) } : null; }
}
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// ground colours: 0 bare/urban, 1 grass, 2 wood, 3 field, 4 meadow, 5 yard, 6 paved, 7 sand, 8 rail, 9 gardens
const GC = [[112, 122, 88], [96, 132, 62], [62, 84, 44], [150, 138, 84], [112, 142, 66], [128, 124, 116], [142, 138, 130], [186, 168, 124], [112, 104, 96], [104, 132, 70]];
const FIELD = [[164, 146, 88], [120, 140, 66], [136, 112, 78], [186, 170, 82], [100, 128, 62]];
// wall tints per style (multiplied with the painted front), and roof colours
const TINT = [[[255, 250, 246], [240, 228, 222]], [[255, 250, 250], [226, 214, 214]], [[255, 253, 246], [250, 240, 214], [238, 226, 206], [226, 232, 236], [246, 222, 204]], [[255, 250, 246], [234, 214, 206], [246, 236, 228]], [[255, 255, 255], [226, 238, 244]], [[255, 252, 244], [240, 234, 220], [232, 236, 232], [248, 232, 208]], [[255, 250, 246], [236, 214, 200], [214, 190, 178]], [[255, 255, 255], [214, 226, 232], [232, 224, 206]], [[255, 252, 244], [238, 228, 208]], [[255, 255, 255]], [[255, 255, 252], [250, 244, 226], [244, 236, 236], [234, 240, 244]], [[255, 255, 255], [236, 230, 220], [222, 228, 232]]];
const ROOFC = [[74, 112, 96], [92, 64, 56], [104, 66, 54], [138, 72, 52], [92, 96, 102], [98, 98, 98], [150, 74, 52], [128, 132, 136], [78, 116, 100], [118, 84, 58], [74, 76, 82], [104, 104, 106]];
const FLOOR = [3.9, 3.6, 3.7, 3.1, 3.6, 2.9, 2.9, 4.5, 4.1, 2.8, 2.9, 3.5], BAY = [3.4, 2.8, 3.1, 3.4, 3.0, 3.6, 3.4, 5, 3.3, 3, 3.6, 3];

/** everything in one 500 m tile. a: the decoded numbers, x0/s0: its corner, low: fewer extras */
export function buildTile(net, a, x0, s0, T, low) {
  let q = 0; const R = {}, cx = (v) => x0 + v / 10, cs = (v) => s0 + v / 10;
  const verts = () => { const n = a[q++], m = a[q++], X = new Float32Array(n), S = new Float32Array(n), I = new Uint32Array(m * 3); let x = 0, s = 0, k = 0; for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; X[i] = cx(x); S[i] = cs(s); } for (let i = 0; i < m * 3; i++) { k += a[q++]; I[i] = k; } return { X, S, I }; };
  const flat = (B, m, y, uv, col) => { const b = B.count; for (let i = 0; i < m.X.length; i++) B.v(m.X[i], y, m.S[i], 0, 1, 0, m.X[i] * uv, m.S[i] * uv, col && (typeof col === 'function' ? col(m.X[i], m.S[i]) : col)); for (let i = 0; i < m.I.length; i += 3) { const A = m.I[i], C = m.I[i + 1], D = m.I[i + 2], up = (m.X[C] - m.X[A]) * (m.S[D] - m.S[A]) - (m.X[D] - m.X[A]) * (m.S[C] - m.S[A]); if (up > 0) B.i.push(b + A, b + C, b + D); else B.i.push(b + A, b + D, b + C); } };
  const segs = [], seg = (ax, as, bx, bs, k) => segs.push(ax, as, bx, bs, k);   // things to hit: 0 building, 1 quay or railing
  /* street, pavement with its kerb, water, land */
  const road = new Buf(), pave = new Buf(), water = new Buf(), ground = new Buf();
  flat(road, verts(), 0, 1 / 7); const pv = verts(); flat(pave, pv, 0.13, 1 / 2.4, [206, 204, 200]);
  { const n = a[q++]; let k = 0; for (let r = 0; r < n; r++) { const m = a[q++]; for (let i = 0; i < m; i++) { const A = k + i, B = k + (i + 1) % m, ax = pv.X[A], as = pv.S[A], bx = pv.X[B], bs = pv.S[B], l = Math.hypot(bx - ax, bs - as);
    const edge = (v, o) => Math.abs(v - o) < 0.06 || Math.abs(v - o - T) < 0.06; if (l < 0.05 || (Math.abs(ax - bx) < 0.02 && edge(ax, x0)) || (Math.abs(as - bs) < 0.02 && edge(as, s0))) continue;
    const nx = (bs - as) / l, ns = -(bx - ax) / l, c = [172, 170, 165], b = pave.count; pave.v(ax, -0.03, as, nx, 0, ns, 0, 0, c); pave.v(bx, -0.03, bs, nx, 0, ns, l / 2.4, 0, c); pave.v(bx, 0.13, bs, nx, 0, ns, l / 2.4, 0.07, c); pave.v(ax, 0.13, as, nx, 0, ns, 0, 0.07, c); pave.quad(b, b + 1, b + 2, b + 3); } k += m; } }
  flat(water, verts(), -2.2, 1 / 16);
  const trees = []; const woods = []; const nc = a[q++];
  for (let k = 0; k < nc; k++) { const c = a[q++], m = verts(); flat(ground, m, 0, 1 / 9, c === 3 ? (x, s) => { const f = FIELD[hash(Math.floor((x * 0.8 + s * 0.6) / 90), Math.floor((s * 0.8 - x * 0.6) / 170)) * 5 | 0]; return f; } : GC[c]);
    if (c === 2) for (let i = 0; i < m.I.length; i += 3) { const A = m.I[i], B = m.I[i + 1], C = m.I[i + 2], ar = Math.abs((m.X[B] - m.X[A]) * (m.S[C] - m.S[A]) - (m.X[C] - m.X[A]) * (m.S[B] - m.S[A])) / 2, n = ar / (low ? 130 : 75) + hash(A, i) | 0; for (let t = 0; t < n; t++) { let u = hash(i * 7 + t, A), v = hash(B + t, i * 3 + 1); if (u + v > 1) { u = 1 - u; v = 1 - v; } woods.push(m.X[A] + (m.X[B] - m.X[A]) * u + (m.X[C] - m.X[A]) * v, m.S[A] + (m.S[B] - m.S[A]) * u + (m.S[C] - m.S[A]) * v); } } }
  /* quay walls and railings */
  const stone = new Buf(), rail = new Buf(); const nl = a[q++];
  for (let k = 0; k < nl; k++) { const kind = a[q++], n = a[q++]; let x = 0, s = 0, px, ps, run = 0; for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; const X = cx(x), S = cs(s);
    if (i && net.blocks((X + px) / 2, (S + ps) / 2)) { px = X; ps = S; continue; }
    if (i) { const l = Math.hypot(X - px, S - ps) || 1, nx = (S - ps) / l, ns = -(X - px) / l, yb = kind ? -1.1 : -2.9, c = kind ? [150, 148, 142] : [146, 118, 100];
      let b = stone.count; stone.v(px, yb, ps, nx, 0, ns, run / 3, yb / 3, c); stone.v(X, yb, S, nx, 0, ns, (run + l) / 3, yb / 3, c); stone.v(X, 0.13, S, nx, 0, ns, (run + l) / 3, 0.04, c); stone.v(px, 0.13, ps, nx, 0, ns, run / 3, 0.04, c); stone.quad(b, b + 1, b + 2, b + 3);
      b = rail.count; rail.v(px, 0.1, ps, nx, 0, ns, run / 2, 0); rail.v(X, 0.1, S, nx, 0, ns, (run + l) / 2, 0); rail.v(X, 1.15, S, nx, 0, ns, (run + l) / 2, 1); rail.v(px, 1.15, ps, nx, 0, ns, run / 2, 1); rail.quad(b, b + 1, b + 2, b + 3); seg(px, ps, X, S, 1); run += l; }
    px = X; ps = S; } }
  /* buildings */
  const wall = new Buf(), roof = new Buf(), nb = a[q++], near = [], pr = {}, through = new Set(), ARCH = 4.8;
  const inStreet = (x, s) => { net.near(x, s, near); let r = false; for (const g of near) { const e = net.edges[g]; net.proj(e, x, s, pr); if (pr.dist < e.w / 2 + 0.7 && pr.h < 2) { through.add(g); r = true; } } return r; };
  const inside = (X, S, x, s) => { let r = false; for (let i = 0, j = X.length - 1; i < X.length; j = i++) if ((S[i] > s) !== (S[j] > s) && x < (X[j] - X[i]) * (s - S[i]) / (S[j] - S[i]) + X[i]) r = !r; return r; };
  /** the way through a building: walls left and right and a ceiling */
  const passage = (e, X, S) => { const m = Math.max(1, Math.ceil(e.len / 1.5)), w = e.w / 2 + 0.7, c = [168, 160, 150], dark = [96, 92, 88]; let p = null;
    for (let t = 0; t <= m; t++) { const o = net.at(e, e.len * t / m), z = o.h < 2 && inside(X, S, o.x, o.s) ? { x: o.x, s: o.s, tx: o.tx, ts: o.ts } : null;
      if (p && z) { let b; const at = (v, g) => [v.x + v.ts * w * g, v.s - v.tx * w * g];
        for (const g of [-1, 1]) { const A = at(p, g), B = at(z, g); if (net.blocks((A[0] + B[0]) / 2, (A[1] + B[1]) / 2) || !inside(X, S, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) continue; const nx = -p.ts * g, ns = p.tx * g; b = stone.count; stone.v(A[0], 0, A[1], nx, 0, ns, t / 2, 0, c); stone.v(B[0], 0, B[1], nx, 0, ns, (t + 1) / 2, 0, c); stone.v(B[0], ARCH, B[1], nx, 0, ns, (t + 1) / 2, 1.6, c); stone.v(A[0], ARCH, A[1], nx, 0, ns, t / 2, 1.6, c); if (g > 0) stone.i.push(b, b + 2, b + 1, b, b + 3, b + 2); else stone.quad(b, b + 1, b + 2, b + 3); seg(A[0], A[1], B[0], B[1], 0); }
        const A = at(p, -1), B = at(p, 1), C = at(z, 1), D = at(z, -1); b = stone.count; for (const v of [A, B, C, D]) stone.v(v[0], ARCH, v[1], 0, -1, 0, v[0] / 3, v[1] / 3, dark); stone.quad(b, b + 1, b + 2, b + 3); stone.i.push(b, b + 2, b + 1, b, b + 3, b + 2); }
      p = z; } };
  for (let k = 0; k < nb; k++) {
    const n = a[q++], h = a[q++] / 10, fl = a[q++], st = fl & 15; let rf = fl >> 4 & 7; const shop = fl >> 7 & 1, arch = fl >> 8 & 1, X = [], S = []; let x = 0, s = 0, mx = 0, ms = 0;
    for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; X.push(cx(x)); S.push(cs(s)); mx += X[i] / n; ms += S[i] / n; }
    const id = hash(mx * 10, ms * 10), tl = TINT[st], tint = tl[id * tl.length | 0], rc = ROOFC[st], rk = 0.86 + 0.28 * hash(ms * 7, mx * 3), rcol = rc.map((v) => clamp(v * rk, 0, 255)), top = rf === 3 ? Math.max(3, h - 2.6) : h, floors = Math.max(1, Math.round(top / FLOOR[st]));
    through.clear();
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(X[j] - X[i], S[j] - S[i]); if (l < 0.05) continue; const nx = (S[j] - S[i]) / l, ns = -(X[j] - X[i]) / l, bays = l < 1.6 ? 0 : Math.max(1, Math.round(l / BAY[st])), kk = [st, id * 97 | 0, bays ? shop : 2];
      const part = (t0, t1, y0) => { if (t1 - t0 < 0.002) return; const c = wall.count, xa = X[i] + (X[j] - X[i]) * t0, sa = S[i] + (S[j] - S[i]) * t0, xb = X[i] + (X[j] - X[i]) * t1, sb = S[i] + (S[j] - S[i]) * t1, w0 = y0 > 0 ? y0 / top * floors : 0;
        wall.v(xa, y0, sa, nx, 0, ns, bays * t0, w0, tint, kk); wall.v(xb, y0, sb, nx, 0, ns, bays * t1, w0, tint, kk); wall.v(xb, top, sb, nx, 0, ns, bays * t1, floors, tint, kk); wall.v(xa, top, sa, nx, 0, ns, bays * t0, floors, tint, kk); wall.quad(c, c + 1, c + 2, c + 3); if (y0 < 0) seg(xa, sa, xb, sb, 0); };
      if (!arch) { part(0, 1, -0.1); continue; }
      const m = Math.max(1, Math.ceil(l / 0.6)); let t0 = 0, was = null;   // an archway exactly where the street runs through, the front goes on above it
      for (let t = 0; t <= m; t++) { const open = inStreet(X[i] + (X[j] - X[i]) * (t + 0.5) / m, S[i] + (S[j] - S[i]) * (t + 0.5) / m); if (t === m || (was !== null && open !== was)) { part(t0, t / m, was ? ARCH : -0.1); t0 = t / m; } was = open; } }
    if (arch) for (const g of through) passage(net.edges[g], X, S);
    // roof
    const face = (pts, col) => { const [A, B, C] = pts, ux = B[0] - A[0], uy = B[1] - A[1], uz = A[2] - B[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = A[2] - C[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const m = Math.hypot(nx, ny, nz) || 1, f = ny < 0 ? -1 : 1; nx *= f / m; ny *= f / m; nz *= f / m; const b = roof.count, L = Math.hypot(ux, uz) || 1;
      for (const p of pts) { const al = ((p[0] - A[0]) * ux + (A[2] - p[2]) * uz) / L, up = Math.hypot(p[0] - A[0] - ux / L * al, p[1] - A[1], A[2] - p[2] - uz / L * al); roof.v(p[0], p[1], p[2], nx, ny, -nz, al / 2, up / 2, col); } for (let i = 1; i < pts.length - 1; i++) f > 0 ? roof.i.push(b, b + i, b + i + 1) : roof.i.push(b, b + i + 1, b + i); };
    if (rf === 1 || rf === 2) {   // gable or hip over the longest wall's direction
      let L = 0, tx = 1, ts = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(X[j] - X[i], S[j] - S[i]); if (l > L) { L = l; tx = (X[j] - X[i]) / l; ts = (S[j] - S[i]) / l; } }
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, ar = 0; for (let i = 0; i < n; i++) { const u = X[i] * tx + S[i] * ts, v = X[i] * -ts + S[i] * tx, j = (i + 1) % n; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); ar += (X[i] * S[j] - X[j] * S[i]) / 2; }
      if (ar / ((u1 - u0) * (v1 - v0)) < 0.68 || v1 - v0 > 24) rf = 0;
      else { if (v1 - v0 > u1 - u0) { [tx, ts] = [-ts, tx]; [u0, u1, v0, v1] = [v0, v1, -u1, -u0]; }
        const W = v1 - v0, rise = clamp(W * (st === 9 ? 0.55 : st === 7 ? 0.14 : 0.4), 0.8, 7.5), o = 0.45, vm = (v0 + v1) / 2, dh = rise * o / (W / 2), P = (u, y, v) => [u * tx - v * ts, y, u * ts + v * tx], hip = rf === 2 ? Math.min(W / 2, (u1 - u0) / 2 - 0.2) : 0;
        const a1 = P(u0 - o, h - dh, v0 - o), b1 = P(u1 + o, h - dh, v0 - o), c1 = P(u1 + o, h - dh, v1 + o), d1 = P(u0 - o, h - dh, v1 + o), r0 = P(u0 - (hip ? -hip : o), h + rise, vm), r1 = P(u1 + (hip ? -hip : o), h + rise, vm);
        face([a1, b1, r1, r0], rcol); face([c1, d1, r0, r1], rcol);
        if (!low && st !== 7 && u1 - u0 > 7 && id > 0.25) { const cu = u0 + (u1 - u0) * (0.25 + 0.5 * id), cv = vm + (id > 0.6 ? 0.9 : -0.9), q = P(cu, 0, cv); box(roof, q[0], q[2], 0.35, 0.5, h + rise * 0.55, h + rise + 0.9, [118, 74, 60], tx, ts); }
        if (!low && rise > 2.2 && u1 - u0 > 9 && id < 0.7 && st !== 9) for (const sg of [-1, 1]) { const n2 = Math.max(1, Math.floor((u1 - u0) / 7)); for (let k2 = 0; k2 < n2; k2++) { const cu = u0 + (u1 - u0) * (k2 + 0.5) / n2, v = vm + sg * (W / 2 - 1.1), y0 = h + rise * 1.1 / (W / 2) - 0.1, q = P(cu, 0, v), b = wall.count, w2 = 0.85, y1 = y0 + 1.35; if (y1 > h + rise - 0.2) continue; const kk = [st, id * 97 | 0, 0], nx = -ts * sg, ns = tx * sg, A = P(cu - w2 * sg, 0, v), B2 = P(cu + w2 * sg, 0, v); void q; wall.v(A[0], y0, A[2], nx, 0, ns, 1, 1.12, tint, kk); wall.v(B2[0], y0, B2[2], nx, 0, ns, 2, 1.12, tint, kk); wall.v(B2[0], y1, B2[2], nx, 0, ns, 2, 1.95, tint, kk); wall.v(A[0], y1, A[2], nx, 0, ns, 1, 1.95, tint, kk); wall.i.push(b, b + 2, b + 1, b, b + 3, b + 2);
          const depth = Math.min(W / 2 - 1.1, 1.35 / (rise / (W / 2)) + 0.2), T0 = P(cu - w2 - 0.12, y1, v + sg * 0.2), T1 = P(cu + w2 + 0.12, y1, v + sg * 0.2), T2 = P(cu + w2 + 0.12, y1 + 0.12, v - sg * depth), T3 = P(cu - w2 - 0.12, y1 + 0.12, v - sg * depth); face([T0, T1, T2, T3], rcol); for (const e of [-w2, w2]) { const c0 = P(cu + e, y0, v), c1 = P(cu + e, y1, v), c2 = P(cu + e, y1 + 0.1, v - sg * depth); face([c0, c1, c2], rcol); } } }
        if (hip) { face([b1, c1, r1], rcol); face([d1, a1, r0], rcol); }
        else for (const [ue, sg] of [[u0, -1], [u1, 1]]) { const e = [P(ue, h, v0), P(ue, h, v1), P(ue, h + rise, vm)], b = wall.count, kk = [st, id * 97 | 0, 2]; for (const p of e) wall.v(p[0], p[1], p[2], tx * sg, 0, ts * sg, 0, 0, tint, kk); if (sg > 0) wall.i.push(b, b + 1, b + 2); else wall.i.push(b + 1, b, b + 2); } }
    }
    if (rf === 0 || rf === 3) {
      let RX = X, RS = S, y = h, ok = rf === 3;
      if (rf === 3) {   // steep mansard: the outline moved in, tiles on the slope, flat on top
        const inX = [], inS = []; for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, j = (i + 1) % n; let ax = X[i] - X[p], as = S[i] - S[p], bx = X[j] - X[i], bs = S[j] - S[i]; const la = Math.hypot(ax, as) || 1, lb = Math.hypot(bx, bs) || 1; ax /= la; as /= la; bx /= lb; bs /= lb; let nx = -as - bs, ns = ax + bx; const m = Math.hypot(nx, ns); if (m < 0.2) { ok = false; break; } nx /= m; ns /= m; const c = Math.max(0.45, nx * -as + ns * ax), d = 1.5 / c; inX.push(X[i] + nx * d); inS.push(S[i] + ns * d); }
        if (ok) for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((inX[j] - inX[i]) * (X[j] - X[i]) + (inS[j] - inS[i]) * (S[j] - S[i]) <= 0) { ok = false; break; } }
        if (ok) { for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([[X[i], top, S[i]], [X[j], top, S[j]], [inX[j], h, inS[j]], [inX[i], h, inS[i]]], rcol); } RX = inX; RS = inS; } else y = top; }
      const b = roof.count, g = ok || st === 7 ? rcol.map((v) => v * 0.9) : [104 * rk, 102 * rk, 98 * rk]; for (let i = 0; i < n; i++) roof.v(RX[i], y, RS[i], 0, 1, 0, RX[i] / 6, RS[i] / 6, g); for (const t of ears(RX, RS)) roof.i.push(b + t);
      if (!low && h > 11 && n < 9 && id > 0.3) box(roof, mx, ms, 1.4 + id * 1.6, 1.8, y, y + 2.3, [120, 118, 114], 0, 1, true);
    }
  }
  /* mapped trees, railway lines */
  { const n = a[q++]; let x = 0, s = 0; for (let i = 0; i < n; i++) { x += a[q++]; s += a[q++]; const z = hash(x, s); if (low && z > 0.6) continue; trees.push(cx(x), cs(s), 0.75 + 0.55 * z, z * 997 % 4 | 0); } }
  for (let i = 0; i < woods.length; i += 2) trees.push(woods[i], woods[i + 1], 0.8 + 0.6 * hash(i, woods[i]), hash(woods[i + 1], i) * 5 | 0);
  { const n = a[q++]; for (let k = 0; k < n; k++) { const lev = a[q++], m = a[q++], X = [], S = []; let x = 0, s = 0; for (let i = 0; i < m; i++) { x += a[q++]; s += a[q++]; X.push(cx(x)); S.push(cs(s)); }
    const y = lev ? 6.2 : 0.2; strip(ground, X, S, -1.7, 1.7, y, [108, 100, 92], 1 / 9); for (const o of [-0.75, 0.75]) strip(stone, X, S, o - 0.05, o + 0.05, y + 0.12, [170, 166, 160], 1 / 3);
    if (lev) { side(stone, X, S, -1.75, y, y - 1.2, [148, 132, 118], -1); side(stone, X, S, 1.75, y, y - 1.2, [148, 132, 118], 1); let g = 9; for (let i = 1; i < m; i++) { g += Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]); if (g > 16) { g = 0; box(stone, X[i], S[i], 0.5, 0.5, 0, y - 1.1, [140, 124, 110], 0, 1); } } } } }
  function strip(B, X, S, o0, o1, y, c, uv) { let l = 0; for (let i = 0; i < X.length; i++) { const p = Math.max(0, i - 1), j = Math.min(X.length - 1, i + 1), dx = X[j] - X[p], ds = S[j] - S[p], m = Math.hypot(dx, ds) || 1; if (i) l += Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]); const Y = typeof y === 'number' ? y : y[i]; for (const o of [o0, o1]) B.v(X[i] + ds / m * o, Y, S[i] - dx / m * o, 0, 1, 0, o * uv, l * uv, c); if (i) { const b = B.count; B.i.push(b - 4, b - 3, b - 2, b - 3, b - 1, b - 2); } } }
  function side(B, X, S, o, y1, y0, c, sg) { let l = 0; for (let i = 0; i < X.length; i++) { const p = Math.max(0, i - 1), j = Math.min(X.length - 1, i + 1), dx = X[j] - X[p], ds = S[j] - S[p], m = Math.hypot(dx, ds) || 1, nx = ds / m * sg, ns = -dx / m * sg; if (i) l += Math.hypot(X[i] - X[i - 1], S[i] - S[i - 1]); const a1 = typeof y1 === 'number' ? y1 : y1[i], a0 = typeof y0 === 'number' ? y0 : y0[i]; B.v(X[i] + ds / m * o, a0, S[i] - dx / m * o, nx, 0, ns, l / 3, a0 / 3, c); B.v(X[i] + ds / m * o, a1, S[i] - dx / m * o, nx, 0, ns, l / 3, a1 / 3, c); if (i) { const b = B.count; if (sg < 0) B.i.push(b - 4, b - 3, b - 2, b - 3, b - 1, b - 2); else B.i.push(b - 4, b - 2, b - 3, b - 3, b - 2, b - 1); } } }
  function box(B, x, s, hw, hl, y0, y1, c, tx, ts, lid = false) { const P = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([u, v]) => [x + u * ts + v * tx, s - u * tx + v * ts]); for (let i = 0; i < 4; i++) { const A = P[i], C = P[(i + 1) % 4], l = Math.hypot(C[0] - A[0], C[1] - A[1]), nx = (C[1] - A[1]) / l, ns = -(C[0] - A[0]) / l, b = B.count; B.v(A[0], y0, A[1], nx, 0, ns, 0, y0 / 3, c); B.v(C[0], y0, C[1], nx, 0, ns, l / 3, y0 / 3, c); B.v(C[0], y1, C[1], nx, 0, ns, l / 3, y1 / 3, c); B.v(A[0], y1, A[1], nx, 0, ns, 0, y1 / 3, c); B.quad(b, b + 1, b + 2, b + 3); } if (lid || B === roof) { const b = B.count; for (const p of P) B.v(p[0], y1, p[1], 0, 1, 0, 0, 0, c); B.quad(b, b + 1, b + 2, b + 3); } }
  /* what belongs to the streets themselves: bridges and ramps, lines, lamps, parked cars */
  const mark = new Buf(), lamps = [], parked = [], signs = [], nodes = new Set(), o = {}, W8 = [212, 212, 206];
  for (const e of net.edges) {
    const mi = net.at(e, e.len / 2, o); if (mi.x < x0 || mi.x >= x0 + T || mi.s < s0 || mi.s >= s0 + T) continue;
    if (e.up) { nodes.add(e.a); nodes.add(e.b); const hw = e.w / 2 + 0.6; let i = 0; while (i < e.n) { if (e.Y[i] <= 0) { i++; continue; } let j = i; while (j < e.n - 1 && e.Y[j + 1] > 0) j++; const f = Math.max(0, i - 1), l = Math.min(e.n - 1, j + 1), X = [...e.X.slice(f, l + 1)], S = [...e.S.slice(f, l + 1)], Y = [...e.Y.slice(f, l + 1)], high = Y.map((y) => y > 4.4);
      strip(road, X, S, -hw, hw, Y.map((y) => y + 0.015), null, 1 / 7);
      for (const sg of [-1, 1]) {
        side(stone, X, S, sg * hw, Y.map((y) => y + 0.02), Y.map((y, t) => (high[t] || high[t - 1] || high[t + 1] ? y - 1.3 : -0.05)), [158, 154, 146], sg);
        for (let t = 0; t < X.length - 1; t++) { if (Y[t] < 0.9 && Y[t + 1] < 0.9) continue; const dx = X[t + 1] - X[t], ds = S[t + 1] - S[t], m = Math.hypot(dx, ds) || 1, rx = ds / m * (hw - 0.15) * sg, rs = -dx / m * (hw - 0.15) * sg, mx = (X[t] + X[t + 1]) / 2 + rx, ms = (S[t] + S[t + 1]) / 2 + rs; net.near(mx, ms, near);
          if (near.some((k) => k !== e.id && net.edges[k].up && net.proj(net.edges[k], mx, ms, pr).dist < net.edges[k].w / 2 + 0.5 && Math.abs(pr.h - (Y[t] + Y[t + 1]) / 2) < 1.5)) continue;
          const b = rail.count; rail.v(X[t] + rx, Y[t], S[t] + rs, sg * ds / m, 0, -sg * dx / m, 0, 0); rail.v(X[t + 1] + rx, Y[t + 1], S[t + 1] + rs, sg * ds / m, 0, -sg * dx / m, m / 2, 0); rail.v(X[t + 1] + rx, Y[t + 1] + 1, S[t + 1] + rs, sg * ds / m, 0, -sg * dx / m, m / 2, 1); rail.v(X[t] + rx, Y[t] + 1, S[t] + rs, sg * ds / m, 0, -sg * dx / m, 0, 1); rail.quad(b, b + 1, b + 2, b + 3); } }
      let since = 20; for (let t = 0; t < X.length - 1; t++) if (high[t] && high[t + 1]) { const mx = (X[t] + X[t + 1]) / 2, ms = (S[t] + S[t + 1]) / 2, dx = X[t + 1] - X[t], ds = S[t + 1] - S[t], m = Math.hypot(dx, ds) || 1; since += m; if (since < (Y[t] > 14 ? 52 : 26)) continue; since = 0; net.near(mx, ms, near); if (near.some((k) => k !== e.id && net.proj(net.edges[k], mx, ms, pr).dist < net.edges[k].w / 2 + 1.5 && pr.h < Y[t] - 2)) continue; box(stone, mx, ms, Math.min(hw * 0.7, 4), 0.7, -3, (Y[t] + Y[t + 1]) / 2 - 1.2, [150, 146, 138], dx / m, ds / m); }
      i = j + 1; } }
    const t0 = net.trim(e, e.a), t1 = e.len - net.trim(e, e.b), urban = e.urban; if (t1 - t0 < 4) continue;
    const line = (off, from, to, w) => { const st = Math.max(1, Math.ceil((to - from) / 9)); let px, ps, ph; for (let k = 0; k <= st; k++) { net.at(e, from + (to - from) * k / st, o); const X = o.x + o.ts * off, S = o.s - o.tx * off; if (k) { const b = mark.count, l = Math.hypot(X - px, S - ps) || 1, rx = (S - ps) / l * w / 2, rs = -(X - px) / l * w / 2; mark.v(px - rx, ph, ps - rs, 0, 1, 0, 0, 0, W8); mark.v(px + rx, ph, ps + rs, 0, 1, 0, 0, 0, W8); mark.v(X + rx, o.h + 0.03, S + rs, 0, 1, 0, 0, 0, W8); mark.v(X - rx, o.h + 0.03, S - rs, 0, 1, 0, 0, 0, W8); mark.quad(b, b + 1, b + 2, b + 3); } px = X; ps = S; ph = o.h + 0.03; } };
    const dash = (off, on, gap) => { for (let d = t0 + 1; d + on < t1; d += on + gap) line(off, d, d + on, 0.13); };
    const fast = e.cls < 2, nl = Math.max(1, e.lanes);
    if (e.one) { if (nl > 1) for (let k = 1; k < nl; k++) dash(-e.w / 2 + (fast ? 0.6 : 0.2) + (e.w - (fast ? 1.2 : 0.4)) * k / nl, fast ? 6 : 3, fast ? 12 : 6); }
    else if (e.cls < 5 || (!urban && e.cls === 6)) { if (nl > 1 && e.w > 10) { line(0, t0, t1, 0.14); for (const sg of [-1, 1]) dash(sg * e.w / 4, 3, 6); } else dash(0, urban ? 3 : 4, urban ? 6 : 8); }
    if (fast || (!urban && e.cls < 5)) for (const sg of [-1, 1]) line(sg * (e.w / 2 - 0.35), t0, t1, 0.16);
    // stop lines where the street meets a bigger one or a traffic light
    for (const [node, end] of [[e.b, 1], [e.a, 0]]) { if (net.deg(node) < 3 || (e.one && !end)) continue; const big = net.adj[node].some((k) => net.edges[k].cls < e.cls && !net.edges[k].link); if (!(net.sig.has(node) || big) || fast) continue;
      const sg = end ? 1 : -1; if (urban && net.sig.has(node) && t1 - t0 > 14) for (const q of [0.5, 3.2]) { net.at(e, end ? t1 - q + 0.4 : t0 + q - 0.4, o); const y = o.h + 0.03; for (let u = -e.w / 2 + 0.3; u < e.w / 2 - 0.4; u += 0.8) { const b = mark.count; for (const [a, v] of [[u, -0.07], [u + 0.45, -0.07], [u + 0.45, 0.07], [u, 0.07]]) mark.v(o.x + o.ts * a + o.tx * v, y, o.s - o.tx * a + o.ts * v, 0, 1, 0, 0, 0, W8); mark.quad(b, b + 1, b + 2, b + 3); } }
      const back = urban && net.sig.has(node) && t1 - t0 > 14 ? 4 : 0; net.at(e, end ? t1 - back : t0 + back, o); const  r0 = e.one ? -e.w / 2 + 0.2 : 0.15 * sg, r1 = sg * (e.w / 2 - 0.2), b = mark.count, y = o.h + 0.03, P = (u, v) => mark.v(o.x + o.ts * u + o.tx * v, y, o.s - o.tx * u + o.ts * v, 0, 1, 0, 0, 0, W8); const lo = Math.min(r0, r1), hi = Math.max(r0, r1); P(lo, -0.2); P(hi, -0.2); P(hi, 0.2); P(lo, 0.2); mark.quad(b, b + 1, b + 2, b + 3); }
    if (urban) { let sd = hash(e.id, 3) < 0.5 ? -1 : 1; for (let d = t0 + 6; d < t1; d += 34) { net.at(e, d, o); if (o.h < 0.05) lamps.push(o.x + o.ts * sd * (e.w / 2 + 0.55), o.s - o.tx * sd * (e.w / 2 + 0.55), Math.atan2(o.ts * -sd, -o.tx * -sd)); if (e.cls > 4) sd = sd; else sd = -sd; }
      if (e.cls >= 4 && e.cls !== 6 && e.len > 30) for (const sg of [-1, 1]) for (let d = t0 + 7; d < t1 - 7; d += 6.4) { const z = hash(e.id * 2 + sg, d * 10); if (z > (low ? 0.3 : 0.52)) continue; net.at(e, d - 5, o); const h0 = Math.atan2(o.tx, o.ts); net.at(e, d + 5, o); const dh = Math.atan2(o.tx, o.ts) - h0; if (Math.cos(dh) < 0.985) continue; net.at(e, d, o); if (o.h > 0.02) continue; const lat = sg * (e.w / 2 + 0.55), X = o.x + o.ts * lat, S = o.s - o.tx * lat; net.near(X, S, near); if (near.some((k) => k !== e.id && net.proj(net.edges[k], X, S, pr).dist < net.edges[k].w / 2 + 3)) continue; parked.push(X, S, Math.atan2(o.tx, o.ts) + (e.one || sg > 0 ? 0 : Math.PI), z * 7919 % 1); } }
    else if (!fast && e.cls < 7) for (let d = t0 + 20; d < t1; d += 50) for (const sg of [-1, 1]) { net.at(e, d, o); if (o.h < 0.05) signs.push(o.x + o.ts * sg * (e.w / 2 + 1), o.s - o.tx * sg * (e.w / 2 + 1)); }
  }
  for (const n of nodes) { const y = net.NH[n]; if (y <= 0.02) continue; let w = 0; for (const k of net.adj[n]) w = Math.max(w, net.edges[k].w / 2 + 0.55); const b = road.count, x = net.NX[n], s = net.NS[n]; road.v(x, y + 0.01, s, 0, 1, 0, x / 7, s / 7); for (let k = 0; k <= 12; k++) { const an = k / 12 * Math.PI * 2, X = x + Math.cos(an) * w, S = s + Math.sin(an) * w; road.v(X, y + 0.01, S, 0, 1, 0, X / 7, S / 7); if (k) road.i.push(b, b + k, b + k + 1); } }
  const bufs = { road, pave, water, ground, stone, rail, wall, roof, mark }; for (const k in bufs) { bufs[k].c = bufs[k].c.length === bufs[k].p.length ? bufs[k].c : []; R[k] = bufs[k].out(); }
  R.trees = new Float32Array(trees); R.lamps = new Float32Array(lamps); R.parked = new Float32Array(parked); R.posts = new Float32Array(signs); R.segs = new Float32Array(segs); return R;
}
export function buffers(R) { const l = []; for (const k in R) { const v = R[k]; if (!v) continue; if (ArrayBuffer.isView(v)) l.push(v.buffer); else for (const j in v) if (v[j] && ArrayBuffer.isView(v[j])) l.push(v[j].buffer); } return [...new Set(l)]; }
