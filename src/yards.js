// What stands in the works yards along the Elbe and at the edge of town: blocks of containers with lanes between them, tank
// farms with their pipes, stores of timber, pallets, steel pipes and gravel, parked trailers and light masts. Runs in the tile
// worker. Every block keeps clear of streets, rails, houses, the terminal and the depot, and is as solid as it looks.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const C = 10;   // the yards of a tile as squares of ten metres

/** marks the squares whose middle lies in the triangles of m */
export function mark(mask, m, x0, s0, T) {
  const n = T / C; for (let i = 0; i < m.I.length; i += 3) {
    const ax = m.X[m.I[i]], as = m.S[m.I[i]], bx = m.X[m.I[i + 1]], bs = m.S[m.I[i + 1]], cx = m.X[m.I[i + 2]], cs = m.S[m.I[i + 2]], A = (bx - ax) * (cs - as) - (cx - ax) * (bs - as); if (Math.abs(A) < 0.5) continue;
    const u0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / C)), u1 = Math.min(n - 1, Math.floor((Math.max(ax, bx, cx) - x0) / C)), v0 = Math.max(0, Math.floor((Math.min(as, bs, cs) - s0) / C)), v1 = Math.min(n - 1, Math.floor((Math.max(as, bs, cs) - s0) / C));
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const x = x0 + (u + 0.5) * C, s = s0 + (v + 0.5) * C, p = ((bx - ax) * (s - as) - (x - ax) * (bs - as)) / A, q = ((x - ax) * (cs - as) - (cx - ax) * (s - as)) / A; if (p >= 0 && q >= 0 && p + q <= 1) mask[v * n + u] = 1; }
  }
}

/** k: { net, mask, x0, s0, T, low, stuff, stone, box, tube, seg, lamps, block(x, s, r) says whether something else is there } ; returns the containers (x, s, y, angle, colour) */
export function fill(k) {
  const { net, mask, x0, s0, T, low, stuff, stone, box, tube, seg, block } = k, n = T / C, out = [], near = [], pr = {}, W = 30, D = 20;
  const yard = (x, s) => { const u = Math.floor((x - x0) / C), v = Math.floor((s - s0) / C); return u >= 0 && v >= 0 && u < n && v < n && mask[v * n + u] === 1; };
  const street = (x, s, r) => { net.near(x, s, near); for (const g of near) { const e = net.edges[g]; if (net.proj(e, x, s, pr).dist < e.w / 2 + r && (pr.h < 7 || pr.dist < e.w / 2 + 4)) return true; } return false; };
  const wall = (P) => { for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; seg(a[0], a[1], b[0], b[1], 1); } };
  for (let j = 0; j < T / D; j++) for (let i = 0; i < Math.floor(T / W); i++) {
    const cx = x0 + (i + 0.5) * W, cs = s0 + (j + 0.5) * D; if (!yard(cx, cs)) continue; const z = hash(i + x0 * 0.13, j + s0 * 0.17); if (z > (low ? 0.6 : 0.72)) continue;
    let ok = true; for (const [a, b] of [[-11, -7], [11, -7], [11, 7], [-11, 7], [0, 0]]) if (!yard(cx + a, cs + b) || street(cx + a, cs + b, 5.5)) { ok = false; break; } if (!ok || block(cx, cs, 14)) continue;
    // neighbours do alike: the kind of a yard changes every 150 m
    const kind = hash(Math.floor(cx / 150) + 3, Math.floor(cs / 140) + 9), port = cx < -500 && cs < -300, r = (q) => hash(cx + q * 7.3, cs - q * 3.1), at = (u, v) => [cx + u, cs + v], rect = (u0, v0, u1, v1) => wall([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]);
    if (kind < (port ? 0.62 : 0.25)) {   // containers: two long rows end to end, four deep
      for (const u of [-6.3, 6.3]) for (let v = 0; v < 4; v++) { const h = r(v + u) < 0.1 ? 0 : 1 + Math.floor(r(v * 3 + u + 1) * (port ? 3.6 : 2.2)); for (let y = 0; y < h; y++) out.push(cx + u, cs - 4.2 + v * 2.8, y * 2.6 + 0.06, Math.PI / 2 + (r(y + v) < 0.5 ? 0 : Math.PI), Math.floor(r(y * 5 + v * 2 + u) * 7)); }
      rect(-12.6, -5.6, 12.6, 5.6);
    } else if (kind < (port ? 0.76 : 0.38)) {   // tanks in a low wall, a stair up the side, a pipe out to the next one
      const col = r(2) < 0.6 ? [226, 226, 220] : [186, 196, 200], R = 5.2 + r(3) * 1.6, h = 7 + r(4) * 5, N = low ? 14 : 24; tube(stuff, cx, cs, R, 0, h, col, N); tube(stuff, cx, cs, R + 0.08, h - 0.3, h, [150, 156, 158], N); tube(stuff, cx, cs, R, h, h + 0.9, [206, 206, 200], N, 0.3); for (const y of low ? [] : [h * 0.33, h * 0.66]) tube(stuff, cx, cs, R + 0.05, y, y + 0.12, [168, 172, 172], N);
      const S = low ? 7 : 15; for (let q = 0; q < S; q++) { const a = q / S * 2.4, p = at(Math.cos(a) * (R + 0.5), Math.sin(a) * (R + 0.5)); box(stuff, p[0], p[1], 0.45, R * 1.2 / S + 0.12, (q + 1) / S * h - 0.12, (q + 1) / S * h, [206, 160, 40], -Math.sin(a), Math.cos(a), true); }
      for (const [u, v, a, b] of [[0, -8.6, 12, 0.15], [0, 8.6, 12, 0.15], [-12, 0, 0.15, 8.6], [12, 0, 0.15, 8.6]]) box(stone, cx + u, cs + v, a, b, 0, 0.9, [156, 152, 144], 0, 1, true); for (const o of [0.3, 0.9]) box(stuff, cx, cs - 7.6 - o * 0.2, 11.6, 0.13, 0.5 + o, 0.76 + o, o > 0.5 ? [186, 60, 44] : [150, 156, 160], 0, 1, true); rect(-12.1, -8.7, 12.1, 8.7);
    } else if (kind < (port ? 0.88 : 0.72)) {   // goods in the open: timber, pipes, pallets under sheets
      for (let q = 0; q < 6; q++) { const u = -8 + (q % 3) * 8, v = q < 3 ? -3.2 : 3.2, m = r(q + 11), h = 0.9 + r(q + 20) * 1.7; if (m < 0.12) continue;
        if (m < 0.42) { for (let y = 0; y < h; y += 0.62) box(stuff, cx + u, cs + v, 2.9, 1.1, y + 0.1, y + 0.6, [176 + 30 * r(y + q), 140, 92], 0, 1, true); } else if (m < 0.66 && !low) { for (let y = 0; y < 3; y++) for (let t = 0; t < 4 - y; t++) { const c = [150, 98 + 30 * r(q), 70]; box(stuff, cx + u, cs + v - 1.05 + t * 0.7 + y * 0.35, 2.95, 0.3, 0.05 + y * 0.6, 0.62 + y * 0.6, c, 0, 1, true); } } else box(stuff, cx + u, cs + v, 2.4, 1.3, 0, h, [[52, 92, 132], [226, 226, 220], [58, 112, 78], [186, 120, 48]][Math.floor(r(q + 31) * 4)], 0, 1, true);
        rect(u - 2.9, v - 1.3, u + 2.9, v + 1.3); }
    } else if (r(5) < 0.55) {   // gravel and coal in heaps
      const c = r(6) < 0.5 ? [150, 138, 116] : r(6) < 0.8 ? [58, 58, 60] : [168, 92, 66], N = low ? 9 : 16; for (const u of [-6, 5.5]) { const R = 4.6 + r(u) * 1.6; tube(stone, cx + u, cs, R, -0.1, R * 0.62, c, N, 0.25); const a = R * 0.62; rect(u - a, -a, u + a, a); }
    } else {   // trailers waiting for a lorry
      for (let u = -10; u <= 10; u += 5) { if (r(u) < 0.3) continue; const c = [[232, 232, 228], [44, 84, 132], [196, 68, 44], [70, 120, 92]][Math.floor(r(u + 40) * 4)]; box(stuff, cx + u, cs, 1.25, 6.2, 1.25, 3.95, c, 0, 1, true); box(stuff, cx + u, cs, 1, 6, 1, 1.25, [48, 50, 52], 0, 1, true); for (const v of [2.6, 3.8, 5]) box(stuff, cx + u, cs - v, 1.22, 0.46, 0.06, 1, [26, 27, 29], 0, 1, true); box(stuff, cx + u, cs + 3.6, 0.9, 0.1, 0, 1.1, [70, 72, 74], 0, 1, true); rect(u - 1.25, -6.2, u + 1.25, 6.2); }
    }
    if (hash(i * 3, j * 5) < 0.12) { const p = at(14, 9); if (!street(p[0], p[1], 3)) { tube(stuff, p[0], p[1], 0.22, 0, 17, [150, 156, 158], low ? 5 : 8, 0.12); box(stuff, p[0], p[1], 1.4, 0.2, 16.8, 17.2, [220, 218, 200], 1, 0, true); seg(p[0] - 0.2, p[1], p[0] + 0.2, p[1], 1); } }
  }
  return out;
}
