"""The one big thing in the game's Hamburg that is not on the map: the Hamburger Ring, a motorway all the way round.
It is laid where it takes the fewest houses, crosses everything on bridges, and has exits (two small roundabouts on the
crossing road) wherever there is room. Also here: a few country crossroads turned into roundabouts."""
import math, collections
import numpy as np, shapely, shapely.ops
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon

HALF = 10.0          # from the middle of the ring to the middle of one carriageway
C0, AX, BX = (5500, -4500), 11000, 9550
CENTRE = (500, 600, 4900, 3500)   # the city, an oval: the ring goes round it

def line(houses, roads, rcls, water, rails):
    "closed centre line: the cheapest way round, in stretched polar coordinates"
    NT, NR = 900, 90; th = np.arange(NT) * 2 * math.pi / NT; rho = np.linspace(0.55, 0.995, NR)
    sq = (abs(np.cos(th)) ** 3 + abs(np.sin(th)) ** 3) ** (-1 / 3); X = C0[0] + AX * rho[None] * (sq * np.cos(th))[:, None]; Y = C0[1] + BX * rho[None] * (sq * np.sin(th))[:, None]; pt = shapely.points(X.ravel(), Y.ravel()); cost = np.ones(len(pt))
    ht = STRtree(houses); a = np.array([h.area for h in houses]); i, k = ht.query(pt, predicate='dwithin', distance=38); np.add.at(cost, i, 2.2 + np.minimum(a[k], 4000) / 160)
    i, k = STRtree(roads).query(pt, predicate='dwithin', distance=26); np.add.at(cost, i, np.where(np.array(rcls)[k] < 2, 5.0, 0.7))
    i, k = STRtree(rails).query(pt, predicate='dwithin', distance=26); np.add.at(cost, i, 1.5)
    i, k = STRtree(water).query(pt, predicate='intersects'); np.add.at(cost, i, np.minimum(3.0, 1.2))
    cost[((X.ravel() - CENTRE[0]) / CENTRE[2]) ** 2 + ((Y.ravel() - CENTRE[1]) / CENTRE[3]) ** 2 < 1] = 1e4
    cost = np.where(cost < 1e4, np.minimum(cost, 60), 1e4).reshape(NT, NR) * (rho[None] ** 1.0)
    best = None; J = np.arange(NR)
    for start in range(0, NR, 6):       # closed: try each start radius, come back to it
        D = np.full(NR, 1e9); D[start] = 0; B = np.zeros((NT, NR), int)
        for t in range(1, NT + 1):
            opt = np.stack([np.concatenate([np.full(max(0, s), 1e9), D[max(0, -s):NR - max(0, s)], np.full(max(0, -s), 1e9)]) + abs(s) * 0.45 for s in range(-2, 3)]); m = opt.argmin(0); D = opt[m, J] + cost[t % NT]; B[t % NT] = J - (m - 2)
        if best is None or D[start] < best[0]:
            r = start; path = []
            for t in range(NT, 0, -1): path.append(r); r = B[t % NT][r]
            best = (D[start], path[::-1])
    r = np.array(best[1]); r = np.roll(r, 1); p = np.column_stack([X[np.arange(NT), r], Y[np.arange(NT), r]])
    from scipy.ndimage import gaussian_filter1d
    # smooth until no bend is tighter than 550 m
    for sg in (3, 4, 5, 6, 8, 10, 13):
        q = gaussian_filter1d(p, sg, axis=0, mode='wrap'); d = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([q, q[:1]]), axis=0).T))]; n = int(d[-1] / 24); u = np.arange(n) * d[-1] / n; q = np.column_stack([np.interp(u, d, np.r_[q[:, k], q[0, k]]) for k in (0, 1)]); q = gaussian_filter1d(q, 3, axis=0, mode='wrap')
        v = np.roll(q, -4, 0) - q; h = np.unwrap(np.arctan2(v[:, 1], v[:, 0])); dh = np.angle(np.exp(1j * (np.roll(h, -4) - h))); R = 4 * d[-1] / n / np.maximum(np.abs(dh), 1e-6).max()
        if R > 550: break
    print('ring', round(d[-1] / 1000, 1), 'km, tightest bend', round(R), 'm, cost', round(best[0])); return q

def offset(q, o):
    t = np.roll(q, -1, 0) - np.roll(q, 1, 0); t /= np.hypot(*t.T)[:, None]; return q + np.column_stack([t[:, 1], -t[:, 0]]) * o    # + = right of travel = outside

def curve(p0, t0, p1, t1, k=0.42):
    d = float(np.hypot(*(p1 - p0))); a, b = p0 + t0 * d * k, p1 - t1 * d * k; n = max(6, int(d / 14)); u = np.linspace(0, 1, n + 1)[:, None]
    return (1 - u) ** 3 * p0 + 3 * (1 - u) ** 2 * u * a + 3 * (1 - u) * u * u * b + u ** 3 * p1

class Work:
    "nodes and edges that can be cut and joined"
    def __init__(s, nodes, edges): s.nodes = [np.asarray(n, float) for n in nodes]; s.edges = edges; s.new = []
    def node(s, p): s.nodes.append(np.asarray(p, float)); return len(s.nodes) - 1
    def split(s, e, d):
        "cut edge e at d metres: e keeps the first part; returns (node, second part)"
        p = e['p']; D = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; i = min(len(p) - 2, max(0, int(np.searchsorted(D, d) - 1))); t = (d - D[i]) / max(1e-6, D[i + 1] - D[i]); c = p[i] + (p[i + 1] - p[i]) * t; n = s.node(c); lv = e['lev']
        f = dict(e); f['a'] = n; f['p'] = np.vstack([c[None], p[i + 1:]]); f['lev'] = np.r_[max(lv[i], lv[i + 1]) if min(lv[i], lv[i + 1]) else 0, lv[i + 1:]]; e['b'] = n; e['p'] = np.vstack([p[:i + 1], c[None]]); e['lev'] = np.r_[lv[:i + 1], f['lev'][0]]; s.edges.append(f); return n, f
    def add(s, a, b, p, cls, one, w, lanes, v, name, link=False, lev=None, **k):
        p = np.asarray(p, float).copy(); p[0] = s.nodes[a]; p[-1] = s.nodes[b]; out = [p[0]]; L = [0 if lev is None else lev[0]]
        for i in range(1, len(p)): n = max(1, math.ceil(np.hypot(*(p[i] - p[i - 1])) / 24)); out += [p[i - 1] + (p[i] - p[i - 1]) * j / n for j in range(1, n + 1)]; L += [0 if lev is None else max(lev[i - 1], lev[i]) if j < n else lev[i] for j in range(1, n + 1)]
        e = dict(a=a, b=b, p=np.array(out), lev=np.array(L), cls=cls, one=one, link=link, w=w, lanes=lanes, name=name, v=v, **k); s.edges.append(e); s.new.append(e)
        if 'over' in e: D, z = e.pop('over'); E = np.r_[0, np.cumsum(np.hypot(*np.diff(e['p'], axis=0).T))]; e['need'] = np.interp(E * D[-1] / E[-1], D, z) * (np.interp(E * D[-1] / E[-1], D, (z > 0).astype(float)) > 0.6)
        return e

def roundabout(W, n, r, blocked, arms=None):
    "node n becomes a circle; False if there is no room"
    c = W.nodes[n]; arms = [e for e in W.edges if e['a'] == n or e['b'] == n]
    if len(arms) < 3 or any(e['a'] == e['b'] or LineString(e['p']).length < r + 22 or e['one'] and not e['link'] for e in arms) or blocked(c, r + 7, arms): return False
    cut = []
    for e in arms:
        g = LineString(e['p']); L = g.length; end = e['b'] == n; p = np.array(g.interpolate(L - r if end else r).coords[0]); u = p - c; u = u / np.hypot(*u); cut.append((math.atan2(u[1], u[0]) % (2 * math.pi), e, end, c + u * r))
    cut.sort(key=lambda q: q[0])
    if min((b[0] - a[0]) % (2 * math.pi) for a, b in zip(cut, cut[1:] + cut[:1])) < 0.62: return False
    ids = []
    for a, e, end, p in cut:
        D = np.r_[0, np.cumsum(np.hypot(*np.diff(e['p'], axis=0).T))]; i = W.node(p); ids.append(i)
        k = D < D[-1] - r - 2 if end else D > r + 2
        if 'need' in e: e['need'] = np.r_[e['need'][k], 0] if end else np.r_[0, e['need'][k]]
        if end: e['p'] = np.vstack([e['p'][k], p[None]]); e['lev'] = np.r_[e['lev'][k], 0]; e['b'] = i
        else: e['p'] = np.vstack([p[None], e['p'][k]]); e['lev'] = np.r_[0, e['lev'][k]]; e['a'] = i
    cl = min(4, max(3, min(e['cls'] for _, e, _, _ in cut if not e['link']))) if any(not e['link'] for _, e, _, _ in cut) else 4; nm = max((e['name'] for _, e, _, _ in cut), key=len)
    for k in range(len(cut)):
        a0, a1 = cut[k][0], cut[(k + 1) % len(cut)][0]; da = (a1 - a0) % (2 * math.pi); m = max(3, int(da * r / 3.2)); t = a0 + np.linspace(0, da, m + 1); W.add(ids[k], ids[(k + 1) % len(cut)], np.column_stack([c[0] + r * np.cos(t), c[1] + r * np.sin(t)]), cl, True, 5.8, 1, 30, nm, rb=True)
    return True

def build(nodes, edges, houses, water, rails, area):
    big = [h for h in houses if h.area > 70]; W = Work(nodes, edges); geo = [LineString(e['p']) for e in edges]; q = line(big, geo, [e['cls'] for e in edges], [w for w in water if w.area > 1500], [r for r, _ in rails]); n = len(q); mid = LineString(np.vstack([q, q[:1]])); LEN = mid.length; st = LEN / n
    bt = STRtree(houses); rl = STRtree([r for r, _ in rails])
    # how high each point of the ring has to be: over roads, railways and water
    under = 0; lev = np.zeros(n, int); need = np.zeros(n); seg = [LineString([q[i], q[(i + 1) % n]]).buffer(17, cap_style='flat') for i in range(n)]
    pc = []; pl = []; ph = []
    for e, g in zip(edges, geo):
        for i in range(len(e['p']) - 1): pc.append(LineString(e['p'][i:i + 2])); pl.append(max(e['lev'][i], e['lev'][i + 1])); ph.append(float(max(e['h'][i], e['h'][i + 1])) if 'h' in e else 5.8 * pl[-1]); pm = 0
    for a, b in zip(*STRtree(pc).query(seg, predicate='intersects')):
        if ph[b] > 13: under += 1; continue      # a high bridge: the ring goes beneath it
        lev[a] = max(lev[a], pl[b] + 1); need[a] = max(need[a], ph[b] + 6.0)
    for a, b in zip(*STRtree([r for r, _ in rails]).query(seg, predicate='intersects')): lev[a] = max(lev[a], rails[b][1] + 1); need[a] = max(need[a], 6.6 * (rails[b][1] + 1))
    for a, b in zip(*STRtree(water).query(seg, predicate='intersects')):
        if water[b].area < 900: continue
        w = water[b].intersection(mid.buffer(400)).area > 60000 and water[b].intersection(seg[a]).area > 300; lev[a] = max(lev[a], 1); need[a] = max(need[a], 11 if w else 3.4)
    for i in range(n):
        if need[i]: need[i - 1] = max(need[i - 1], need[i] * 0.999); need[(i + 1) % n] = max(need[(i + 1) % n], need[i] * 0.999)
    # exits: roads that cross it well, with room for the ramps
    old = STRtree(geo); wt = STRtree(water); L4 = lambda a, b: abs((a - b + LEN / 2) % LEN - LEN / 2); adj = collections.defaultdict(list)
    for k, e in enumerate(edges): adj[e['a']].append(k); adj[e['b']].append(k)
    P = lambda m: np.array(mid.interpolate(m % LEN).coords[0]); T = lambda m: (lambda v: v / np.hypot(*v))(P(m + 6) - P(m - 6)); side_of = lambda m, side: P(m) + np.array([T(m)[1], -T(m)[0]]) * side * HALF
    def walk(k, d, sgn, far):
        "along a road from a point on it: (edge, metres on it, place, direction) after `far` metres, straight on at every junction; and the edges used"
        used = [k]
        while True:
            e, g = edges[k], geo[k]; left = g.length - d if sgn > 0 else d
            if far <= left - 1e-6:
                d += sgn * far; a, b = (np.array(g.interpolate(max(0, min(g.length, d + z))).coords[0]) for z in (-2, 2)); t = (b - a) * sgn; return k, d, np.array(g.interpolate(d).coords[0]), t / (np.hypot(*t) or 1), used
            far -= left; nd = e['b'] if sgn > 0 else e['a']; p = e['p'] if sgn > 0 else e['p'][::-1]; h = p[-1] - p[-2]; h = h / np.hypot(*h); best = None
            for j in adj[nd]:
                f = edges[j]
                for z in (1, -1):
                    if j == k or (f['a'] if z > 0 else f['b']) != nd or f['one'] and z * (1 if not e['one'] else sgn) < 0 or f['link'] and not e['link']: continue
                    q_ = f['p'] if z > 0 else f['p'][::-1]; u = q_[1] - q_[0]; c = float(u @ h / np.hypot(*u))
                    if c > 0.8 and (best is None or c > best[0]): best = (c, j, z)
            if best is None: return None
            _, k, sgn = best; d = 0.0 if sgn > 0 else geo[k].length; used.append(k)
    up = []
    def clear(r, mine, way, trim=(0, 0)):
        "is there room for this ramp?"
        L0 = LineString(r); inner = shapely.ops.substring(L0, 14, L0.length - 14)
        if any(inner.crosses(geo[j]) for j in old.query(inner, predicate='crosses') if j in mine or trim[0] or trim[1]): return 'road'
        l = shapely.ops.substring(L0, trim[0], L0.length - trim[1]); b = l.buffer(5.5); d0 = [L0.project(Point(p)) for p in r]; up.clear()
        for j in old.query(b, predicate='intersects'):
            if j in mine: continue
            c = geo[j].intersection(b); a_ = [L0.project(Point(p)) for q_ in getattr(c, 'geoms', [c]) for p in q_.coords]; lo, hi = min(a_) - 9, max(a_) + 9; road = hi if way == 0 else L0.length - lo
            if L0.length - road < 122 + 45 * max(0, max(edges[j]['lev'])) + 40: return 'road'
            up.append((lo, hi, max(edges[j]['lev']) + 1 + (float(edges[j]['h'].max()) > 6.2) * 0.4 if 'h' in edges[j] else max(edges[j]['lev']) + 1))
        for j in rl.query(l, predicate='dwithin', distance=5):
            c = rails[j][0].intersection(b); a_ = [L0.project(Point(p)) for q_ in getattr(c, 'geoms', [c]) if hasattr(q_, 'coords') for p in q_.coords]
            if not a_: continue
            lo, hi = min(a_) - 9, max(a_) + 9
            if L0.length - (hi if way == 0 else L0.length - lo) < 150: return 'rail'
            up.append((lo, hi, rails[j][1] + 1.14))
        h = bt.query(l, predicate='dwithin', distance=6)
        if len(h) > 7 or sum(houses[j].area for j in h) > 1800: return 'houses'
        if sum(water[j].intersection(b).area for j in wt.query(b)) > 90: return 'water'
        v = np.diff(r, axis=0); h = np.unwrap(np.arctan2(v[:, 1], v[:, 0])); ln = np.hypot(*v.T)
        return 'bend' if (np.abs(np.diff(h)) / (ln[1:] + ln[:-1]) * 2 > 1 / 26).any() else ''
    jobs = []; taken = []; ramps = []; names = []      # ramps: (from, to, points): 'r', metres, side on the ring; 'e', edge, metres on a road
    cross = []
    for k in old.query(mid, predicate='intersects'):
        e = edges[k]; x = geo[k].intersection(mid)
        for p in (x.geoms if hasattr(x, 'geoms') else [x]):
            if p.geom_type == 'Point' and not e['link']: cross.append((e['cls'], k, geo[k].project(p), mid.project(p)))
    cross.sort(); lost = collections.Counter()
    for cl, k, d, m in cross:       # motorways: four ramps, each turning right
        e = edges[k]
        if cl > 1 or not e['one']: continue
        n0 = len(ramps)
        for side in (1, -1):
            for way in (0, 1):      # 0 from the ring to the road, 1 from the road to the ring
                why = ''
                for far in (420, 520, 640, 340, 780):
                    w = walk(k, d, 1 if way == 0 else -1, far)
                    if not w: why = 'end'; continue
                    j, dj, c, t, used = w; t = t if way == 0 else -t; u = T(m) * side; cr = u[0] * t[1] - u[1] * t[0]
                    if (cr if way == 0 else -cr) > -0.35: why = 'side'; break
                    s_ = far * side * (-1 if way == 0 else 1); rp = side_of(m + s_, side); rt = T(m + s_) * side
                    if any(L4(m + s_, t_) < 130 for t_ in [r[3] for r in ramps if r[4] == side]): why = 'near'; continue
                    r = curve(rp, rt, c, t, 0.45) if way == 0 else curve(c, t, rp, rt, 0.45); why = clear(r, set(used) | {k}, way, (0, 60) if way == 0 else (60, 0))
                    if not why: ramps.append((way, j, dj, m + s_, side, r, 'mw', up[:])); break
                if why: lost[why] += 1
        if len(ramps) > n0: taken.append(m); names.append(f"{e['name'] or 'motorway'} {len(ramps) - n0}")
    print('motorway ramps', len(ramps), dict(lost), names); names = []; lost.clear()
    cross.sort(key=lambda c: ([9, 9, 0, 1, 2, 4, 3, 9][c[0]], c[1]))
    for cl, k, d, m in cross:
        e = edges[k]
        if cl < 2 or cl == 7 or any(L4(m, t) < (1500 if cl < 5 else 2600) for t in taken): continue
        a, b = (np.array(geo[k].interpolate(max(0, min(geo[k].length, d + z))).coords[0]) for z in (-2, 2)); tr = (b - a) / np.hypot(*(b - a)); tm = T(m); cr = tm[0] * tr[1] - tm[1] * tr[0]
        if abs(cr) < 0.5: continue
        got = []
        for side in (1, -1):
            best = []
            for near in (60, 75, 95, 120, 150, 190, 240, 300):
                w = walk(k, d, (-1 if cr > 0 else 1) * side, near / abs(cr))
                if not w: continue
                j, dj, c, t, used = w; u = T(m) * side; mine = set(used); rs = []
                if not 9 < dj < geo[j].length - 9 or max(edges[j]['lev']) > 0: continue
                for way in (0, 1):
                    for far in (330, 420, 270, 520, 640, 760):
                        s_ = far * side * (-1 if way == 0 else 1)
                        if any(L4(m + s_, r[3]) < 130 for r in ramps if r[4] == side): continue
                        rp = side_of(m + s_, side); rt = T(m + s_) * side; r = curve(rp, rt, c - u * 13, u, 0.4) if way == 0 else curve(c + u * 13, u, rp, rt, 0.4); r = np.vstack([r, c[None]]) if way == 0 else np.vstack([c[None], r]); y = clear(r, mine, way)
                        if not y: rs.append((way, j, dj, m + s_, side, r, 'x', up[:])); break
                        lost[y] += 1
                if len(rs) > len(best): best = rs
                if len(best) == 2: break
            got += best
        if len(got) >= 2: ramps += got; taken.append(m); names.append(f"{e['name']} {len(got)}")
    print('exits', len(names), names, dict(lost))
    # the two carriageways, cut where ramps leave and join
    at_ring = {}
    for side in (1, -1):
        cuts = [(r[3] % LEN, i) for i, r in enumerate(ramps) if r[4] == side]; gap = sorted(c[0] for c in cuts); fill = []
        for a, b in zip(gap, gap[1:] + [gap[0] + LEN]):
            z = int((b - a) // 1400); fill += [((a + (b - a) * j / (z + 1)) % LEN, -1) for j in range(1, z + 1)]
        cuts = sorted(cuts + fill); o = offset(q, HALF * side); at = np.arange(n) * st; ids = []
        pos = lambda m: np.array([np.interp(m, np.r_[at, LEN], np.r_[o[:, j], o[0, j]]) for j in (0, 1)])
        for c in cuts: ids.append(W.node(pos(c[0])))
        for j in range(len(cuts)):
            a, b = cuts[j][0], cuts[(j + 1) % len(cuts)][0]; b += LEN if b <= a else 0; ks = [i for i in range(math.ceil(a / st + 0.15), math.floor(b / st - 0.15) + 1)]; p = np.vstack([W.nodes[ids[j]][None], o[[i % n for i in ks]].reshape(-1, 2), W.nodes[ids[(j + 1) % len(cuts)]][None]]); idx = [int(a / st) % n] + [i % n for i in ks] + [int(b / st) % n]; lv = lev[idx]; nd = need[idx]; A, B = ids[j], ids[(j + 1) % len(cuts)]
            if side < 0: p = p[::-1]; lv = lv[::-1]; nd = nd[::-1]; A, B = B, A
            e = W.add(A, B, p, 0, True, 11.5, 3, 130, 'Hamburger Ring', lev=lv, ring=True); D = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; E = np.r_[0, np.cumsum(np.hypot(*np.diff(e['p'], axis=0).T))]; e['need'] = np.interp(E, D, nd) * (np.interp(E, D, (nd > 0).astype(float)) > 0.99)
        for c, i in zip(cuts, ids):
            if c[1] >= 0: at_ring[c[1]] = i
    parts = collections.defaultdict(list); term = {}; onroad = {}
    for i, (way, j, dj, _, _, r, kind, over) in enumerate(ramps):
        D = np.r_[0, np.cumsum(np.hypot(*np.diff(r, axis=0).T))]; nd_ = np.array([max([5.8 * v for lo, hi, v in over if lo - 8 <= d_ <= hi + 8], default=0) for d_ in D])
        key = (j, round(dj, 1))
        if key not in onroad:
            if not parts[j]: parts[j] = [(0.0, edges[j])]
            base, e = [p_ for p_ in parts[j] if p_[0] < dj][-1]; nd, f = W.split(e, dj - base); parts[j].append((dj, f)); parts[j].sort(key=lambda p_: p_[0]); onroad[key] = nd
        nd = onroad[key]; term[nd] = kind
        if way == 0: W.add(at_ring[i], nd, r, 0, True, 5.6, 1, 60, '', link=True, ramp=True, lev=np.ceil(nd_ / 6.7).astype(int), over=(D, nd_))
        else: W.add(nd, at_ring[i], r, 0, True, 5.6, 1, 60, '', link=True, ramp=True, lev=np.ceil(nd_ / 6.7).astype(int), over=(D, nd_))
    done = 0; term = [k_ for k_, v in term.items() if v == 'x']
    for nd in term:
        for r in (17, 14.5):
            if roundabout(W, nd, r, lambda c, r_, arms: len(bt.query(Point(c), predicate='dwithin', distance=r_ - 4)) or any(geo[j].distance(Point(c)) < r_ and not any(LineString(x['p']).distance(geo[j]) < 0.5 for x in arms) for j in old.query(Point(c).buffer(r_)))): done += 1; break
    # country crossroads
    deg = collections.defaultdict(list)
    for e in W.edges: deg[e['a']].append(e); deg[e['b']].append(e)
    rng = np.random.default_rng(4); spots = []; made = []
    for nd, arms in deg.items():
        if nd in term or len(arms) < 3 or len(arms) > 4 or any(x['link'] or x['one'] or x['cls'] < 2 or max(x['lev']) > 0 for x in arms) or sum(x['cls'] <= 4 for x in arms) < 2 or nd >= len(nodes): continue
        spots.append((sum(x['cls'] for x in arms) / len(arms), nd))
    for _, nd in sorted(spots):
        c = W.nodes[nd]
        if len(made) >= 26 or any(np.hypot(*(c - m)) < 1300 for m in made): continue
        if not area.contains(Point(c).buffer(60)) or mid.distance(Point(c)) < 60: continue
        if roundabout(W, nd, 15.5, lambda c, r_, arms: len(bt.query(Point(c), predicate='dwithin', distance=r_)) or sum(geo[j].distance(Point(c)) < r_ + 4 for j in old.query(Point(c).buffer(r_ + 4))) > len(arms) or any(water[j].distance(Point(c)) < r_ for j in wt.query(Point(c).buffer(r_))) or len(rl.query(Point(c), predicate='dwithin', distance=r_ + 8))): made.append(c)
    print('roundabouts at exits', done, 'of', len(term), 'in the country', len(made)); corridor = shapely.unary_union([LineString(e['p']).buffer(15 if e.get('ring') else 5.5) for e in W.new])
    used = sorted({x for e in W.edges for x in (e['a'], e['b'])}); mp = {o: i for i, o in enumerate(used)}
    for e in W.edges: e['a'] = mp[e['a']]; e['b'] = mp[e['b']]
    return np.array([W.nodes[i] for i in used]), W.edges, corridor, q
