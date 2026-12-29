// Car bodies as one curved skin. A half cross-section (sill, flank, shoulder crease, side glass, roof) is
// swept from the tail to the nose along smooth side and plan profiles, the ends are rounded and bowed like
// real bumpers, and then windows, lamps, grilles and wheel openings are cut into that skin along exact
// outlines, so everything sits flush and nothing floats or pokes through.
// Build coordinates: x forward, y up, z sideways. All shapes are our own.
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = clamp(0.5 + 0.5 * (a - b) / k); return lerp(b, a, h) + k * h * (1 - h); };
const smin = (a, b, k) => -smax(-a, -b, k);
export const ARCH = 0.05;

// a smooth curve through [x, y, softness] keys: the straight lines between them, softened around each key
function profile(keys) {
  const K = [...keys].sort((p, q) => p[0] - q[0]), n = K.length;
  const at = (x, j) => { let i = 0; while (i < n - 2 && x > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return a[j] + (b[j] - a[j]) * (x - a[0]) / (b[0] - a[0]); };
  const raw = (x) => { const w = Math.max(0.004, at(clamp(x, K[0][0], K[n - 1][0]), 2)); let s = 0, t = 0; for (let k = -3; k <= 3; k++) { const g = 4 - Math.abs(k); s += g * at(x + w * k / 3, 1); t += g; } return s / t; };
  const x0 = K[0][0] - 0.1, x1 = K[n - 1][0] + 0.1, N = 200, tab = new Float64Array(N + 1); for (let i = 0; i <= N; i++) tab[i] = raw(x0 + (x1 - x0) * i / N);
  return (x) => { const f = clamp((x - x0) / (x1 - x0)) * N, i = Math.min(N - 1, f | 0); return tab[i] + (tab[i + 1] - tab[i]) * (f - i); };
}
// signed distance to a polygon (negative inside), grown by r so that its corners are round
function sdPoly(P, x, y, r = 0) {
  let d = Infinity, s = 1; const n = P.length;
  for (let i = 0, j = n - 1; i < n; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by);
    const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; }
  return s * Math.sqrt(d) - r;
}

/* ---- the form: side profile, plan and cross-section ---- */
function form(b) {
  const hl = b.L / 2, W2 = b.W / 2, bx = b.boxy ? 1 : b.sq || 0, K = 1 - 0.75 * bx, axF = hl - b.fo, axR = axF - b.wb, cy = b.wheelR + 0.01, R = b.wheelR + ARCH;
  const noseT = b.noseT ?? b.noseH + (b.hoodH - b.noseH) * (b.midEngine ? 0.4 : b.panel ? 0.3 : 0.6), hx = b.midEngine ? 0.5 : b.panel ? 0.3 : 0.38, soft = b.soft || 1;
  const top = profile([[-hl, b.tailH - 0.015, 0.05], [b.baseR, b.beltR + (b.baseR < -hl + 0.3 ? 0 : 0.01), 0.1 * K * soft], [b.roofR, b.H - 0.03, 0.3 * K * soft], [(b.roofR + b.roofF) / 2, b.H + 0.005, 0.4], [b.roofF, b.H - 0.045, 0.24 * K * soft], [b.cowlX, b.cowlH, 0.1 * K], [hl - hx, lerp(b.hoodH, b.cowlH, 0.14), 0.3 * K], [hl, noseT, 0.05]]);
  const belt = profile([[-hl, b.beltR - 0.02, 0.05], [b.baseR, b.beltR - 0.005, 0.2], [b.cowlX, b.cowlH - 0.02, 0.2], [hl, b.cowlH - 0.02, 0.1]]);
  const need = (x) => { let v = -1; for (const ax of [axF, axR]) { const d = Math.abs(x - ax) / (R + 0.16); if (d < 1) v = Math.max(v, cy + (R + 0.05) * Math.sqrt(1 - d * d)); } return v; };
  const yb0 = (x) => { const a = smin(belt(x), top(x) - 0.022, 0.05); const n = need(x); return n > a - 0.06 ? smax(a, n, 0.05) : a; };
  const YT = new Float64Array(601); for (let i = 0; i <= 600; i++) YT[i] = yb0(-hl - 0.1 + (b.L + 0.2) * i / 600);
  const yb = (x) => { const f = clamp((x + hl + 0.1) / (b.L + 0.2)) * 600, i = Math.min(599, f | 0); return YT[i] + (YT[i + 1] - YT[i]) * (f - i); };
  const tf = (b.midEngine ? 0.1 : 0.075) * K, tr = 0.065 * K;
  const zw = (x) => { const t = Math.abs(x) / hl; return W2 * (1 - (x > 0 ? tf : tr) * t * t * t - (1 - bx) * 0.012 * Math.exp(-(((x - (axF + axR) / 2) / 0.5) ** 2))); };
  const tum = b.tum ?? (b.midEngine ? 0.3 : b.panel ? 0.07 : lerp(0.25, 0.08, bx)), zbk = lerp(0.925, 0.975, bx);
  const c = (x) => b.c + 0.07 * Math.pow(Math.abs(x) / hl, 7);
  const yTop = (x) => { const y = yb(x); return y + Math.max(0, top(x) - y) * 0.94; };
  const gz = (x, y) => { const y0 = yb(x), zB = zw(x) * zbk; return zB - zB * tum * Math.pow(clamp((y - y0) / Math.max(0.2, b.H - y0)), 1.2); };
  const rc = (x) => Math.min(b.panel ? 0.09 : lerp(0.12, 0.06, bx), Math.max(0, yTop(x) - yb(x)) * 0.42);
  // the half section: u 0 centre of the floor, 2 sill, 3 widest, 4 shoulder crease, 5 belt, 6-7 roof edge, 8 centre line
  const sec = (x, u) => {
    const z = zw(x), y0 = c(x), y5 = yb(x), y3 = lerp(y0, y5, 0.44), y4 = lerp(y0, y5, 0.86), H = Math.PI / 2;
    if (u <= 1) return [y0, 0.86 * z * u];
    if (u <= 2) { const t = (u - 1) * H; return [y0 + 0.075 * (1 - Math.cos(t)), z * (0.86 + lerp(0.1, 0.125, bx) * Math.sin(t))]; }
    if (u <= 3) { const t = u - 2; return [lerp(y0 + 0.075, y3, t), z * (lerp(0.96, 0.985, bx) + lerp(0.04, 0.015, bx) * Math.sin(t * H))]; }
    if (u <= 4) { const t = u - 3; return [lerp(y3, y4, t), z * (1 - (b.flat ? 0.004 : 0.015) * Math.sin(Math.PI * t))]; }
    if (u <= 5) { const t = (u - 4) * H; return [y4 + (y5 - y4) * Math.sin(t), z * (1 - (1 - zbk) * (1 - Math.cos(t)))]; }
    const yE = yTop(x), r = rc(x), zE = gz(x, yE), T = top(x), val = clamp((y5 - T) / 0.05);
    const roof = (zz) => { const t = clamp(zz / Math.max(0.1, zE)); return T - (T - yE) * lerp(Math.pow(t, 2.4), sm(0.28, 0.66, t), val); };
    if (u <= 6) { const y = lerp(y5, yE - r, u - 5); return [y, gz(x, y)]; }
    if (u <= 7) { const t = u - 6, i = 1 - t, z1 = zE - r * 1.2, a = [yE - r, gz(x, yE - r)], d = [roof(z1), z1]; return [i * i * a[0] + 2 * i * t * yE + t * t * d[0], i * i * a[1] + 2 * i * t * zE + t * t * d[1]]; }
    const zz = (zE - r * 1.2) * (8 - u); let y = roof(zz); if (x > b.cowlX + 0.12 && !b.midEngine && !b.panel) y += 0.012 * sm(b.cowlX + 0.1, b.cowlX + 0.35, x) * sm(hl - 0.05, hl - 0.4, x) * (1 - sm(0.5, 0.62, zz / zE)); return [y, zz]; };
  const flare = 0.012 + (b.flare || 0) * 0.42;
  // bend a point of the swept box into the finished skin: bowed, leaning bumpers and wings that swell over the wheels
  const bend = (p, u) => { let [x, y, z] = p; const e = x > 0 ? 1 : -1, k = Math.pow(clamp((Math.abs(x) - (hl - 0.62)) / 0.62), 1.4), w = Math.min(1, Math.abs(z) / zw(x));
    if (u > 1.2 && u < 5.2 && !b.panel) for (const ax of [axF, axR]) { const d = Math.hypot(x - ax, y - cy) - R; if (d < 0.3 && d > -0.2) z += Math.sign(z) * flare * Math.exp(-((Math.max(0, d) / 0.1) ** 2)) * sm(1.2, 2, u) * (1 - sm(4.2, 5.2, u)); }
    if (k > 0) { const B = (e > 0 ? (b.midEngine ? 0.3 : 0.2) : 0.13) * lerp(1, 0.3, bx) * (b.panel ? 0.55 : 1), q = (y - b.c) / (noseT - b.c);
      let d = B * Math.pow(w, 2.3); d += e > 0 ? lerp(b.midEngine ? 0.16 : 0.085, 0.02, bx) * sm(0.45, 1.15, q) + 0.06 * sm(0.3, 0, q) : 0.05 * sm(0.62, 1.0, (y - b.c) / (b.tailH - b.c)) * (1 - bx) + 0.07 * sm(0.3, 0, q);
      x -= e * d * k; }
    return [x, y, z]; };
  return { hl, W2, K, bx, axF, axR, cy, R, noseT, top, belt, yb, yTop, rc, zw, gz, sec, bend, tum };
}

/* ---- the skin mesh ---- */
const LEVEL = {   // section samples between the keys, spacing along the car, end rounding, cap columns, smallest cut
  3: { u: [0, 1, 1.35, 1.7, 2, 2.35, 2.7, 3, 3.3, 3.6, 3.93, 4.07, 4.3, 4.6, 4.93, 5.07, 5.35, 5.7, 6, 6.25, 6.5, 6.75, 7, 7.12, 7.25, 7.4, 7.55, 7.7, 7.85, 8], dx: 0.085, ring: 5, cap: 22, cut: 0.03 },
  2: { u: [0, 1, 1.5, 2, 2.5, 3, 3.5, 3.94, 4.08, 4.5, 4.95, 5.07, 5.5, 6, 6.5, 7, 7.3, 7.6, 8], dx: 0.15, ring: 3, cap: 12, cut: 0.06 },
  1.5: { u: [0, 1, 1.6, 2, 3, 3.5, 4, 5, 6, 6.5, 7, 7.45, 8], dx: 0.28, ring: 2, cap: 8, cut: 0.12 },
  1: { u: [0, 1, 2, 3, 4, 5, 6, 7, 8], dx: 0.34, ring: 1, cap: 4, cut: 0.2 },
};
export function skin(b, level) {
  const F = form(b), Q = LEVEL[level], U = Q.u, nu = U.length, r = lerp(0.1, 0.05, F.bx) * (b.soft || 1), xs = [];
  const inset = (d) => r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d))), dl = []; for (let k = 0; k <= Q.ring; k++) dl.push(r * (1 - Math.cos(k / Q.ring * Math.PI / 2)));
  for (const d of dl) xs.push([-F.hl + d, inset(d)]);
  const n = Math.round((b.L - 2 * r) / Q.dx), keys = level > 1 ? [b.roofF, b.roofR, b.cowlX, b.baseR] : []; const mid = []; for (let i = 1; i < n; i++) mid.push(-F.hl + r + (b.L - 2 * r) * i / n);
  for (const k of keys) { let bi = -1, bd = Q.dx * 0.6; mid.forEach((x, i) => { if (Math.abs(x - k) < bd) { bd = Math.abs(x - k); bi = i; } }); if (bi >= 0) mid[bi] = k; }
  for (const x of mid) xs.push([x, 0]); for (const d of [...dl].reverse()) xs.push([F.hl - d, inset(d)]);
  const V = [], Uu = [], I = [], cols = 2 * nu - 1;
  const put = (x, ins, u, s) => { let [y, z] = F.sec(x, u); const zz = F.zw(x), y0 = F.sec(x, 0)[0], y1 = Math.max(F.top(x), F.yb(x)), ym = (y0 + y1) / 2, hh = (y1 - y0) / 2; z *= (zz - ins) / zz; y = ym + (y - ym) * (hh - ins) / hh; const p = F.bend([x, y, s * z], u); V.push(...p); Uu.push(u); };
  // columns: left side from the floor to the roof, right side back down (the centre line is shared, the floor is open)
  for (const [x, ins] of xs) { for (let i = 0; i < nu; i++) put(x, ins, U[i], -1); for (let i = nu - 2; i >= 0; i--) put(x, ins, U[i], 1); }
  const quad = (a, c, d, e) => { I.push(a, d, c, a, e, d); };
  for (let k = 0; k < xs.length - 1; k++) for (let j = 0; j < cols - 1; j++) { const a = k * cols + j; quad(a, a + cols, a + cols + 1, a + 1); }
  // flat ends, bowed with the bumpers: rows join the left and right half of the section
  for (const [k, e] of [[0, -1], [xs.length - 1, 1]]) { const [x, ins] = xs[k], rows = []; for (let i = 1; i < nu; i++) { const row = [], L = F.sec(x, U[i]), zz = F.zw(x), y0 = F.sec(x, 0)[0], y1 = Math.max(F.top(x), F.yb(x)), ym = (y0 + y1) / 2, hh = (y1 - y0) / 2, y = ym + (L[0] - ym) * (hh - ins) / hh, z = L[1] * (zz - ins) / zz;
      for (let m = 0; m <= Q.cap; m++) { if (m === 0) { row.push(k * cols + i); continue; } if (m === Q.cap) { row.push(k * cols + (cols - 1 - i)); continue; } row.push(V.length / 3); V.push(...F.bend([x, y, z * (-1 + 2 * m / Q.cap)], U[i])); Uu.push(-1); } rows.push(row); }
    for (let i = 0; i < rows.length - 1; i++) for (let m = 0; m < Q.cap; m++) { const a = rows[i][m], c = rows[i][m + 1], d = rows[i + 1][m + 1], g = rows[i + 1][m]; if (e > 0) quad(a, c, d, g); else quad(a, g, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal.array;
  // triangles as plain records so they can be cut: 7 numbers a corner (position, normal, section parameter) and a tag
  let T = []; for (let i = 0; i < I.length; i += 3) { const t = { m: 'paint', v: [] }; for (let k = 0; k < 3; k++) { const j = I[i + k]; t.v.push([V[j * 3], V[j * 3 + 1], V[j * 3 + 2], N[j * 3], N[j * 3 + 1], N[j * 3 + 2], Uu[j]]); }
    const [p, q, s] = t.v, ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = s[0] - p[0], by = s[1] - p[1], bz = s[2] - p[2]; if (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) > 1e-7) T.push(t); }
  const flat = new Float32Array(T.length * 9); T.forEach((t, i) => t.v.forEach((v, k) => { flat[i * 9 + k * 3] = v[0]; flat[i * 9 + k * 3 + 1] = v[1]; flat[i * 9 + k * 3 + 2] = v[2]; }));
  const mix = (a, c, t) => a.map((v, i) => v + (c[i] - v) * t);
  /** retag everything inside f < 0 (f gets [x, y, z, nx, ny, nz, u]); `from` limits which tags may change.
   *  Edges are split by a rule that looks at the edge alone, so neighbours always agree and no pinholes open. */
  const len = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), near = (a, c) => (a[0] < c[0] || (a[0] === c[0] && (a[1] < c[1] || (a[1] === c[1] && a[2] <= c[2]))));
  const at = (a, c, fa, fc) => (near(a, c) ? mix(a, c, fa / (fa - fc)) : mix(c, a, fc / (fc - fa))), half = (a, c) => (near(a, c) ? mix(a, c, 0.5) : mix(c, a, 0.5));
  const NEAR = level === 3 ? 0.5 : 0.25, SAFE = NEAR * Math.max(1.2, Q.dx * 6);
  const cut = (f, tag, from = ['paint'], edge = Q.cut) => { const val = (v) => f(v); let L = T.map((t) => ({ m: t.m, v: t.v, f: t.v.map(val) })), done = [];
    const mark = (t, i) => { const j = (i + 1) % 3, l = len(t.v[i], t.v[j]); return l > (t.v[i][6] >= 0 && t.v[i][6] < 1.01 && t.v[j][6] >= 0 && t.v[j][6] < 1.01 ? 0.6 : edge) && (t.f[i] < 0 !== t.f[j] < 0 || Math.min(Math.abs(t.f[i]), Math.abs(t.f[j])) < l * NEAR); };
    for (let pass = 0; pass < 6 && L.length; pass++) { const nx = []; for (const t of L) { const [g0, g1, g2] = t.f; if ((g0 > SAFE && g1 > SAFE && g2 > SAFE) || (g0 < -SAFE && g1 < -SAFE && g2 < -SAFE)) { done.push(t); continue; } const k = [mark(t, 0), mark(t, 1), mark(t, 2)], c = k[0] + k[1] + k[2]; if (!c) { done.push(t); continue; }
        const [a, b, d] = t.v, [fa, fb, fd] = t.f, M = [0, 1, 2].map((i) => { if (!k[i]) return null; const m = half(t.v[i], t.v[(i + 1) % 3]); return [m, val(m)]; }), tri = (x, y, z) => nx.push({ m: t.m, v: [x[0], y[0], z[0]], f: [x[1], y[1], z[1]] }), A = [a, fa], B = [b, fb], D = [d, fd], [P, R, S] = M;
        if (c === 3) { tri(A, P, S); tri(P, B, R); tri(S, R, D); tri(P, R, S); } else if (c === 1) { if (P) { tri(A, P, D); tri(P, B, D); } else if (R) { tri(A, B, R); tri(A, R, D); } else { tri(A, B, S); tri(S, B, D); } }
        else if (!S) { tri(P, B, R); tri(A, P, R); tri(A, R, D); } else if (!P) { tri(S, R, D); tri(A, B, R); tri(A, R, S); } else { tri(A, P, S); tri(P, B, D); tri(P, D, S); } } L = nx; }
    done.push(...L); const out = []; for (const t of done) { const inn = t.f[0] < 0, i1 = t.f[1] < 0, i2 = t.f[2] < 0, to = from.includes(t.m) ? tag : t.m; if (inn === i1 && i1 === i2) { out.push({ m: inn ? to : t.m, v: t.v }); continue; }
      const I = [], O = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; (t.f[i] < 0 ? I : O).push(t.v[i]); if (t.f[i] < 0 !== t.f[j] < 0) { const m = at(t.v[i], t.v[j], t.f[i], t.f[j]); I.push(m); O.push(m); } }
      for (const [K, mt] of [[I, to], [O, t.m]]) for (let i = 1; i < K.length - 1; i++) out.push({ m: mt, v: [K[0], K[i], K[i + 1]] }); }
    T = out; };
  const geos = (keep = () => true, flip = false) => { const by = {}; for (const t of T) { if (t.m === 'gone' || !keep(t)) continue; const o = by[t.m] || (by[t.m] = { p: [], n: [] }); for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { const v = t.v[k], l = (Math.hypot(v[3], v[4], v[5]) || 1) * (flip ? -1 : 1); o.p.push(v[0], v[1], v[2]); o.n.push(v[3] / l, v[4] / l, v[5] / l); } }
    const out = {}; for (const k in by) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(by[k].p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(by[k].n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(by[k].p.length / 3 * 2), 2)); out[k] = G; } return out; };
  return { F, cut, geos, flat, tris: () => T };
}
export { sdPoly, clamp, lerp, sm, smax, smin };
