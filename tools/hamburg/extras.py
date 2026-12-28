"""Roundabouts that are on the map, tram lines through the real streets, and what stands about on farms."""
import math, heapq, collections
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon

def rounds(nodes, edges):
    "one-way circles, anticlockwise, with at least three streets joining: [x, s, radius to the middle of the lane, width]; their edges get rb"
    out = []; adj = collections.defaultdict(list); deg = collections.Counter(); seen = set()
    for k, e in enumerate(edges):
        deg.update((e['a'], e['b']))
        if e['one'] and e['cls'] > 0: adj[e['a']].append(k)
    for k0, e0 in enumerate(edges):
        if not e0['one'] or k0 in seen or e0['cls'] < 1: continue
        path = [k0]; e = e0; L = LineString(e['p']).length
        while e['b'] != e0['a'] and len(path) < 14 and L < 230:
            h = e['p'][-1] - e['p'][-2]; best = None
            for j in adj[e['b']]:
                u = edges[j]['p'][1] - edges[j]['p'][0]; t = math.atan2(h[0] * u[1] - h[1] * u[0], h @ u)
                if best is None or t > best[0]: best = (t, j)
            if best is None or best[1] in path: break
            path.append(best[1]); e = edges[best[1]]; L += LineString(e['p']).length
        if e['b'] != e0['a'] or L > 230: continue
        p = np.vstack([edges[j]['p'][:-1] for j in path])
        if len(p) < 5: continue
        q = Polygon(p); r = L / 2 / math.pi; arms = sum(deg[edges[j]['a']] - 2 for j in path)
        if 4 * math.pi * q.area / L ** 2 < 0.84 or arms < 3 or not q.exterior.is_ccw or max(edges[j]['h'].max() for j in path) > 0.05: continue
        for j in path: seen.add(j); edges[j]['rb'] = True; edges[j]['v'] = min(edges[j]['v'], 30)
        c = q.centroid; w = max(edges[j]['w'] for j in path); inr = min(np.hypot(p[:, 0] - c.x, p[:, 1] - c.y)); out.append([round(c.x, 1), round(c.y, 1), round(float(inr - w / 2), 1), arms])
    print('roundabouts', len(out)); return out

LINES = [('1', 'Altona – Wandsbek', [(-3640, -330), (-2050, -60), (-560, -120), (560, 60), (1010, 230), (2500, 700), (5120, 2380)]),
         ('2', 'HafenCity – Barmbek', [(120, -1020), (640, -170), (1010, 230), (1700, 1500), (3300, 3600)])]
def trams(nodes, edges):
    "closed runs there and back, over streets wide enough; no turning on the spot, so each end is a loop round a block"
    out = []; adj = collections.defaultdict(list); geo = [LineString(e['p']) for e in edges]
    for k, e in enumerate(edges): adj[e['a']].append((k, 1)); e['one'] or adj[e['b']].append((k, -1))
    ok = [not e['link'] and 1 <= e['cls'] <= 6 and (e['w'] >= 4.8 if e['one'] else e['w'] >= 6) for e in edges]; tree = STRtree(geo)
    cost = [geo[k].length * {1: 1.3, 2: 1, 3: 1, 4: 1.15, 5: 1.7, 6: 1.6}.get(e['cls'], 9) + 6 for k, e in enumerate(edges)]
    end = lambda k, d: edges[k]['b'] if d > 0 else edges[k]['a']
    def turn(k, d, j, z):
        p = edges[k]['p'][::d]; q = edges[j]['p'][::z]; h = p[-1] - p[-2]; u = q[1] - q[0]; return abs(math.atan2(h[0] * u[1] - h[1] * u[0], h @ u))
    # only streets one can get to and away from again without turning on the spot
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    r, c = [], []
    for k in range(len(edges)):
        if not ok[k]: continue
        for d in ((1,) if edges[k]['one'] else (1, -1)):
            for j, z in adj[end(k, d)]:
                if ok[j] and not (j == k and z == -d) and turn(k, d, j, z) <= 1.95: r.append(k * 2 + (d > 0)); c.append(j * 2 + (z > 0))
    _, lab = connected_components(sp.coo_matrix((np.ones(len(r)), (r, c)), shape=(len(edges) * 2,) * 2), directed=True, connection='strong'); big = np.bincount(lab).argmax(); good = lambda j, z: lab[j * 2 + (z > 0)] == big
    def find(start, goal, near):
        D = {}; prev = {}; Q = []; gx = np.array(goal)
        for s_ in start: D[s_] = 0; heapq.heappush(Q, (0, s_))
        while Q:
            c, (k, d) = heapq.heappop(Q)
            if c > D[(k, d)]: continue
            if (k, d) not in start and geo[k].distance(Point(goal)) < near and geo[k].length > 30:
                r = [(k, d)]
                while r[-1] in prev: r.append(prev[r[-1]])
                return r[::-1]
            for j, z in adj[end(k, d)]:
                if not ok[j] or not good(j, z) or j == k and z == -d: continue
                t = turn(k, d, j, z)
                if t > 1.95: continue
                v = c + cost[j] + (70 * t if t > 0.5 else 0)
                if v < D.get((j, z), 1e18): D[(j, z)] = v; prev[(j, z)] = (k, d); heapq.heappush(Q, (v, (j, z)))
        return None
    for no, name, via in LINES:
        i = min((k for k in tree.query(Point(via[0]).buffer(140)) if ok[k] and good(k, 1) and geo[k].length > 40), key=lambda k: geo[k].distance(Point(via[0]))); cur = [(int(i), 1)]; path = list(cur); bad = False
        for g in via[1:] + via[-2::-1]:
            r = find([path[-1]], g, 40) or find([path[-1]], g, 160)
            if not r: bad = True; print('tram', no, 'no way to', g); continue
            path += r[1:]
        # close the circle: on to the first street, in the first direction
        D = None; q = [(path[-1], None)]; back = {path[-1]: None}; hq = [(0, path[-1])]; dist = {path[-1]: 0}
        while hq:
            c, (k, d) = heapq.heappop(hq)
            if (k, d) == path[0] and c > 0: break
            if c > dist[(k, d)]: continue
            for j, z in adj[end(k, d)]:
                if not ok[j] or not good(j, z) or j == k and z == -d or turn(k, d, j, z) > 1.95: continue
                v = c + cost[j]
                if v < dist.get((j, z), 1e18) or (j, z) == path[0] and path[0] not in back: dist[(j, z)] = v; back[(j, z)] = (k, d); heapq.heappush(hq, (v, (j, z)))
        if path[0] not in back: print('tram', no, 'cannot close'); continue
        r = []; k = back[path[0]]
        while k is not None and k != path[-1]: r.append(k); k = back[k]
        path += r[::-1]; Lm = sum(geo[k].length for k, _ in path)
        # stops: about every 520 m, in the middle of a street long enough for the train
        stops = []; at = 0; last = -400
        for k, d in path:
            L = geo[k].length; m = at + L / 2
            if L > 62 and m - last > 480 and edges[k]['h'].max() < 0.05: stops.append([round(m, 1), edges[k]['name']]); last = m
            at += L
        out.append(dict(no=no, name=name, path=[int(k) * 2 + (d > 0) for k, d in path], stops=stops)); print('tram', no, name, round(Lm / 1000, 1), 'km', len(stops), 'stops', len(path), 'streets, up', sum(edges[k]['h'].max() > 0 for k, _ in path))
    return out

def farms(load, G, water):
    "kinds: 22 silos, 23 bales, 24 a herd, 25 a parked tractor, 26 a farmer, 27 a tractor at work in a field, 28 a muck heap and trough"
    out = []; rng = np.random.default_rng(21); BT, rt, W = G['bt'], G['rt'], STRtree(water); wood = [g for c, k, g in G['land'] if k == 2]; wt = STRtree(wood); n = collections.Counter()
    def spots(g, k, r, road):
        x0, y0, x1, y1 = g.bounds; got = []
        for _ in range(k * 14):
            p = Point(x0 + (x1 - x0) * rng.random(), y0 + (y1 - y0) * rng.random())
            if len(got) >= k: break
            if not g.contains(p) or any(p.distance(q) < r * 2 for q in got) or len(BT.query(p, predicate='dwithin', distance=r)) or len(rt.query(p, predicate='dwithin', distance=road + 5)) or len(W.query(p, predicate='dwithin', distance=r)) or len(wt.query(p, predicate='dwithin', distance=r * 0.6)): continue
            got.append(p)
        return got
    yards = []
    for g, r in load('land_use', ['subtype', 'class']):
        if g.geom_type not in ('Polygon', 'MultiPolygon'): continue
        c = r['class']; g = max(g.geoms, key=lambda q: q.area) if g.geom_type == 'MultiPolygon' else g
        if not len(rt.query(g, predicate='dwithin', distance=170)): continue
        if c == 'farmyard' and g.area > 500:
            yards.append(g)
            for k, m, rad in ((22, 1, 4.5), (25, 2, 3.2), (26, 2, 1.2), (23, 1, 3.5), (28, 1, 3)):
                for p in spots(g, m if g.area > 2500 or k == 26 else (1 if k in (25, 23) else 0), rad, 1): out.append((k, p.x, p.y, rng.random() * 6.28)); n[k] += 1
        elif c == 'meadow' and g.area > 3500 and rng.random() < 0.5:
            for p in spots(g.intersection(shapely.unary_union([G['rg'][i].buffer(120) for i in rt.query(g, predicate='dwithin', distance=110)])) if g.area > 20000 else g, 1 + (g.area > 40000), 14, 4): out.append((24, p.x, p.y, rng.random() * 6.28)); n[24] += 1
        elif c == 'farmland' and g.area > 9000:
            if rng.random() < 0.4:
                for p in spots(g, 1, 38, 3): out.append((27, p.x, p.y, rng.random() * 6.28)); n[27] += 1
            elif rng.random() < 0.5:
                for p in spots(g, 3, 9, 4): out.append((23, p.x, p.y, rng.random() * 6.28)); n[23] += 1
        elif c == 'greenhouse_horticulture' and rng.random() < 0.5:
            for p in spots(g, 1, 1.5, 1): out.append((26, p.x, p.y, rng.random() * 6.28)); n[26] += 1
    print('farms', len(yards), dict(n)); return out, yards
