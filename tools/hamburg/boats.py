"""Where boats go: the cheapest way over the real water between named places, well clear of quays and low bridges."""
import heapq, math
import numpy as np, shapely
from scipy.ndimage import distance_transform_edt, gaussian_filter1d
G = 20
# kind: 0 harbour ferry, 1 barge, 2 container ship, 3 launch or tour boat, 4 sailing boat; there and back unless closed
RUNS = [(2, [(-5900, -900), (-3900, -900), (-3000, -1300), (-3300, -2300)]), (0, [(-5700, -900), (-3500, -760), (-1500, -640), (-420, -1130), (700, -1500)]), (1, [(-5800, -1000), (-1500, -760), (1200, -1750), (2500, -2700)]),
        (0, [(-1500, -640), (-1300, -1100), (-900, -2000)]), (1, [(-3500, -2300), (-3536, -3300), (-3600, -5200), (-3300, -7600), (-1200, -8900)]), (3, [(-1700, -620), (-300, -1130), (900, -1500)]), (3, [(300, 560), (520, 760), (480, 480)]),
        (4, [(760, 1300), (1150, 2100), (900, 2900), (650, 2100)]), (4, [(700, 1500), (1000, 2500), (1250, 1900)]), (3, [(640, 1150), (760, 1900), (800, 3000)]), (1, [(3200, -3500), (4300, -4300), (6200, -5200), (8200, -7600)]), (3, [(3300, -3600), (5200, -4700)])]
def runs(water, geo, edges, area):
    x0, s0, x1, s1 = area.bounds; nx, ns = int((x1 - x0) / G), int((s1 - s0) / G); X = x0 + (np.arange(nx) + 0.5) * G; S = s0 + (np.arange(ns) + 0.5) * G; gx, gs = np.meshgrid(X, S, indexing='ij'); pt = shapely.points(gx.ravel(), gs.ravel())
    ok = np.zeros(nx * ns, bool); t = shapely.STRtree(pt)
    big = [w for w in water if w.area > 4000]; _, k = t.query(np.array(big, dtype=object), predicate='intersects'); ok[k] = True
    low = [g.buffer(e['w'] / 2 + 5) for g, e in zip(geo, edges) if min(e['h']) < 5]; _, k = t.query(np.array(low, dtype=object), predicate='intersects'); ok[k] = False
    ok = ok.reshape(nx, ns); d = distance_transform_edt(ok) * G; out = []
    def snap(p, need):
        i, j = int((p[0] - x0) / G), int((p[1] - s0) / G); a = np.argwhere(d >= need); q = np.hypot(a[:, 0] - i, a[:, 1] - j); m = q.argmin(); return tuple(a[m]) if q[m] * G < 500 else None
    def way(a, b, need):
        c = {a: 0}; pv = {}; Q = [(0, a)]
        while Q:
            v, n = heapq.heappop(Q)
            if n == b: break
            if v > c[n] + 1e-6: continue
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    m = (n[0] + di, n[1] + dj)
                    if m == n or not (0 <= m[0] < nx and 0 <= m[1] < ns) or d[m] < need: continue
                    u = v + math.hypot(di, dj) * (1 + 50 / d[m])
                    if u < c.get(m, 1e18): c[m] = u; pv[m] = n; heapq.heappush(Q, (u, m))
        else: return None
        r = [b]
        while r[-1] != a: r.append(pv[r[-1]])
        return r[::-1]
    for kind, P in RUNS:
        need = (18, 18, 45, 14, 18)[kind]; N = [snap(p, need) for p in P]; closed = kind == 4 or P[0] == (300, 560); N = [n for n in N if n]
        if len(N) < 2: print('boat run', kind, P[0], 'no water'); continue
        if closed: N.append(N[0])
        L = [N[0]]; good = True
        for a, b in zip(N, N[1:]):
            w = way(tuple(map(int, a)), tuple(map(int, b)), need)
            if w is None: print('boat run', kind, 'no way', a, b); good = len(L) > 20; break
            L += w[1:]
        if len(L) < 8: continue
        q = np.array([(X[i], S[j]) for i, j in L]); q = gaussian_filter1d(q, 5, axis=0, mode='wrap' if closed else 'nearest'); q = np.array(shapely.LineString(q).simplify(1.5).coords); out.append([kind, int(closed), [[round(float(a)), round(float(b))] for a, b in q]]); print('boat run', kind, 'points', len(q), 'm', round(shapely.LineString(q).length))
    return out
