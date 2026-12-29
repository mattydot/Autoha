// The modern half of the city, made up on top of the real map: business districts with towers, squares with a
// shopping centre each, light boards and back alleys. Runs in the worker with the rest of the tile builder; no three.js.
import { hash } from './hamburg-facade.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// where it is dense and bright: middle, radius, how tall (1 = towers of about 90 m), how much neon
const ZONES = [[900, 100, 900, 0.8, 0.8], [1750, -500, 1000, 1.1, 0.7], [400, -1250, 800, 0.7, 0.55], [-2300, 0, 900, 0.45, 1.2], [-3750, 60, 650, 0.45, 0.7], [1600, 5000, 900, 0.8, 0.4], [4900, 2000, 750, 0.5, 0.6], [-700, -10250, 700, 0.5, 0.6], [3250, 3500, 700, 0.5, 0.5], [-1100, 1650, 600, 0.35, 0.5]];
const ZO = { w: 0, tall: 0, neon: 0 };
/** how much business district a place is: w 0..1, tall, neon */
export function zone(x, s) { ZO.w = ZO.tall = ZO.neon = 0; for (const [a, b, r, t, n] of ZONES) { const w = clamp(1.6 - 1.6 * Math.hypot(x - a, s - b) / r, 0, 1); if (w > ZO.w) { ZO.w = w; ZO.tall = t * w; ZO.neon = n * w; } } return ZO; }

/** what an ordinary house turns into. A: ground area, fill: how much of its box it fills, thin: the narrow side */
export function remake(st, h, n, A, fill, thin, x, s) {
  if (st === 0 || st === 7 || st === 8 || st === 9 || st === 12 || st === 6 || h < 7.5) return null; const z = zone(x, s), q = hash(x * 3.1, s * 2.7), q2 = hash(s * 5.3, x * 1.9), old = Math.hypot(x + 60, s) < 420;
  if (!old && z.tall > 0.12 && fill > 0.8 && thin > 17 && A > 420 && A < 4200 && n < 14 && q < 0.2 + 0.4 * z.tall) return { st: q2 < 0.55 ? 13 : q2 < 0.85 ? 14 : 4, h: Math.min(h, 9 + 6 * q2), tower: clamp(26 + 78 * z.tall * (0.35 + 0.65 * hash(x, s * 7)), 28, 104) };
  const p = old ? 0.12 : 0.2 + 0.42 * z.w; if (q > 1 - p && h > 8.5) return { st: q2 < 0.62 ? 15 : q2 < 0.8 ? 13 : 14, h: h * (1 + 0.5 * z.w * q2), rf: 0 };
  return null;
}

// empty lots of the real map with room for a square: x, s, name (number in the board sheet)
export const SQUARES = [[352, -120, 0, 1], [984, 80, 0], [136, -856, 1], [1104, -1392, 2], [-2800, 0, 3], [-3628, 332, 0], [-2640, 200, 3], [1588, 4820, 2], [4808, 1868, 1], [3480, 3140, 2], [-1056, 1504, 0], [-196, -10208, 3], [-832, 1408, 1, 1]];
export const SQR = 34;
export const inSquare = (x, s, m = 0) => SQUARES.some((q) => Math.abs(q[0] - x) < 60 && Math.hypot(q[0] - x, q[1] - s) < SQR + m);

/** one square: paving, fountain, screens, kiosks, trees and people, and behind it a shopping centre with a tower */
export function plaza(c, q) {
  const { net, low, pave, stuff, stone, box, tube, ad, trees, lamps, spots, seg, house, flat } = c, [cx, cs, no, open] = q, P = {}; let best = 1e9, fx = 0, fs = 1;
  for (const k of net.near(cx, cs, [])) { const e = net.edges[k]; if (e.cls < 2 || e.link) continue; net.proj(e, cx, cs, P); if (P.dist < best) { best = P.dist; const o = net.at(e, P.d, {}); const l = Math.hypot(o.x - cx, o.s - cs) || 1; fx = (o.x - cx) / l; fs = (o.s - cs) / l; } }
  const at = (u, v) => [cx + fs * u + fx * v, cs - fx * u + fs * v], put = (B, u, v, w, d, y0, y1, col, lid = true) => { const [x, s] = at(u, v); box(B, x, s, w / 2, d / 2, y0, y1, col, fx, fs, lid); };
  const block = (u, v, w, d) => { const A = at(u - w / 2, v - d / 2), B = at(u + w / 2, v - d / 2), C = at(u + w / 2, v + d / 2), D = at(u - w / 2, v + d / 2); seg(...A, ...B, 2); seg(...B, ...C, 2); seg(...C, ...D, 2); seg(...D, ...A, 2); };
  // paving in rings of pale and dark stone
  { const N = low ? 28 : 44, rings = [0, 6, 7, 14, 15, 23, 24, 32, SQR], cols = [[206, 200, 190], [92, 94, 98], [196, 190, 180], [92, 94, 98], [204, 198, 188], [92, 94, 98], [188, 184, 176], [150, 148, 144]]; for (let k = 0; k < rings.length - 1; k++) { const b = pave.count, y1 = k === rings.length - 2 ? 0.05 : 0.17; for (let i = 0; i <= N; i++) { const a = i / N * 6.28318, X = Math.cos(a), Z = Math.sin(a); for (const [r, y] of [[rings[k], 0.26], [rings[k + 1], y1 > 0.1 ? 0.26 : y1]]) pave.v(cx + X * r, y, cs + Z * r, 0, 1, 0, (cx + X * r) / 3, (cs + Z * r) / 3, cols[k]); if (i) { const j = b + i * 2; pave.i.push(j - 2, j - 1, j + 1, j - 2, j + 1, j); } } } }
  // the shopping centre: glass front to the square, a tower on one end
  if (!open) { const rect = (u0, u1, v0, v1) => { const L = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]; return [L.map((p) => p[0]), L.map((p) => p[1])]; }, H = 15 + 4 * hash(cx, cs), sg = hash(cs, cx) < 0.5 ? -1 : 1, z = zone(cx, cs), Ht = 34 + 62 * Math.max(0.35, z.tall); let b = 0; const [X, S] = rect(-22, 22, -26, -8); for (let i = 0; i < 4; i++) b = Math.max(b, net.H(X[i], S[i]));
    house(X, S, { st: 13, base: b, top: H, cat: 1, id: hash(cx * 2, cs) }); flat(X, S, b + H, [150, 150, 148]);
    const [X2, S2] = rect(sg > 0 ? 4 : -20, sg > 0 ? 20 : -4, -25, -10); house(X2, S2, { st: hash(cx, no) < 0.6 ? 13 : 14, base: b + H, top: Ht - H, cat: 0, id: hash(cs * 3, cx), up: 1 }); flat(X2, S2, b + Ht, [120, 122, 126]);
    const [X3, S3] = rect(sg > 0 ? 7 : -17, sg > 0 ? 17 : -7, -22, -13); house(X3, S3, { st: 13, base: b + Ht, top: 7.2, cat: 0, id: 0.3, up: 1 }); flat(X3, S3, b + Ht + 7.2, [90, 92, 96]);
    const g = b - net.H(cx, cs), front = (u, w, h, y, id, anim, o = 0.35) => { const [x, s] = at(u, -8 + o); box(stuff, ...at(u, -8 + o / 2 - 0.05), w / 2 + 0.25, o / 2, y - 0.25 + b - net.H(...at(u, -8 + o / 2)), y + h + 0.25 + b - net.H(...at(u, -8 + o / 2)), [28, 30, 34], fx, fs, true); ad(x + fx * 0.03, s + fs * 0.03, -fs, fx, w, h, b + y, id, anim); };
    front(-sg * 11, 14, 7, 6.4, 3 + no, 1); front(sg * 11.5, 11, 5.5, 5.2, 12 + no, 0);
    // a glass roof over the entrance
    put(stuff, 0, -5.4, 16, 4.6, 4.5 + g, 4.75 + g, [226, 228, 230]); for (const u of [-7.4, 7.4]) put(stuff, u, -3.5, 0.3, 0.3, 0, 4.5 + g, [70, 74, 78]); }
  // screen column in the middle
  { const v = open ? 0 : 11, y = net.H(...at(0, v)); put(stuff, 0, v, 2.2, 2.2, 0.17, 0.75, [176, 172, 164]); put(stuff, 0, v, 1, 1, 0.75, 4.4, [36, 38, 42]); put(stuff, 0, v, 6.2, 6.2, 4.4, 8.4, [24, 26, 30]); put(stuff, 0, v, 6.6, 6.6, 8.4, 8.7, [60, 64, 68]); for (const [n1, n2] of [[fx, fs], [-fx, -fs], [fs, -fx], [-fs, fx]]) { const [x, s] = at(0, v); ad(x + n1 * 3.14, s + n2 * 3.14, -n2, n1, 6, 3, y + 4.9, (no * 3 + (n1 > 0 ? 1 : 5)) % 12, 1); } block(0, v, 2.2, 2.2); }
  // fountain
  { const [x, s] = at(-17, 12); tube(stone, x, s, 4.4, 0.1, 0.62, [184, 178, 166], 16); tube(stuff, x, s, 4, 0.5, 0.64, [58, 104, 122], 16); for (let i = 0; i < 7; i++) { const a = i / 6 * 6.283, r = i === 6 ? 0 : 2.4; tube(stuff, x + Math.cos(a) * r, s + Math.sin(a) * r, 0.05, 0.6, i === 6 ? 3.4 : 1.9, [214, 230, 238], 5, 0.16); } block(-17, 12, 6.4, 6.4); }
  // food trucks and kiosks with awnings
  [[15, 4, [196, 58, 44]], [19, 11, [40, 110, 124]], [16, 18, [228, 176, 52]]].forEach(([u, v, col], i) => { const y = 0.17; put(stuff, u, v, 2.4, 4.8, y + 0.5, y + 2.9, col); put(stuff, u, v, 2.2, 4.4, y + 0.3, y + 0.5, [34, 36, 38]); put(stuff, u, v, 2.44, 4.84, y + 1.02, y + 1.16, [240, 236, 226], false); put(stuff, u, v, 2.0, 4.4, y + 2.9, y + 3.05, [214, 212, 206]); put(stuff, u + 0.3, v - 1.2, 0.8, 0.8, y + 3.05, y + 3.4, [120, 124, 128]); put(stuff, u, v + 2.41, 1.9, 0.04, y + 1.6, y + 2.5, [36, 44, 52]); put(stuff, u + 1.21, v + 0.6, 0.04, 2.2, y + 1.5, y + 2.4, [44, 52, 60]); put(stuff, u, v - 2.42, 1, 0.04, y + 0.6, y + 2.6, col.map((c) => c * 0.7)); for (const [a, b2] of [[-1, 1.5], [1, 1.5], [-1, -1.5], [1, -1.5]]) put(stuff, u + a * 1.02, v + b2, 0.3, 0.7, y, y + 0.68, [26, 27, 29]); put(stuff, u - 1.75, v, 1.2, 3.6, y + 2.45, y + 2.55, [240, 236, 226]); put(stuff, u - 1.4, v, 0.45, 3, y + 1.15, y + 1.22, [150, 112, 72]); put(stuff, u - 1.215, v, 0.03, 3, y + 1.25, y + 2.3, [255, 226, 164]); block(u, v, 2.4, 4.8); const [x, s] = at(u - 1.24, v), h = net.H(x, s); ad(x, s, fx, fs, 2.2, 0.55, h + 2.5, 4 + i, 0); for (let k = 0; k < 3; k++) { const p = at(u - 2.6 - k * 0.7, v + (k - 1) * 0.9); spots.push(p[0], p[1], Math.atan2(fs, -fx), 0); } });
  // trees in planters, benches round them, tables
  for (const [u, v] of [[-10, 22], [0, 25], [10, 25], [-24, 2], [24, -2], [-8, 1], [8, 0]]) { const [x, s] = at(u, v); put(stuff, u, v, 2.6, 2.6, 0.17, 0.72, [222, 218, 208]); put(stuff, u, v, 2.3, 2.3, 0.72, 0.76, [74, 58, 42]); trees.push(x, s, 0.62 + 0.2 * hash(u, v), (u + v + 60) % 3); block(u, v, 2.6, 2.6); for (const k of [-1, 1]) { put(stuff, u + k * 2, v, 0.5, 2.2, 0.55, 0.63, [150, 108, 66]); put(stuff, u + k * 2, v, 0.3, 1.8, 0.17, 0.55, [70, 72, 76]); if (hash(u * k, v) > 0.35) { const p = at(u + k * 2, v + 0.5); spots.push(p[0], p[1], Math.atan2(fs * k, -fx * k), 1); } } }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.3, [x, s] = at(Math.cos(a) * 29, Math.sin(a) * 29); if (!open && Math.sin(a) * 29 < -5) continue; lamps.push(x, s, Math.atan2(cx - x, cs - s)); }
  for (let i = 0; i < 26; i++) { const a = hash(i, cx) * 6.283, r = 7 + 20 * hash(cs, i), u = Math.cos(a) * r, v = Math.sin(a) * r; if (!open && v < -5) continue; const [x, s] = at(u, v); spots.push(x, s, hash(i, 3) * 6.283, 0); }
}

/** pictures on the light boards: a pane w x h metres, bottom at y, facing right of (tx, ts). id 0..15 wide, 100..107 upright */
export const board = (B) => (x, s, tx, ts, w, h, y, id, anim = 0) => { const k = B.count, nx = ts, ns = -tx; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) B.v(x + tx * (u - 0.5) * w, y + v * h, s + ts * (u - 0.5) * w, nx, 0, ns, id + 0.003 + u * 0.994, (anim ? 2 : 0) + 0.004 + v * 0.992); B.quad(k, k + 1, k + 2, k + 3); };
