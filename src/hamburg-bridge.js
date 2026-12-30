// Hamburg's bridges, for the tile builder (runs in the worker, no three.js): concrete box girders with a proper
// underside, edge beams and barriers, piers with caps, ramps between retaining walls, steel arches over the Elbe and
// brick arches over the canals. Heights are above the ground; the builder lays everything over the hills afterwards.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const CON = [178, 174, 165], DARK = [122, 119, 113], EDGE = [204, 200, 191], STEEL = [92, 118, 112], BRICK = [150, 92, 72], SAND = [176, 164, 142];
/** B: { road, conc, stuff, stone, rail, fence, tube, near, tile: [x0, s0, T], low } */
export function bridges(net, B) {
  const { leit, road, conc, stuff, stone, rail, fence, near, low } = B, [x0, s0, T] = B.tile, pr = {}, o = {}, inTile = (x, s) => x >= x0 && x < x0 + T && s >= s0 && s < s0 + T;
  // a face through four points, seen from both sides being unnecessary: turned to look along (nx, ny, ns)
  const face = (F, pts, c, uv = 4) => { const [a, b, d] = pts, ux = b[0] - a[0], uy = b[1] - a[1], us = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vs = d[2] - a[2]; let nx = us * vy - uy * vs, ny = ux * vs - us * vx, ns = uy * vx - ux * vy; const m = Math.hypot(nx, ny, ns) || 1; nx /= m; ny /= m; ns /= m; const L = Math.hypot(ux, uy, us) || 1, k = F.count;
    for (const p of pts) { const al = ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy + (p[2] - a[2]) * us) / L, q = Math.hypot(p[0] - a[0] - ux / L * al, p[1] - a[1] - uy / L * al, p[2] - a[2] - us / L * al); F.v(p[0], p[1], p[2], nx, ny, ns, al / uv, q / uv, c); } for (let i = 1; i < pts.length - 1; i++) F.i.push(k, k + i, k + i + 1); };
  /** a straight bar between two points, w wide and h high */
  const bar = (F, p, q, w, h, c) => { const dx = q[0] - p[0], dy = q[1] - p[1], ds = q[2] - p[2], l = Math.hypot(dx, ds) || 1e-3, up = Math.abs(dy) > l * 3, rx = up ? 1 : ds / l, rs = up ? 0 : -dx / l, L = Math.hypot(dx, dy, ds) || 1, ux = up ? 0 : -dx * dy / L / l, uy = up ? 0 : l / L, us = up ? 1 : -ds * dy / L / l, at = (e, a, b) => [e[0] + rx * a * w / 2 + ux * b * h / 2, e[1] + uy * b * h / 2, e[2] + rs * a * w / 2 + us * b * h / 2], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, e] = C[(i + 1) % 4]; face(F, [at(p, a, b), at(p, d, e), at(q, d, e), at(q, a, b)], c); face(F, [at(q, a, b), at(q, d, e), at(p, d, e), at(p, a, b)], c); } };
  /** is this place on the deck of another street at about the same height, or in one crossing below */
  const onDeck = (e, x, s, y) => near.some((k) => k !== e.id && net.edges[k].up && net.proj(net.edges[k], x, s, pr).dist < net.edges[k].w / 2 + 0.9 && Math.abs(pr.h - y) < 1.6);
  const below = (e, x, s, y, r) => near.some((k) => k !== e.id && net.proj(net.edges[k], x, s, pr).dist < net.edges[k].w / 2 + r && pr.h < y - 2);
  const done = new Set();
  for (const e of net.edges) {
    // a long bridge is built piece by piece, each in the tile it stands in: so no part goes missing while one is on it
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < e.n; i++) { a = Math.min(a, e.X[i]); b = Math.min(b, e.S[i]); c = Math.max(c, e.X[i]); d = Math.max(d, e.S[i]); } if (c < x0 - 1 || a > x0 + T + 1 || d < s0 - 1 || b > s0 + T + 1) continue;
    if (e.up) raised(e); else if (net.wet && e.len > 5) canal(e);
  }

  for (const [n, R] of net.knee) {   // the widened deck of a raised junction, with its own edge between the streets
    const x = net.NX[n], s = net.NS[n]; if (!inTile(x, s)) continue; const l = net.adj[n].map((k) => net.edges[k]), N = 28, V = [], hAt = (X, S) => { let b = 1e9, h = net.NH[n]; for (const e of l) { net.proj(e, X, S, pr); const d = pr.dist - e.w / 2; if (d < b) { b = d; h = pr.h; } } return [h, b]; };
    for (let i = 0; i < N; i++) { const a = i / N * 6.28318, X = x + Math.sin(a) * R, S = s + Math.cos(a) * R, [h, b] = hAt(X, S); V.push([X, h, S, b > 0.5, Math.sin(a), Math.cos(a)]); }
    const c = road.count; road.v(x, net.NH[n] + 0.008, s, 0, 1, 0, x / 7, s / 7); for (const v of V) road.v(v[0], v[1] + 0.008, v[2], 0, 1, 0, v[0] / 7, v[2] / 7); for (let i = 0; i < N; i++) road.i.push(c, c + 1 + (i + 1) % N, c + 1 + i);
    if (net.NH[n] > 2) for (let i = 0; i < N; i++) { const a = V[i], b = V[(i + 1) % N]; face(conc, [[x, net.NH[n] - 0.6, s], [a[0], a[1] - 0.6, a[2]], [b[0], b[1] - 0.6, b[2]]], DARK); }
    for (let i = 0; i < N; i++) { const a = V[i], b = V[(i + 1) % N]; if (!a[3] || !b[3]) continue; const P = (v, o, y) => [v[0] + v[4] * o, v[1] + y, v[2] + v[5] * o]; for (const q of [[P(a, 0, 0), P(b, 0, 0), P(b, 0, 0.95), P(a, 0, 0.95)], [P(b, 0.3, -0.6), P(a, 0.3, -0.6), P(a, 0.3, 0.95), P(b, 0.3, 0.95)], [P(a, 0, 0.95), P(b, 0, 0.95), P(b, 0.3, 0.95), P(a, 0.3, 0.95)]]) { face(conc, q, EDGE); } }
  }

  function raised(e) {
    const hw = e.w / 2 + 0.6, P = [], n = Math.max(1, Math.ceil(e.len / (low ? 9 : 6))), ds = new Set(); for (let i = 0; i <= n; i++) ds.add(e.len * i / n); for (let i = 0; i < e.n; i++) ds.add(e.D[i]);
    const D = [...ds].sort((a, b) => a - b).filter((d, i, l) => !i || d - l[i - 1] > 0.6 || i === l.length - 1);
    for (const d of D) { const a = net.at(e, Math.max(0, d - 1.5), {}), b = net.at(e, Math.min(e.len, d + 1.5), {}), q = net.at(e, d, {}), tx = b.x - a.x, ts = b.s - a.s, m = Math.hypot(tx, ts) || 1; P.push({ x: q.x, s: q.s, y: q.h, tx: tx / m, ts: ts / m, d }); }
    const pt = (p, r, y) => [p.x + p.ts * r, p.y + y, p.s - p.tx * r], fast = e.cls < 2;
    let since = 18; const RL = {}, RI = {}, flush = (sg) => { if (RL[sg]) leit(RL[sg], false); RL[sg] = null; };
    for (let i = 0; i < P.length - 1; i++) {
      const p = P[i], q = P[i + 1]; if (p.y <= 0.02 && q.y <= 0.02) continue; const mx = (p.x + q.x) / 2, ms = (p.s + q.s) / 2, y = (p.y + q.y) / 2, len = q.d - p.d, open = Math.min(p.y, q.y) > 4.15, mine = inTile(mx, ms); if (!mine) { if (!open) since = 14; else { since += len; const gap = y > 14 ? 56 : e.cls < 2 ? 34 : 28; if (since >= gap) { net.near(mx, ms, near); if (!(below(e, p.x, p.s, p.y, 2.2) || onDeck(e, p.x, p.s, p.y))) since = 0; } } continue; } net.near(mx, ms, near); const nr = [...near];
      face(road, [pt(p, -hw, 0.015), pt(p, hw, 0.015), pt(q, hw, 0.015), pt(q, -hw, 0.015)], null, 7); { const c = road.count - 4; for (let k = 0; k < 4; k++) { road.u[(c + k) * 2] = [-hw, hw, hw, -hw][k] / 7; road.u[(c + k) * 2 + 1] = (k < 2 ? p.d : q.d) / 7; road.n[(c + k) * 3] = 0; road.n[(c + k) * 3 + 1] = 127; road.n[(c + k) * 3 + 2] = 0; } }
      near.length = 0; near.push(...nr);
      for (const sg of [-1, 1]) {
        if (RL[sg] && RI[sg] !== i - 1) flush(sg); const ex = mx + p.ts * sg * (hw - 0.1), es = ms - p.tx * sg * (hw - 0.1), joined = onDeck(e, ex, es, y) || net.disc(e, ex, es, -0.2), F = (l, c, B2 = conc, uv = 4) => face(B2, sg > 0 ? l : [l[1], l[0], l[3], l[2]], c, uv), O = hw + 0.22, tp = joined ? -0.04 : 0.2;   // no kerb between two decks that lie side by side
        if (open) {   // cantilever, web and half the underside of the box girder
          F([pt(q, sg * O, -0.42), pt(p, sg * O, -0.42), pt(p, sg * O, tp), pt(q, sg * O, tp)], EDGE); F([pt(p, sg * O, -0.42), pt(q, sg * O, -0.42), pt(q, sg * hw * 0.62, -0.62), pt(p, sg * hw * 0.62, -0.62)], DARK);
          F([pt(q, sg * hw * 0.5, -1.3), pt(p, sg * hw * 0.5, -1.3), pt(p, sg * hw * 0.62, -0.62), pt(q, sg * hw * 0.62, -0.62)], CON); F([pt(p, sg * hw * 0.5, -1.3), pt(q, sg * hw * 0.5, -1.3), pt(q, 0, -1.3), pt(p, 0, -1.3)], DARK);
        } else F([pt(q, sg * O, -q.y - 0.06), pt(p, sg * O, -p.y - 0.06), pt(p, sg * O, tp), pt(q, sg * O, tp)], CON);   // a ramp between walls
        if (joined || y < 0.35) continue;
        if (!open && Math.min(p.y, q.y) > 0.5) { const A = pt(p, sg * O, 0), Z = pt(q, sg * O, 0), wx = (A[0] + Z[0]) / 2, ws = (A[2] + Z[2]) / 2; if (!nr.some((k) => k !== e.id && net.proj(net.edges[k], wx, ws, pr).dist < net.edges[k].w / 2 + 0.5)) B.seg(A[0], A[2], Z[0], Z[2], 1); }   // nobody drives into the side of a ramp
        F([pt(p, sg * O, 0.2), pt(p, sg * (hw - 0.3), 0.2), pt(q, sg * (hw - 0.3), 0.2), pt(q, sg * O, 0.2)], EDGE); F([pt(p, sg * (hw - 0.3), 0.01), pt(q, sg * (hw - 0.3), 0.01), pt(q, sg * (hw - 0.3), 0.2), pt(p, sg * (hw - 0.3), 0.2)], EDGE);
        if (y < 0.8) continue;
        if (fast) { const N = (z) => ({ x: z.x + z.ts * sg * (hw - 0.22), s: z.s - z.tx * sg * (hw - 0.22), y: z.y + 0.17, nx: -z.ts * sg, ns: z.tx * sg }); if (!RL[sg]) RL[sg] = [N(p)]; RL[sg].push(N(q)); RI[sg] = i; }
        { const r = sg * (fast ? hw + 0.1 : hw), k = rail.count, nx = sg * p.ts, nn = -sg * p.tx; for (const [z, h, u, v] of [[p, 0.2, p.d / 2, 0], [q, 0.2, q.d / 2, 0], [q, 1.22, q.d / 2, 1], [p, 1.22, p.d / 2, 1]]) { const w = pt(z, r, h); rail.v(w[0], w[1], w[2], nx, 0, nn, u, v); } rail.quad(k, k + 1, k + 2, k + 3); if (!low) bar(stuff, pt(p, r, 1.24), pt(q, r, 1.24), 0.09, 0.07, [58, 66, 64]); }
      }
      // where the ramp ends and the bridge begins: the abutment
      if (i && open !== (Math.min(P[i - 1].y, p.y) > 4.15)) { const f = open ? 1 : -1, l = [pt(p, -hw * 0.98, -p.y - 0.1), pt(p, hw * 0.98, -p.y - 0.1), pt(p, hw * 0.98, -0.3), pt(p, -hw * 0.98, -0.3)]; face(conc, f > 0 ? [l[1], l[0], l[3], l[2]] : l, CON); B.seg(l[0][0], l[0][2], l[1][0], l[1][2], 1); }
      if (!open) { since = 14; continue; } since += len; const gap = y > 14 ? 56 : e.cls < 2 ? 34 : 28; if (since < gap) continue; near.length = 0; near.push(...nr); if (below(e, p.x, p.s, p.y, 2.2) || onDeck(e, p.x, p.s, p.y)) continue; since = 0; pier(p, hw, e);
    }
    flush(-1); flush(1);
  }
  /** round columns under a crosshead; tall ones over the harbour taper and stand on a plinth */
  function pier(p, hw, e) {
    { const w = p.y > 14 ? Math.min(0.62 * hw, 4.6) + 2.2 : e.w < 9.5 ? 0.7 : Math.min(0.62 * hw, 4.6) * 0.8 + 0.4, A = [p.x + p.ts * w, p.s - p.tx * w], Z = [p.x - p.ts * w, p.s + p.tx * w]; B.seg(A[0], A[1], Z[0], Z[1], 2); }
    const top = p.y - 1.28, h2 = Math.min(0.62 * hw, 4.6), wetD = net.wet?.(p.x, p.s) || 0, y0 = wetD > 0 ? -4 : -0.4, n = low ? 8 : 14, at = (r) => [p.x + p.ts * r, p.s - p.tx * r];
    const prism = (a, b, y1, yb, d) => { const P = (r, y, t) => [p.x + p.ts * r + p.tx * t, y, p.s - p.tx * r + p.ts * t]; for (const t of [-d, d]) { const l = [P(-b, yb, t), P(b, yb, t), P(a, y1, t), P(-a, y1, t)]; face(conc, t < 0 ? l : [l[1], l[0], l[3], l[2]], CON); } for (const g of [-1, 1]) { const l = [P(g * b, yb, -d), P(g * b, yb, d), P(g * a, y1, d), P(g * a, y1, -d)]; face(conc, g > 0 ? l : [l[1], l[0], l[3], l[2]], CON); } face(conc, [P(-b, yb, d), P(b, yb, d), P(b, yb, -d), P(-b, yb, -d)], DARK); };
    if (p.y > 14) { for (const r of [-h2 * 0.8, h2 * 0.8]) { const [x, s] = at(r); B.tube(conc, x, s, 1.5, y0, top - 1.2, CON, n, 1.0); } prism(h2 + 0.9, h2 + 0.5, top, top - 1.6, 1.1); const [x, s] = at(0); B.tube(conc, x, s, h2 + 2.6, y0 - 0.5, 1.1, CON, 18, h2 + 2.2); return; }
    if (e.w < 9.5) { B.tube(conc, p.x, p.s, 0.82, y0, top - 0.9, CON, n, 0.74); prism(h2, 0.8, top, top - 1.1, 0.72); if (wetD) B.tube(conc, p.x, p.s, 1.9, -4, -1.2, CON, n, 1.8); return; }
    const m = e.w > 16 ? 3 : 2; for (let i = 0; i < m; i++) { const [x, s] = at((i / (m - 1) - 0.5) * 2 * h2 * 0.8); B.tube(conc, x, s, 0.62, y0, top - 0.8, CON, n, 0.56); if (wetD) B.tube(conc, x, s, 1.4, -4, -1.2, CON, n, 1.3); } prism(h2 + 0.25, h2 - 0.15, top, top - 0.85, 0.62);
  }

  /** a street at ground level that crosses water: brick arches over a canal, a steel arch over the river */
  function canal(e) {
    const st = 3, n = Math.ceil(e.len / st), W = []; for (let i = 0; i <= n; i++) { const q = net.at(e, e.len * i / n, {}); W.push(net.wet(q.x, q.s) > 0); } if (!W.some(Boolean)) return;
    const lat = e.w / 2 + (e.urban && !e.link ? (e.cls === 2 || e.cls === 3 ? 3.2 : 2.2) : 0.7); let i = 0;
    while (i <= n) { if (!W[i]) { i++; continue; } let j = i; while (j < n && W[j + 1]) j++; const a = Math.max(0, e.len * i / n - st), b = Math.min(e.len, e.len * j / n + st), L = b - a; i = j + 1; if (L < 5) continue; { const c = net.at(e, (a + b) / 2, {}); if (!inTile(c.x, c.s)) continue; } const river = L > 95 && e.cls < 5, m = Math.max(1, Math.round(L / (river ? 60 : L > 45 ? 18 : 13))), old = !river && (L < 60 && (e.cls > 1)), col = old ? (e.id % 3 ? BRICK : SAND) : CON;
      for (const sg of [-1, 1]) {
        const at = (d, y, r = lat) => { const q = net.at(e, d, o); return [q.x + q.ts * sg * r, y, q.s - q.tx * sg * r]; }, mid = at((a + b) / 2, 0); net.near(mid[0], mid[2], near); if (near.some((k) => k !== e.id && net.proj(net.edges[k], mid[0], mid[2], pr).dist < net.edges[k].w / 2 + 0.6)) continue; const F = (l, c, G = old ? stone : conc) => face(G, sg > 0 ? l : [l[1], l[0], l[3], l[2]], c, 3);
        for (let k = 0; k < m; k++) { const d0 = a + L * k / m, d1 = a + L * (k + 1) / m, s2 = Math.max(4, Math.min(12, Math.ceil((d1 - d0) / 1.5))), pw = Math.min(1, (d1 - d0) * 0.09), low2 = (u) => { const t = (d0 + (d1 - d0) * u - d0 - pw) / (d1 - d0 - 2 * pw) * 2 - 1; return Math.abs(t) >= 1 ? -3 : old ? -2.3 + 1.75 * Math.sqrt(1 - t * t) : -0.95 - 0.5 * t * t; };
          for (let v = 0; v < s2; v++) { const u0 = v / s2, u1 = (v + 1) / s2, A = d0 + (d1 - d0) * u0, C = d0 + (d1 - d0) * u1, yA = low2(u0 + 1e-3), yC = low2(u1 - 1e-3); F([at(C, yC), at(A, yA), at(A, 0.24), at(C, 0.24)], col); F([at(A, yA), at(C, yC), at(C, yC, 0), at(A, yA, 0)], old ? [96, 62, 50] : DARK);
            // the parapet: masonry with a coping, or a railing on an edge beam
            if (old) { F([at(C, 0.24), at(A, 0.24), at(A, 1.02), at(C, 1.02)], col); F([at(A, 0.12, lat - 0.32), at(C, 0.12, lat - 0.32), at(C, 1.02, lat - 0.32), at(A, 1.02, lat - 0.32)], col); F([at(A, 1.1, lat + 0.07), at(A, 1.1, lat - 0.4), at(C, 1.1, lat - 0.4), at(C, 1.1, lat + 0.07)], SAND); F([at(C, 1.0, lat + 0.07), at(A, 1.0, lat + 0.07), at(A, 1.1, lat + 0.07), at(C, 1.1, lat + 0.07)], SAND); F([at(A, 1.0, lat - 0.4), at(C, 1.0, lat - 0.4), at(C, 1.1, lat - 0.4), at(A, 1.1, lat - 0.4)], SAND); }
            else { const k2 = rail.count; for (const [d, h, u, w] of [[A, 0.2, A / 2, 0], [C, 0.2, C / 2, 0], [C, 1.25, C / 2, 1], [A, 1.25, A / 2, 1]]) { const w2 = at(d, h, lat - 0.05); rail.v(w2[0], w2[1], w2[2], sg, 0, 0, u, w); } rail.quad(k2, k2 + 1, k2 + 2, k2 + 3); } } }
        B.seg(...[at(a, 0), at(b, 0)].flatMap((q) => [q[0], q[2]]), 1);
        if (river && e.cls < 4) for (let k = 0, q = Math.max(1, Math.round(L / 100)); k < q; k++) { const d0 = a + L * k / q, d1 = a + L * (k + 1) / q, H = Math.min(15, (d1 - d0) * 0.17), N = low ? 10 : 16, r = lat + 0.35; let pv = null; for (let v = 0; v <= N; v++) { const u = v / N, d = d0 + (d1 - d0) * u, y = 0.3 + H * 4 * u * (1 - u), p = at(d, y, r); if (pv) bar(stuff, pv, p, 0.62, 0.8, STEEL); if (v && v < N) bar(stuff, at(d, 0, r), p, 0.12, 0.12, STEEL); pv = p; } if (sg > 0) for (let v = 4; v <= N - 4; v += 2) { const u = v / N, d = d0 + (d1 - d0) * u, y = 0.3 + H * 4 * u * (1 - u), p = at(d, y, r), w = at(d, y, -r); if (y > 5.4) bar(stuff, p, w, 0.3, 0.36, STEEL); } }
      } } }
}
