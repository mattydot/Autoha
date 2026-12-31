"""Turns OpenStreetMap data (as published by Overture Maps, see fetch.py) into the game's Hamburg:
   assets/hamburg/world.bin   python build.py <folder with the .parquet files> [out folder]
Coordinates: x = metres east, s = metres north of the Rathaus; true scale. (c) OpenStreetMap contributors, ODbL.

The ground is one flat jigsaw: road surface, pavement, water and land never overlap, so nothing flickers and a
junction is simply where the street surfaces have grown together. Only bridges and their ramps leave the plane.
The game lays that jigsaw over the hills afterwards: terrain() packs a grid of ground heights every 50 m, made from the
Copernicus GLO-30 elevation model (dem/N53_00_E009.tif and dem/N53_00_E010.tif in the data folder)."""
import sys, os, json, struct, zlib, heapq, math, collections, multiprocessing as mp
import numpy as np, shapely, pyarrow.parquet as pq, mapbox_earcut as earcut
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import ring, extras, boats, tidy, infill

SRC = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/hamburg')
LON0, LAT0 = 9.9920, 53.5503; KX, KY = math.cos(math.radians(LAT0)) * 111320, 111195
X0, X1, S0, S1 = -6000, 6500, -8000, 5500; T = 500; NX, NS = (X1 - X0) // T, (S1 - S0) // T
AREA = box(X0, S0, X1, S1)
P = lambda lon, lat: ((lon - LON0) * KX, (lat - LAT0) * KY)
def geoms(col): return shapely.transform(shapely.from_wkb(np.array(col, dtype=object)), lambda c: np.column_stack([(c[:, 0] - LON0) * KX, (c[:, 1] - LAT0) * KY]))
def load(name, cols):
    t = pq.read_table(f'{SRC}/{name}.parquet', columns=['geometry'] + cols); g = geoms(t.column('geometry').to_pylist()); rows = t.select(cols).to_pylist()
    keep = shapely.intersects(g, AREA); return [(a, r) for a, r, k in zip(g, rows, keep) if k]

CLS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']
# width in metres [one way, two way] and lanes per direction; links are narrower
W = {'motorway': (11.5, 15), 'trunk': (8, 14), 'primary': (7.2, 11), 'secondary': (6.6, 9.4), 'tertiary': (5.6, 7.6), 'residential': (4.8, 6.2), 'unclassified': (4.8, 6), 'living_street': (4.6, 5.4), 'alley': (4.3, 5)}
LANES = {'motorway': 3, 'trunk': 2, 'primary': 2, 'secondary': 2, 'tertiary': 1, 'residential': 1, 'unclassified': 1, 'living_street': 1, 'alley': 1}
SPEED = {'motorway': 120, 'trunk': 80, 'primary': 50, 'secondary': 50, 'tertiary': 50, 'residential': 30, 'unclassified': 50, 'living_street': 20, 'alley': 20}

# back alleys: service lanes that lead through from one street to another, in the quarters where the night life is
ALLEY = [(-2200, 0, 950), (-1990, 1300, 750), (200, -100, 950), (1400, 500, 650), (-3650, -150, 700)]
def alleys(segs, use):
    G = [q['g'] for q in segs]; main = STRtree(G); E = {}; P = {}; inside = lambda p: any(math.hypot(p.x - x, p.y - y) < d for x, y, d in ALLEY)
    # the service lanes as a graph, cut at every place where something meets them
    for g, r in load('segment', ['class', 'subtype', 'level_rules', 'connectors', 'road_flags']):
        if r['subtype'] != 'road' or r['class'] != 'service' or g.geom_type != 'LineString' or r['level_rules'] or not inside(g.centroid): continue
        if any('is_tunnel' in f['values'] or 'is_bridge' in f['values'] for f in r['road_flags'] or []): continue
        con = sorted((q['at'], q['connector_id']) for q in r['connectors'])
        for (a, ia), (b, ib) in zip(con, con[1:]):
            h = substring(g, a, b, normalized=True)
            if ia == ib or h.geom_type != 'LineString' or h.length < 1: continue
            for i, j, l in ((ia, ib, h), (ib, ia, h.reverse())): E.setdefault(i, []).append((j, l))
    # from every street node through the lanes to the next street, the shortest way there
    cand = []
    for a in [i for i in E if use.get(i, 0) > 0]:
        D = {a: 0}; back = {}; Q = [(0, a)]
        while Q:
            d, i = heapq.heappop(Q)
            if d > D.get(i, 1e9) or (i != a and use.get(i, 0) > 0): continue
            for j, l in E[i]:
                n = d + l.length
                if n < 300 and n < D.get(j, 1e9): D[j] = n; back[j] = (i, l); heapq.heappush(Q, (n, j))
        for b in D:
            if b <= a or use.get(b, 0) < 1: continue
            c = []; i = b
            while i != a: j, l = back[i]; c = list(l.coords) + c[1:]; i = j
            h = LineString(c)
            if h.length > 34 and h.length < 2.0 * math.dist(h.coords[0], h.coords[-1]) and h.is_simple: cand.append((h.length, a, b, h))
    # not one that only runs along beside a street or another alley
    taken = []
    for L, a, b, h in sorted(cand, key=lambda q: q[0]):
        pts = [h.interpolate(h.length * k / 10) for k in range(2, 9)]
        if sum(any(G[int(j)].distance(p) < 8 for j in main.query(p.buffer(8))) or any(t.distance(p) < 8 for t in taken) for p in pts) > 2: continue
        taken.append(h); segs.append(dict(g=h, cls='alley', link=False, one=True, rev=False, con=[(0.0, a), (1.0, b)], lv=[], name='', v=0))
        for q in (a, b): use[q] += 1
    print('alleys', len(taken), round(sum(t.length for t in taken)), 'm')

def roads():
    segs = []; use = collections.Counter()
    for g, r in load('segment', ['class', 'subtype', 'names', 'road_flags', 'level_rules', 'connectors', 'speed_limits', 'access_restrictions']):
        if r['subtype'] != 'road' or r['class'] not in CLS or g.geom_type != 'LineString' or g.length < 1: continue
        fw = bw = True; closed = False
        for a in r['access_restrictions'] or []:
            w = a['when'] or {}
            if a['access_type'] == 'denied' and not w.get('during') and not w.get('mode') and not w.get('using') and not w.get('vehicle'):
                if w.get('heading') == 'backward': bw = False
                elif w.get('heading') == 'forward': fw = False
                elif not w.get('recognized') and not a.get('between'): closed = True
        if closed or not (fw or bw): continue
        fl = r['road_flags'] or []; tun = sum(((f['between'] or [0, 1])[1] - (f['between'] or [0, 1])[0]) * g.length for f in fl if 'is_tunnel' in f['values'])
        if tun > 450: continue
        link = any('is_link' in f['values'] for f in fl)
        con = sorted((c['at'], c['connector_id']) for c in r['connectors'])
        v = [s['max_speed']['value'] for s in r['speed_limits'] or [] if s.get('max_speed') and s['max_speed'].get('value')]
        segs.append(dict(g=g, cls=r['class'], link=link, one=not (fw and bw), rev=not fw, con=con, lv=r['level_rules'] or [], name=(r['names'] or {}).get('primary') or '', v=min(v) if v else 0))
        for i in {c[1] for c in con}: use[i] += 1
    alleys(segs, use)
    nid = {}; nodes = []; edges = []
    for s in segs:
        g = s['g']; cut = [c for k, c in enumerate(s['con']) if k in (0, len(s['con']) - 1) or use[c[1]] > 1]
        for (a, ia), (b, ib) in zip(cut, cut[1:]):
            if b - a < 1e-7: continue
            ln = substring(g, a, b, normalized=True)
            if ln.geom_type != 'LineString' or ln.length < 0.5: continue
            c = np.array(ln.simplify(0.25).coords)
            # points at most 24 m apart, so a ramp has somewhere to bend
            out = [c[0]]
            for p, q in zip(c, c[1:]): n = max(1, math.ceil(np.hypot(*(q - p)) / 24)); out += [p + (q - p) * k / n for k in range(1, n + 1)]
            c = np.array(out); d = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; f = a + (b - a) * d / d[-1]
            lev = np.zeros(len(c), int)
            for L in s['lv']:
                x, y = L['between'] or (0, 1); lev[(f >= x - 1e-6) & (f <= y + 1e-6)] = max(0, L['value'])
                if L['value'] > 0 and not ((f >= x) & (f <= y)).any(): lev[np.argmin(abs(f - (x + y) / 2))] = L['value']
            for i, p in ((ia, c[0]), (ib, c[-1])):
                if i not in nid: nid[i] = len(nodes); nodes.append(p)
            A, B = nid[ia], nid[ib]
            if s['rev']: c = c[::-1]; lev = lev[::-1]; A, B = B, A
            w = W[s['cls']][0 if s['one'] else 1]; lanes = LANES[s['cls']]
            if s['link']: w = 5.6 if s['one'] else 8; lanes = 1
            edges.append(dict(a=A, b=B, p=c, lev=lev, cls=CLS.index('living_street' if s['cls'] == 'alley' else s['cls']), one=s['one'], link=s['link'], w=w, lanes=lanes, name=s['name'], v=s['v'] or (60 if s['link'] else SPEED[s['cls']])))
    # keep what can be driven to AND away from: the biggest strongly connected piece
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    r = [e['a'] for e in edges] + [e['b'] for e in edges if not e['one']]; c = [e['b'] for e in edges] + [e['a'] for e in edges if not e['one']]
    _, lab = connected_components(sp.coo_matrix((np.ones(len(r)), (r, c)), shape=(len(nodes),) * 2), directed=True, connection='strong')
    big = np.bincount(lab).argmax(); edges = [e for e in edges if lab[e['a']] == big and lab[e['b']] == big and AREA.contains(LineString(e['p']))]
    r = [e['a'] for e in edges]; _, lab = connected_components(sp.coo_matrix((np.ones(len(r)), (r, [e['b'] for e in edges])), shape=(len(nodes),) * 2), directed=True, connection='weak')
    big = np.bincount(lab[[e['a'] for e in edges]]).argmax(); edges = [e for e in edges if lab[e['a']] == big]
    used = sorted({e['a'] for e in edges} | {e['b'] for e in edges}); m = {o: i for i, o in enumerate(used)}
    for e in edges: e['a'] = m[e['a']]; e['b'] = m[e['b']]
    nodes = np.array([nodes[o] for o in used]); return nodes, edges

def heights(nodes, edges, rails):
    """bridges climb over whatever they cross; the ramps are as long as a sensible slope makes them"""
    pid = []; pos = list(nodes); H = {}; adj = collections.defaultdict(list)
    for e in edges:
        ids = [e['a']]
        for p in e['p'][1:-1]: ids.append(len(pos)); pos.append(p)
        ids.append(e['b']); pid.append(ids); sl = 0.045 if e['cls'] < 2 else 0.06
        for i, j in zip(ids, ids[1:]): d = max(0.5, float(np.hypot(*(pos[i] - pos[j])))); adj[i].append((j, d * sl, d)); adj[j].append((i, d * sl, d))
    pieces = []; info = []
    for k, e in enumerate(edges):
        for q in range(len(e['p']) - 1): pieces.append(LineString(e['p'][q:q + 2])); info.append((k, q, max(e['lev'][q], e['lev'][q + 1])))
    tree = STRtree(pieces); hi = [i for i, f in enumerate(info) if f[2] > 0]; low = set(); need = {}
    A, B = tree.query(np.array(pieces, dtype=object)[hi], predicate='crosses')
    def want(i, h):
        k, q, _ = info[i]
        for n in (pid[k][q], pid[k][q + 1]): need[n] = max(need.get(n, 0), h)
    for a, b in zip(A, B):
        i = hi[a]; Li, Lj = info[i][2], info[b][2]
        if Lj < Li: want(i, 5.8 * (Li if Lj else 1)); 
        if Lj == 0 and Li > 0 and 'need' not in edges[info[i][0]]: low.update(pid[info[b][0]][info[b][1]:info[b][1] + 2])
    rl = STRtree([r for r, l in rails]); A, B = rl.query(np.array(pieces, dtype=object)[hi], predicate='crosses')
    for a, b in zip(A, B):
        if rails[b][1] < info[hi[a]][2]: want(hi[a], 6.4)
    k = 0
    for ids, e in zip(pid, edges):
        if 'need' in e:
            for n, z in zip(ids, e['need']):
                if z > 0: need[n] = max(need.get(n, 0), z)
    # the Koehlbrandbruecke stands 53 m over the fairway
    kb = [i for i, f in enumerate(info) if f[2] > 0 and 'hlbrandbr' in edges[f[0]]['name']]
    if kb:
        mid = Point(P(9.9395, 53.5215)); mid = Point(-3536, -3168); print('Koehlbrand', len(kb), mid)
        for i in kb:
            if pieces[i].distance(mid) < 170: want(i, 50)
    low -= set(need); h = np.zeros(len(pos)); Q = [(-v, n) for n, v in need.items()]; heapq.heapify(Q)
    while Q:
        v, n = heapq.heappop(Q); v = -v
        if v <= h[n]: continue
        h[n] = v
        for j, dh, d in adj[n]:
            u = v - dh
            if u > max(h[j], 0.05) and j not in low: heapq.heappush(Q, (-u, j))
    up = [n for n in range(len(pos)) if h[n] > 0]; fl = {n: need.get(n, 0) for n in up}
    for _ in range(10):
        g = h.copy()
        for n in up: s = sum(1 / d for _, _, d in adj[n]); g[n] = max(fl[n] - 0.4, 0.4 * h[n] + 0.6 * sum(h[j] / d for j, _, d in adj[n]) / s)
        h = g
    h[h < 0.06] = 0
    steep = max((abs(h[i] - h[j]) / d for i in up for j, _, d in adj[i] if d > 4), default=0); print('raised points', len(up), 'highest', h.max().round(1), 'steepest', round(steep, 3))
    for e, ids in zip(edges, pid): e['h'] = h[ids]
    return h[:len(nodes)]

# car parks: their asphalt, and the cars standing in rows on it
_lots = None
def lots():
    global _lots
    if _lots: return _lots
    B = STRtree([b[0] for b in G['build']]); A = []; C = []; rng = np.random.default_rng(3)
    for g, r in load('infrastructure', ['class']):
        if r['class'] != 'parking' or g.geom_type != 'Polygon' or not 120 < g.area < 40000: continue
        g = shapely.make_valid(g); on = sum(G['build'][k][0].intersection(g).area for k in B.query(g, predicate='intersects'))
        if on > g.area * 0.25: continue
        A.append(g); near = G['rt'].query_nearest(g, max_distance=6)
        if len(near) and G['rg'][near[0]].intersection(g).length > 12: pass
        m = np.array(g.minimum_rotated_rectangle.exterior.coords); a, b = m[1] - m[0], m[2] - m[1]; o = m[0]
        if np.hypot(*b) > np.hypot(*a): o, a, b = m[1], b, m[3] - m[2] if False else -(m[1] - m[0])
        L, Wd = float(np.hypot(*a)), float(np.hypot(*b)); a = a / L; b = b / Wd; inner = g.buffer(-0.4); full = 0.25 + 0.5 * rng.random(); y = 2.7
        rows = []
        while y < Wd - 2.4: rows.append(y); y += 5.1 if len(rows) % 2 == 0 else 11.4
        for y in rows:
            for x in np.arange(1.7, L - 1.4, 2.65):
                if rng.random() > full: continue
                c = o + a * x + b * y; car = Polygon([c + a * u + b * v for u, v in ((-1, -2.2), (1, -2.2), (1, 2.2), (-1, 2.2))])
                if not inner.contains(car) or len(B.query(car, predicate='intersects')) or len(G['rt'].query(car, predicate='dwithin', distance=4.2)): continue
                C.append((float(c[0]), float(c[1]), math.atan2(b[0], b[1]) + (math.pi if rng.random() < 0.4 else 0)))
    print('car parks', len(A), 'cars', len(C)); _lots = (A, C); return _lots

GRID = 50
def terrain(water, B):
    """ground height in decimetres every 50 m. The model measures roofs and tree tops: take those away, smooth what is left,
    keep the harbour, the Alster and the marsh at the level of the quays (0), and no slope steeper than 10 %"""
    import tifffile; from scipy.ndimage import gaussian_filter, distance_transform_edt, minimum_filter
    dem = np.hstack([tifffile.imread(f'{SRC}/dem/N53_00_E0{k}.tif') for k in ('09', '10')]); st = 25; pad = 40
    gx = np.arange(X0 - pad * st, X1 + pad * st + 1, st); gs = np.arange(S0 - pad * st, S1 + pad * st + 1, st); XX, SS = np.meshgrid(gx, gs)
    r = (54 - (LAT0 + SS / KY)) * 3600; c = (LON0 + XX / KX - 9) * 2400; z = dem[np.clip(r.round().astype(int), 0, 3599), np.clip(c.round().astype(int), 0, 4799)].astype(float)
    pts = shapely.points(XX.ravel(), SS.ravel()); w = np.ones(len(pts)); z = z.ravel()
    w[np.unique(STRtree([b[0] for b in B]).query(pts, predicate='dwithin', distance=18)[0])] = 0
    wood = [g for g, q in load('land', ['subtype']) if q['subtype'] == 'forest' and g.area > 400]; k = np.unique(STRtree(wood).query(pts, predicate='dwithin', distance=12)[0]); z[k] -= 15; w[k] *= 0.12
    z = z.reshape(XX.shape); w = w.reshape(XX.shape); sm = None
    for sg in (4, 3, 3):
        a = gaussian_filter(z * w, sg) + 0.002 * gaussian_filter(z * w, 14); b = gaussian_filter(w, sg) + 0.002 * gaussian_filter(w, 14); sm = a / np.maximum(b, 1e-9); z = np.minimum(z, sm + 1.5)
    big = [g for g in water if g.area > 15000]; wt = np.zeros(len(pts), bool); wt[np.unique(STRtree(big).query(pts, predicate='intersects')[0])] = True; d = distance_transform_edt(~wt.reshape(XX.shape)) * st
    lvl = 6.5; h = sm - lvl; h = np.log1p(np.exp(np.clip(h * 1.4, -30, 60))) / 1.4; low = sm < 12; t = np.clip((d - 70) / 330, 0, 1); f = t * t * (3 - 2 * t); h = np.where(low | (d < 130), h * f, h * np.maximum(f, np.clip((d - 60) / 220, 0, 1))); h[h < 0.12] = 0; h *= 1.35   # hills one can feel at the wheel
    h = gaussian_filter(h, 1.2) * (d > 75); g = h[pad - 0::2, pad - 0::2][:(S1 - S0) // GRID + 1, :(X1 - X0) // GRID + 1].copy()
    # a lake lies level: the corners round it come down to its lowest
    for q in water:
        if 2500 < q.area <= 15000:
            x0, s0, x1, s1 = q.bounds; i0, i1, j0, j1 = int((x0 - X0) // GRID), int((x1 - X0) // GRID) + 1, int((s0 - S0) // GRID), int((s1 - S0) // GRID) + 1
            if i0 >= 0 and j0 >= 0 and i1 < g.shape[1] and j1 < g.shape[0] and i1 - i0 < 9 and j1 - j0 < 9: g[j0:j1 + 1, i0:i1 + 1] = g[j0:j1 + 1, i0:i1 + 1].min()
    mx = 0.1 * GRID
    for _ in range(60): g = np.minimum(g, minimum_filter(g, footprint=[[0, 1, 0], [1, 1, 1], [0, 1, 0]]) + mx)
    print('terrain', g.shape, 'highest', g.max().round(1), 'above 1 m', round((g > 1).mean(), 2), 'steepest', round(max(abs(np.diff(g, axis=0)).max(), abs(np.diff(g, axis=1)).max()) / GRID, 3)); return np.round(g * 10).astype(np.int64)

# things that stand about: [kind, x, s, direction]; and long things: [kind, points]
KIND = {'bench': 0, 'waste_basket': 1, 'bus_stop': 2, 'post_box': 4, 'recycling': 5, 'charging_station': 6, 'information': 7, 'vending_machine': 8, 'bollard': 9, 'street_cabinet': 10, 'fountain': 13, 'artwork': 14, 'bicycle_parking': 17, 'power_pole': 21, 'parking_entrance': 18}
LINE = {'fence': 0, 'hedge': 1, 'wall': 2, 'guard_rail': 3, 'retaining_wall': 2}
def furniture(water):
    rt, rg, E = G['rt'], G['rg'], G['edges']; out = []; rng = np.random.default_rng(9); lines = []; W = STRtree(water); BT = G['bt']; sg = STRtree([Point(n) for n in G['signals']]); power = []; towers = []
    def face(p, off=0):   # looks at the street next to it
        n = rt.query_nearest(p, max_distance=45)
        if not len(n): return rng.random() * 6.28, None, 99
        l = rg[int(n[0])]; q = l.interpolate(l.project(p)); return math.atan2(q.x - p.x, q.y - p.y) + off, E[int(n[0])], q.distance(p)
    for g, r in load('infrastructure', ['class']):
        c = r['class']
        if c in LINE and g.geom_type in ('LineString', 'Polygon'):
            l = g if g.geom_type == 'LineString' else LineString(g.exterior.coords)
            if l.length > 4: lines.append((LINE[c], l))
        elif c == 'power_line' and g.geom_type == 'LineString': power.append([[round(x), round(y)] for x, y in g.coords])
        elif c == 'power_tower' and g.geom_type == 'Point': towers.append(g)
        elif c == 'crossing' and g.geom_type == 'Point':
            a, e, d = face(g)
            if e and d < 3 and e['cls'] in (3, 4, 5, 7) and e['urban'] and e['h'].max() == 0 and not len(sg.query(g, predicate='dwithin', distance=38)) and rng.random() < 0.3:
                i = int(rt.query_nearest(g)[0]); l = rg[i]; k = l.project(g)
                if 9 < k < l.length - 9: q = l.interpolate(k); u = l.interpolate(k + 1); out.append((15, q.x, q.y, math.atan2(u.x - q.x, u.y - q.y) + 0)); 
        elif c in KIND:
            p = g if g.geom_type == 'Point' else g.centroid; a, e, d = face(p)
            if len(W.query(p, predicate='intersects')) or len(BT.query(p, predicate='intersects')): continue
            if e and d < e['w'] / 2 + 0.7:   # mapped on the lane: move it to the kerb
                if c == 'bollard' or d < 0.2 and c != 'bus_stop': continue
                l = rg[int(rt.query_nearest(p)[0])]; k = l.project(p); q = l.interpolate(k); u = l.interpolate(min(l.length, k + 1)); u0 = l.interpolate(max(0, k - 1)); tx, ts = u.x - u0.x, u.y - u0.y; m = math.hypot(tx, ts) or 1; side = 1 if (p.x - q.x) * ts - (p.y - q.y) * tx >= 0 else -1; o = e['w'] / 2 + 1.1; p = Point(q.x + ts / m * o * side, q.y - tx / m * o * side); a, e, d = face(p)
                if d < e['w'] / 2 + 0.6: continue
            k = KIND[c]
            if k == 2 and e and e['h'].max() > 0: continue
            if k == 2 and e and e['urban'] and rng.random() < 0.6: k = 3
            out.append((k, p.x, p.y, a))
    gas = []; cand = []   # the map lists 164; a town this size in a game needs a handful, on big roads and by the Autobahn
    ramps = STRtree([l for l, e in zip(rg, E) if e['link'] and e['cls'] < 2])
    for g, r in load('place', ['basic_category']):
        if r['basic_category'] in ('gas_station', 'fueling_station') and not any(g.distance(q[1]) < 90 for q in cand):
            n = rt.query_nearest(g, max_distance=70)
            if not len(n) or E[int(n[0])]['cls'] < 1: continue
            l = rg[int(n[0])]; e = E[int(n[0])]; k = l.project(g); done = False
            if e['h'].max() > 0 or e['cls'] not in (1, 2, 3, 4) or e.get('rb'): continue
            for dk in (0, 15, -15, 30, -30, 45, -45):
                if done or not 14 < k + dk < l.length - 14: continue
                q = l.interpolate(k + dk); u = l.interpolate(k + dk + 1); tx, ts = u.x - q.x, u.y - q.y; m = math.hypot(tx, ts) or 1
                for side in (1, -1):
                    o = e['w'] / 2 + 12; p = Point(q.x + ts / m * o * side, q.y - tx / m * o * side); a = math.atan2(q.x - p.x, q.y - p.y); f = Polygon([(p.x + math.sin(a) * v + math.cos(a) * w, p.y + math.cos(a) * v - math.sin(a) * w) for w, v in ((-9, -6), (9, -6), (9, 8), (-9, 8))])
                    if len(BT.query(f, predicate='intersects')) or len(rt.query(f, predicate='dwithin', distance=3)) or len(W.query(f, predicate='intersects')): continue
                    cand.append(({1: 2, 2: 3, 3: 2, 4: 0.5}[e['cls']] + (2 if len(ramps.query(p, predicate='dwithin', distance=700)) else 0) + (0.5 if not e['one'] else 0), p, a)); done = True; break
    cand = [c for c in cand if math.hypot(c[1].x, c[1].y) > 1200]; pick = []
    while cand and len(pick) < 8:   # the best place, counting how far it is from the ones there are
        c = max(cand, key=lambda c: c[0] + min([6500, *(c[1].distance(q[1]) for q in pick)]) / 1100); pick.append(c); cand = [k for k in cand if k[1].distance(c[1]) > 3000]
    for _, p, a in pick: gas.append(p); out.append((11, p.x, p.y, a))
    G['gas'] = [[round(p.x), round(p.y)] for p in gas]
    print('petrol stations built', [(round(p.x), round(p.y)) for p in gas])
    # railway crossings on the level
    n19 = 0
    for l, lev in G['rails']:
        if lev: continue
        for i in rt.query(l, predicate='crosses'):
            e = E[int(i)]; x = rg[int(i)].intersection(l); 
            for p in (x.geoms if hasattr(x, 'geoms') else [x]):
                if p.geom_type != 'Point': continue
                k = rg[int(i)].project(p); d = np.r_[0, np.cumsum(np.hypot(*np.diff(e['p'], axis=0).T))]
                if np.interp(k, d, e['h']) > 0.05: continue
                q = rg[int(i)].interpolate(max(0, k - 1)); u = rg[int(i)].interpolate(k + 1); out.append((19, p.x, p.y, math.atan2(u.x - q.x, u.y - q.y))); n19 += 1
    # paths through parks and woods, dirt tracks between the fields
    green = [g for k, c, g in G['land'] if c in (1, 2, 3, 4, 9)]; gt = STRtree(green); np1 = 0
    for g, r in load('segment', ['subtype', 'class']):
        if r['subtype'] != 'road' or g.geom_type != 'LineString' or g.length < 12: continue
        c = r['class']
        if c == 'track': lines.append((7, g))
        elif c in ('path', 'footway', 'bridleway', 'cycleway'):
            m = g.interpolate(0.5, normalized=True)
            if any(green[k].area > 4000 for k in gt.query(m, predicate='intersects')): lines.append((6, g)); np1 += 1
    towers = [[round(p.x), round(p.y)] for p in towers]; print('furniture', len(out), 'lines', len(lines), 'petrol stations', len(gas), 'level crossings', n19, 'paths', np1, 'power', len(power), len(towers)); return out, lines, power, towers

GROUND = {'grass': 1, 'wood': 2, 'farm': 3, 'meadow': 4, 'yard': 5, 'paved': 6, 'sand': 7, 'rail': 8, 'garden': 9}
def lands():
    L = [(8, 10, g) for g in lots()[0]]
    for g, r in load('land_use', ['subtype', 'class']):
        if g.geom_type not in ('Polygon', 'MultiPolygon'): continue
        s, c = r['subtype'], r['class']
        k = 'farm' if c in ('farmland', 'greenhouse_horticulture', 'plant_nursery', 'orchard') else 'meadow' if c == 'meadow' else 'garden' if s in ('horticulture', 'residential') or c == 'farmyard' else 'yard' if c in ('industrial', 'works', 'railway', 'brownfield', 'landfill') or s in ('construction', 'military') else 'paved' if s in ('pedestrian',) or c in ('commercial', 'retail', 'garages', 'school', 'hospital', 'university', 'college') else 'sand' if c in ('bunker', 'playground') else 'grass' if s in ('park', 'recreation', 'golf', 'cemetery', 'managed') else None
        pr = {'garden': 1, 'yard': 2, 'paved': 2, 'farm': 3, 'meadow': 3, 'grass': 5, 'sand': 7}.get(k, 0)
        if k and (s != 'managed' or g.area > 60) and s != 'protected': L.append((pr, GROUND[k], g))
    for g, r in load('land', ['subtype', 'class']):
        if g.geom_type not in ('Polygon', 'MultiPolygon'): continue
        k = {'forest': 'wood', 'shrub': 'wood', 'grass': 'grass', 'wetland': 'meadow', 'sand': 'sand'}.get(r['subtype'])
        if k: L.append((6 if k == 'wood' else 4, GROUND[k], g))
    L = [(a, b, shapely.make_valid(g)) for a, b, g in L if g.area > 40]; L.sort(key=lambda q: q[0]); return L

def waters():
    out = []
    for g, r in load('water', ['subtype', 'class']):
        if g.geom_type in ('Polygon', 'MultiPolygon') and r['class'] not in ('swimming_pool', 'wastewater', 'fish_pass', 'reflecting_pool', 'bay', 'cape') and g.area > 250: out.append(shapely.make_valid(g))
        elif g.geom_type == 'LineString' and r['class'] in ('canal', 'river') : out.append(g.buffer(5 if r['class'] == 'canal' else 6, cap_style='flat'))
    return out

R = lambda a, b, c, d: (*P(a, b), *P(c, d))
SPEICHER, HAFEN, KONTOR, CITY = R(9.9835, 53.5424, 10.0040, 53.5449), R(9.980, 53.5365, 10.025, 53.5426), R(9.9990, 53.5462, 10.0075, 53.5502), R(9.976, 53.5445, 10.012, 53.5585)
inb = lambda b, x, s: b[0] <= x <= b[2] and b[1] <= s <= b[3]
# 0 warehouse brick gothic, 1 Kontorhaus clinker, 2 Gruenderzeit stucco, 3 red clinker flats, 4 glass, 5 plaster flats,
# 6 brick house, 7 metal hall, 8 sandstone, 9 half-timbered farm, 10 white house, 11 office strips
def style(x, s, cls, sub, area, h, rnd):
    farm = s < -6500 and x > 3500
    if inb(SPEICHER, x, s) and area > 250: return 0
    if inb(KONTOR, x, s) and h > 12: return 1
    if inb(HAFEN, x, s): return 4 if rnd < 0.45 else 1 if rnd < 0.7 else 11
    if cls in ('industrial', 'warehouse', 'storage_tank', 'greenhouse') or sub in ('industrial', 'agricultural') and not farm: return 7
    if cls in ('church', 'chapel') or sub == 'religious': return 3
    if h > 45: return 4 if rnd < 0.5 else 11
    if inb(CITY, x, s): return 8 if rnd < 0.4 else 1 if rnd < 0.6 else 11 if rnd < 0.8 else 2
    if sub in ('commercial', 'civic', 'medical', 'education') and area > 300: return 11 if rnd < 0.45 else 3 if rnd < 0.75 else 5
    if h < 9.5 and area < 420: return (9 if rnd < 0.4 else 6) if farm else 6 if rnd < 0.55 else 10
    west = x < 2400 and s > -200
    if west: return 2 if rnd < 0.68 else 3 if rnd < 0.85 else 5
    if s > -1600 and x < 8500: return 3 if rnd < 0.68 else 5 if rnd < 0.88 else 2
    return 3 if rnd < 0.45 else 5
ROOF = {'gabled': 1, 'hipped': 2, 'half_hipped': 2, 'saltbox': 1, 'gambrel': 1, 'mansard': 3, 'pyramidal': 2, 'skillion': 0, 'flat': 0}

# what the shop front says: 1 shop, 2 restaurant, 3 cafe or bakery, 4 supermarket, 5 bank, 6 chemist, 7 hotel, 8 clothes, 9 books, 10 flowers, 11 bar, 12 hairdresser, 13 electronics
SHOP = [('pharmacy', 6), ('hotel', 7), ('restaurant', 2), ('casual_eatery', 2), ('cafe', 3), ('coffee', 3), ('bakery', 3), ('food_and_beverage_store', 4), ('grocery', 4), ('supermarket', 4), ('bank_or', 5), ('fashion', 8), ('books', 9), ('flowers', 10), ('bar', 11), ('personal_or_beauty', 12), ('electronics', 13), ('store', 1), ('shopping', 1)]
def buildings(road_tree, road_geo):
    B = []; raw = [(g, r) for g, r in load('building', ['subtype', 'class', 'height', 'num_floors', 'roof_shape', 'min_height', 'names']) if g.geom_type in ('Polygon', 'MultiPolygon')]
    known = [(g.centroid, r['height'] or r['num_floors'] * 3.1 + 1.5) for g, r in raw if (r['height'] or r['num_floors']) and g.area > 80]
    kt = STRtree([k[0] for k in known]); kh = np.array([k[1] for k in known])
    shops, sk = [], []
    for g, r in load('place', ['basic_category']):
        k = next((v for w, v in SHOP if w in (r['basic_category'] or '')), 0)
        if k: shops.append(g); sk.append(k)
    G['shops'] = shops; st = STRtree(shops); rng = np.random.default_rng(5); SKIP = {'carport', 'roof', 'static_caravan', 'hut'}
    for g, r in raw:
        if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
        a = g.area; c = g.centroid; cl = r['class'] or ''
        if a < (28 if cl in ('garage', 'garages', 'shed', 'allotment_house') else 38) or cl in SKIP: continue
        if cl in ('allotment_house', 'shed') and rng.random() < 0.35: continue
        near = road_tree.query_nearest(g, max_distance=170)
        if not len(near): continue
        h = r['height'] or (r['num_floors'] or 0) * 3.1 + (1.5 if r['num_floors'] else 0)
        if not h:
            if cl in ('garage', 'garages', 'shed', 'allotment_house'): h = 2.7
            elif cl in ('house', 'detached', 'semidetached_house', 'terrace', 'bungalow'): h = 6.2
            elif a < 70: h = 3.2
            else:
                q = kt.query(c.buffer(110)); h = float(np.median(kh[q])) if len(q) > 2 else 5 if a < 200 else 9
        if cl == 'transportation' and h > 20: h = 9
        h = float(np.clip(h, 2.4, 290)); f = Polygon(g.exterior).simplify(0.35)
        if f.geom_type != 'Polygon' or f.area < 20: continue
        f = shapely.geometry.polygon.orient(f); n = len(f.exterior.coords) - 1
        if n > 120: f = shapely.geometry.polygon.orient(Polygon(g.exterior).simplify(1.2)); n = len(f.exterior.coords) - 1
        sty = style(c.x, c.y, cl, r['subtype'] or '', a, h, rng.random())
        rf = ROOF.get(r['roof_shape'])
        if rf is None: rf = 1 if h < 11 and a < 420 and sty not in (7, 4, 11) and cl not in ('garage', 'garages') else 3 if sty in (2, 3, 0, 1, 8) and h > 11 and a < 1500 else 0
        sh = [sk[k] for k in st.query(g, predicate='dwithin', distance=3)] if h > 3 and cl not in ('garage', 'garages', 'shed') else []; shop = max(set(sh), key=lambda k: (sh.count(k) + (k in (4, 7, 2)), -k)) if sh and (h > 7 or max(sh.count(k) for k in sh) > 0 and a > 90) else 0
        # an archway where a street runs through the block
        over = road_geo[near[0]]; arch = over.intersection(g).length > 4 and h > 9
        B.append((f, h, sty, rf, shop, arch, (r['names'] or {}).get('primary') or ''))
    # not every entry of the map becomes a shop front: each trade keeps its distance from the next of its kind
    GAP = {1: 60, 2: 170, 3: 160, 4: 380, 5: 260, 6: 320, 7: 260, 8: 60, 9: 260, 10: 260, 11: 140, 12: 220, 13: 260}; seen = collections.defaultdict(list); n0 = n1 = 0
    for i in sorted(range(len(B)), key=lambda i: -B[i][0].area):
        f, h, sty, rf, k, arch, nm = B[i]
        if not k: continue
        c = f.centroid; n0 += 1; free = lambda q: not any(abs(x - c.x) < GAP[q] and abs(y - c.y) < GAP[q] and math.hypot(x - c.x, y - c.y) < GAP[q] for x, y in seen[q])
        if not free(k): k = 0 if h < 8 or rng.random() < 0.35 or not free(1) else 1
        if k: seen[k].append((c.x, c.y)); n1 += 1
        B[i] = (f, h, sty, rf, k, arch, nm)
    print('buildings with shops', n0, 'kept', n1, {k: len(v) for k, v in sorted(seen.items())})
    return B

# buildings that get a model of their own: where they stand; the size and angle come from the real footprint
LAND = dict(rathaus=(26, 12), michel=(-865, -211), petri=(312, 5), jacobi=(578, 8), katharinen=(163, -484), nikolai=P(9.99065, 53.54745), elphi=P(9.98435, 53.54133), hbf=(977, 296), tvtower=P(9.97585, 53.56305), landungs=(-1540, -518), planetarium=P(10.00885, 53.59710), wasserturm=P(9.96855, 53.56185))
def landmarks(B):
    out = {}; t = STRtree([b[0] for b in B]); drop = set()
    for k, (x, s) in LAND.items():
        if k in ('tvtower', 'planetarium'): out[k] = [round(x, 1), round(s, 1), 0, 20, 20, 0]; continue
        i = t.query_nearest(Point(x, s), max_distance=60); f = max((int(q) for q in i), key=lambda q: B[q][0].area, default=None)
        if f is None: out[k] = [round(x, 1), round(s, 1), 0, 20, 20, 0]; continue
        g = B[f][0]; m = np.array(g.minimum_rotated_rectangle.exterior.coords); a, b = m[1] - m[0], m[2] - m[1]
        if np.hypot(*a) < np.hypot(*b): a, b = b, a
        c = g.minimum_rotated_rectangle.centroid; out[k] = [round(c.x, 1), round(c.y, 1), round(math.atan2(a[0], a[1]), 4), round(float(np.hypot(*a)), 1), round(float(np.hypot(*b)), 1), round(g.area)]
        if k != 'landungs': drop.add(f); r = np.array(shapely.geometry.polygon.orient(g.simplify(0.6), -1).exterior.coords)[:-1]; out[k].append([round(float(v), 1) for v in r.ravel()])
    print('landmarks', out); return out, [b for i, b in enumerate(B) if i not in drop]
# a house that pokes into a street (station halls under a viaduct, mapping slips) is cut back to the kerb
def clear_roads(B, rt, geo, edges):
    out = []; cut = 0
    for b in B:
        f = b[0]
        if not b[5]:
            hit = [geo[i].buffer(edges[i]['w'] / 2 + 0.5, cap_style='flat') for i in rt.query(f, predicate='dwithin', distance=8) if edges[i]['h'].max() < 4 or b[1] > 5]
            hit = [h for h in hit if h.intersects(f)]
            if hit:
                g = f.difference(shapely.unary_union(hit)); g = max(g.geoms, key=lambda q: q.area) if hasattr(g, 'geoms') and len(g.geoms) else g; cut += 1
                if g.geom_type != 'Polygon' or g.area < max(24, f.area * 0.3): continue
                f = shapely.geometry.polygon.orient(Polygon(g.exterior).simplify(0.3))
        out.append((f, *b[1:]))
    print('cut back from the street', cut, 'dropped', len(B) - len(out)); return out
# houses that stand in the water (the Landungsbruecken, boat sheds) stand on a pontoon or on piles: give them a deck
def pontoons(water, B):
    t = STRtree([k[0] for k in B]); out = []
    for w in water:
        on = [B[i][0] for i in t.query(w, predicate='intersects') if B[i][0].intersection(w).area > B[i][0].area * 0.35]
        if on: w = w.difference(shapely.unary_union([g.buffer(6, join_style='mitre', mitre_limit=2) for g in on]))
        for g in (w.geoms if hasattr(w, 'geoms') else [w]):
            if g.geom_type == 'Polygon' and g.area > 40: out.append(g)
    return out
# the gantry cranes of the container terminals stand on their real quays: the long straight edges of the water there
def cranes(water):
    out = []
    for lon, lat, rad in ((9.905, 53.5365, 1100), (9.918, 53.529, 700), (9.9375, 53.505, 1000), (9.9455, 53.5365, 550)):
        c = P(lon, lat); box = Point(c).buffer(rad)
        for w in water:
            if not w.intersects(box): continue
            for ring in [w.exterior, *w.interiors]:
                q = np.array(ring.simplify(6).coords)
                for a, b in zip(q[:-1], q[1:]):
                    d = b - a; L = float(np.hypot(*d))
                    if L < 260 or not box.contains(Point((a + b) / 2)): continue
                    d /= L; n = np.array([d[1], -d[0]])
                    if not w.contains(Point((a + b) / 2 + n * 9)): n = -n
                    if not w.contains(Point((a + b) / 2 + n * 60)): continue
                    for t in np.arange(50, L - 40, 170): p = a + d * t - n * 15; out.append([round(float(p[0]), 1), round(float(p[1]), 1), round(math.atan2(n[0], n[1]), 3)])
    print('cranes', len(out)); return out
def poly(g):
    "only the areas of a geometry (cutting leaves stray lines and points behind)"
    if g.geom_type in ('Polygon', 'MultiPolygon'): return g
    a = [q for q in getattr(g, 'geoms', []) if q.geom_type in ('Polygon', 'MultiPolygon')]
    return poly(shapely.unary_union(a)) if a else Polygon()
def area2(v, t): a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; return np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])).sum() / 2
def check(p, v, t):
    "ear clipping silently gives up on some shapes with many holes (whole squares of the city had no road): measure, and do those another way"
    if len(t) and abs(area2(v, t) - p.area) < max(0.5, p.area * 0.002): return t
    at = {}
    for i, (x, y) in enumerate(v): at.setdefault((x, y), i)
    out = [[at.get(c) for c in q.exterior.coords[:3]] for q in shapely.constrained_delaunay_triangles(shapely.make_valid(p)).geoms]; bad = sum(None in q for q in out); out = np.array([q for q in out if None not in q])
    a, b, c = v[out[:, 0]], v[out[:, 1]], v[out[:, 2]]; cw = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) < (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); out[cw] = out[cw][:, ::-1]; e = abs(area2(v, out) - p.area)
    print('mended a shape of', round(p.area), 'm2; was', round(area2(v, t)) if len(t) else 0, 'left over', round(e, 1), 'bad', bad, flush=True); return out
def tri(geom):
    """-> vertices, indices, ring runs"""
    V, I, runs = [], [], []
    for p in ([geom] if geom.geom_type == 'Polygon' else [q for q in getattr(geom, 'geoms', []) if q.geom_type == 'Polygon']):
        if p.area < 0.4: continue
        rings = [np.array(r.coords)[:-1] for r in [p.exterior, *p.interiors]]; rings = [r for r in rings if len(r) > 2]
        v = np.vstack(rings); idx = earcut.triangulate_float64(v, np.cumsum([len(r) for r in rings])); idx = check(p, v, idx.reshape(-1, 3)); b = sum(len(q) for q in V); I.append(idx.reshape(-1, 3) + b); k = b
        for r in rings: runs.append((k, len(r))); k += len(r)
        V.append(v)
    if not V: return np.zeros((0, 2)), np.zeros((0, 3), int), []
    return np.vstack(V), np.vstack(I), runs

G = {}
def tile(ti):
    i, j = ti; x0, s0 = X0 + i * T, S0 + j * T; bx = box(x0, s0, x0 + T, s0 + T); big = bx.buffer(30); q = lambda a: np.clip(np.round((np.asarray(a) - (x0, s0)) * 10), -32000, 32000).astype(int)
    E = G['edges']; near = G['rt'].query(big); surf, walk = [], []
    for k in near:
        e = E[k]; ln = G['rg'][k]; h = e['h']
        if h.max() > 0:   # only the part of the street that lies on the ground
            run = []; parts = []
            for p, z in zip(e['p'], h):
                if z <= 0: run.append(p)
                else:
                    if len(run) > 1: parts.append(LineString(run))
                    run = []
            if len(run) > 1: parts.append(LineString(run))
        else: parts = [ln]
        for l in parts:
            surf.append(l.buffer(e['w'] / 2, quad_segs=6))
            if e['urban']: walk.append(l.buffer(e['w'] / 2 + e['pave'], quad_segs=5))
    # kerbs turn a corner in a curve: opening the surface up by 2.4 m and drawing it in again rounds every inner corner
    # and closes the slivers between lanes that run side by side
    road = shapely.unary_union(surf).buffer(2.4, quad_segs=6).buffer(-2.4, quad_segs=6).simplify(0.05).intersection(bx) if surf else Polygon()
    road = poly(road)
    pave = shapely.unary_union(walk).buffer(1.6, quad_segs=5).buffer(-1.6, quad_segs=5).simplify(0.07).intersection(bx).difference(road) if walk else Polygon(); pave = poly(pave); rw = poly(shapely.unary_union([road, pave]))
    wat = G['wt'].query(bx, predicate='intersects'); water = shapely.unary_union([G['water'][k] for k in wat]).intersection(bx) if len(wat) else Polygon(); water = poly(water)
    openw = poly(water.difference(rw)); rest = bx.difference(water).difference(rw); ground = []
    lt = sorted(G['lt'].query(bx, predicate='intersects'), key=lambda k: -G['land'][k][0])
    for k in lt:
        if rest.is_empty: break
        g = G['land'][k][2].simplify(0.8); c = poly(rest.intersection(g))
        if c.area > 25: ground.append((G['land'][k][1], c)); rest = poly(rest.difference(g))
    if not rest.is_empty:   # what the map leaves blank: paved in front of and between town houses, green elsewhere
        near = [G['build'][k] for k in G['bt'].query(big)]; pv = [b[0].buffer(6.5, quad_segs=2) for b in near if (b[1] > 9.5 or b[4]) and b[2] not in (6, 9, 10, 12)]
        if math.hypot(x0 + T / 2 - 200, s0 + T / 2) < 1500: court = rest
        else: court = poly(shapely.unary_union(pv).buffer(1.5).buffer(-1.5).simplify(0.3).intersection(rest)) if pv else Polygon()
        if court.area > 4: ground.append((11, court)); rest = poly(rest.difference(court))
    if walk and not rest.is_empty:   # slivers of grass between carriageways and beside kerbs are paved; real greens stay
        by_road = shapely.unary_union(walk).buffer(5); hs = shapely.unary_union([G['build'][k][0] for k in G['bt'].query(big)])   # houses count as edges: the strip along a front is paved too
        for k in range(len(ground)):
            if ground[k][0] in (1, 5, 9, 4): g = ground[k][1]; v = g.difference(hs); slim = poly(v.difference(v.buffer(-2.6).buffer(2.7)).intersection(by_road)); ground[k] = (ground[k][0], poly(g.difference(slim))); ground.append((11, slim))
        v = rest.difference(hs); slim = poly(v.difference(v.buffer(-2.6).buffer(2.7)).intersection(by_road)); rest = poly(rest.difference(slim)); ground.append((11, slim))
    ground.append((0, rest)); by = collections.defaultdict(list)
    for c, g in ground: by[c].append(g)
    # railings and quay walls: the edge of the water where there is no street, and the edge of a street over water
    lim = []
    if water.area > 1:
        inner = bx.buffer(-0.02); a = water.boundary.difference(rw.buffer(0.05)).intersection(inner); b = rw.boundary.intersection(water.buffer(-0.05)).intersection(inner)
        for kind, g in ((0, a), (1, b)):
            for l in (g.geoms if hasattr(g, 'geoms') else [g]):
                if l.geom_type == 'LineString' and l.length > 1: lim.append((kind, np.array(l.simplify(0.3).coords)))
    S = []; put = lambda a: S.append(np.asarray(a, dtype=np.int64).ravel())
    def mesh(g, edges=False):
        v, t, runs = tri(g); v = q(v); put([len(v), len(t)]); put(np.diff(v, axis=0, prepend=np.zeros((1, 2), int))); put(np.diff(t.ravel(), prepend=0))
        if edges: put([len(runs)]); put([n for _, n in runs])
    mesh(road); mesh(pave, True); mesh(openw); put([len(by)])
    for c in sorted(by): put([c]); mesh(shapely.unary_union(by[c]).simplify(0.1))
    put([len(lim)])
    for kind, l in lim: l = q(l); put([kind, len(l)]); put(np.diff(l, axis=0, prepend=np.zeros((1, 2), int)))
    # buildings whose middle is in this tile
    bs = [k for k in G['bt'].query(bx) if x0 <= G['bc'][k][0] < x0 + T and s0 <= G['bc'][k][1] < s0 + T]; put([len(bs)])
    for k in bs:
        f, h, sty, rf, shop, arch, _ = G['build'][k]; c = q(np.array(f.exterior.coords)[:-1]); put([len(c), round(h * 10), sty | rf << 4 | (shop > 0) << 7 | arch << 8 | shop << 9]); put(np.diff(c, axis=0, prepend=np.zeros((1, 2), int)))
    tr = G['trees'][G['tt'].query(bx)]
    if len(tr): tr = tr[~shapely.contains_xy(road.buffer(0.6), tr)]; tr = tr[~shapely.contains_xy(water, tr)]
    tr = q(tr); tr = tr[np.lexsort((tr[:, 1], tr[:, 0]))] if len(tr) else tr; put([len(tr)]); put(np.diff(tr, axis=0, prepend=np.zeros((1, 2), int)))
    rl = []
    for k in G['rlt'].query(bx, predicate='intersects'):
        l, lev = G['rails'][k]; c = l.intersection(bx)
        for u in (c.geoms if hasattr(c, 'geoms') else [c]):
            if u.geom_type == 'LineString' and u.length > 2: rl.append((lev, q(np.array(u.simplify(0.2).coords))))
    put([len(rl)])
    for lev, c in rl: put([lev, len(c)]); put(np.diff(c, axis=0, prepend=np.zeros((1, 2), int)))
    # street furniture, fences and paths, cars on car parks
    th = [k for k in G['tht'].query(bx) if x0 <= G['things'][k][1] < x0 + T and s0 <= G['things'][k][2] < s0 + T]; put([len(th)])
    for k in th: t = G['things'][k]; put([t[0], *q((t[1], t[2])), round((t[3] % (2 * math.pi)) * 1000)])
    ll = []; hard = road.buffer(0.7); soft = rw.buffer(0.3)
    for k in G['llt'].query(bx, predicate='intersects'):
        kd, l = G['lines'][k]; c = l.intersection(bx).difference(hard if kd < 6 else soft)
        if kd == 6: c = c.difference(water)
        for u in (c.geoms if hasattr(c, 'geoms') else [c]):
            if u.geom_type == 'LineString' and u.length > 3: ll.append((kd, q(np.array(u.simplify(0.35).coords))))
    put([len(ll)])
    for kd, c in ll: put([kd, len(c)]); put(np.diff(c, axis=0, prepend=np.zeros((1, 2), int)))
    pc = [k for k in G['pct'].query(bx) if x0 <= G['lotcars'][k][0] < x0 + T and s0 <= G['lotcars'][k][1] < s0 + T]; put([len(pc)])
    for k in pc: c = G['lotcars'][k]; put([*q((c[0], c[1])), round((c[2] % (2 * math.pi)) * 1000)])
    a = np.concatenate(S); assert abs(a).max() < 32768, abs(a).max(); st = dict(road=road.area, tri=0, b=len(bs), t=len(tr))
    # low and high bytes apart: packs a good deal smaller
    u = (a.astype(np.int64) << 1 ^ a.astype(np.int64) >> 63).astype(np.uint32)
    return ti, len(a), zlib.compress((u & 255).astype(np.uint8).tobytes() + (u >> 8).astype(np.uint16).tobytes(), 9), st

def towns(nodes, edges, places):
    "the yellow signs where a village or a district begins"
    adj = collections.defaultdict(list); [adj[n].append(k) for k, e in enumerate(edges) for n in (e['a'], e['b'])]; out = []; ok = [i for i, p in enumerate(places) if not any(w in (p[0] or '') for w in ('platz', 'Platz', 'Marina', 'Quartier', 'Gut ', '/', '-West', 'Mitte'))]; t = STRtree([Point(*places[i][1:]) for i in ok])
    for k, e in enumerate(edges):
        if not e['urban'] or not 2 <= e['cls'] <= 6 or e['h'].max() > 0: continue
        for n, end in ((e['a'], 0), (e['b'], 1)):
            o = [edges[j] for j in adj[n] if j != k and 2 <= edges[j]['cls'] <= 6]
            if len(o) != 1 or o[0]['urban'] or LineString(o[0]['p']).length < 60 or (e['one'] and end): continue
            p = e['p'][::-1] if end else e['p']; d = p[1] - p[0]; m = float(np.hypot(*d)) or 1; d = d / m; x, s = p[0] + d * 3 + np.array([d[1], -d[0]]) * (e['w'] / 2 + 1.3)
            if math.hypot(x, s) < 4500 or any(math.hypot(x - q[0], s - q[1]) < 250 for q in out): continue
            i = t.query_nearest(Point(x, s) if False else Point(*(p[0] + d * 250)), max_distance=2600)
            if len(i): out.append([round(float(x), 1), round(float(s), 1), round(math.atan2(d[0], d[1]), 3), ok[int(i[0])]])
    print('town signs', len(out)); return out

def clearance(edges):
    "nothing the ring crosses may be closer than 4.4 m below or above it"
    pc = [(LineString(e['p'][i:i + 2]), k, i) for k, e in enumerate(edges) for i in range(len(e['p']) - 1)]; t = STRtree([p[0] for p in pc]); mine = [i for i, p in enumerate(pc) if edges[p[1]].get('ring') or edges[p[1]].get('ramp')]; bad = []; A, B = t.query([pc[i][0] for i in mine], predicate='crosses')
    for a, b in zip(A, B):
        p, q = pc[mine[a]], pc[b]; e, f = edges[p[1]], edges[q[1]]
        if {e['a'], e['b']} & {f['a'], f['b']}: continue
        x = p[0].intersection(q[0]); h = lambda pp, ee: float(np.interp(pp[0].project(x), [0, pp[0].length], ee['h'][pp[2]:pp[2] + 2])); d = abs(h(p, e) - h(q, f))
        if d < 4.4: bad.append((round(d, 1), f['name'], round(x.x), round(x.y), 'ramp' if e.get('ramp') else 'ring', CLS[f['cls']]))
    st = []
    for e in edges:
        if e.get('ring') or e.get('ramp'):
            d = np.hypot(*np.diff(e['p'], axis=0).T); g = np.abs(np.diff(e['h'])) / np.maximum(d, 4); i = int(g.argmax()); st.append((round(float(g[i]), 3), 'ring' if e.get('ring') else 'ramp', round(e['p'][i][0]), round(e['p'][i][1])))
    print('steepest', sorted(st, reverse=True)[:8]); o = []
    for e in edges:
        if not (e.get('ring') or e.get('ramp')): d = np.hypot(*np.diff(e['p'], axis=0).T); g = np.abs(np.diff(e['h'])) / np.maximum(d, 4); i = int(g.argmax()); o.append((round(float(g[i]), 3), e['name'], CLS[e['cls']], round(e['p'][i][0]), round(e['p'][i][1]), round(float(d[i]))))
    print('steepest elsewhere', sorted(o, reverse=True)[:8])
    print('crossings of the ring', len(A), 'too tight', len(bad), sorted(bad, key=lambda b: b[0])[:14]); return bad
def barns(B, yards):
    "low buildings on a farmyard: big ones are barns (12), houses are half-timbered"
    t = STRtree(yards); out = []; n = 0
    for b in B:
        f, h, sty, rf, shop, arch, name = b
        if h < 13 and not shop and len(t.query(f.centroid, predicate='intersects')): a = f.area; sty, rf = (12, 1) if a > 260 else (9, 1) if a > 90 else (sty, rf); h = max(4.2, min(h, 7.5)) if sty == 12 else h; n += sty == 12
        out.append((f, h, sty, rf, shop, arch, name))
    print('barns', n); return out

def railways():
    rails = []
    for g, r in load('segment', ['subtype', 'class', 'level_rules']):
        if r['subtype'] == 'rail' and r['class'] in ('standard_gauge', 'light_rail', 'subway') and g.geom_type == 'LineString':
            cuts = [(0, 1, 0)] if not r['level_rules'] else []
            if r['level_rules']:
                lv = sorted(((*(l['between'] or (0, 1)), l['value']) for l in r['level_rules'])); at = 0
                for a, b, v in lv:
                    if a > at: cuts.append((at, a, 0))
                    cuts.append((a, b, v)); at = max(at, b)
                if at < 1: cuts.append((at, 1, 0))
            for a, b, v in cuts:
                if v >= 0 and (b - a) * g.length > 2: rails.append((substring(g, a, b, normalized=True), min(v, 2)))
    return rails

def main():
    nodes, edges = tidy.tidy(*roads(), extras.rounds); print('nodes', len(nodes), 'edges', len(edges), 'km', round(sum(LineString(e['p']).length for e in edges) / 1000))
    rails = railways()
    heights(nodes, edges, rails); W0 = waters(); H0 = [g if g.geom_type == 'Polygon' else max(g.geoms, key=lambda q: q.area) for g, r in load('building', ['class']) if g.geom_type in ('Polygon', 'MultiPolygon') and g.area > 38]
    nodes, edges, corridor, _ = ring.build(nodes, edges, H0, W0, rails, AREA); nh = heights(nodes, edges, rails); clearance(edges); rds = extras.rounds(nodes, edges); G['rails'] = rails; G['rlt'] = STRtree([r[0] for r in rails])
    geo = [LineString(e['p']) for e in edges]; rt = STRtree(geo); G.update(edges=edges, rg=geo, rt=rt)
    b = buildings(rt, geo); shapely.prepare(corridor); n0 = len(b); b = [k for k in b if not corridor.intersects(k[0])]; print('buildings in the way of the ring', n0 - len(b)); b = clear_roads(b, rt, geo, edges); marks3d, b = landmarks(b); print('buildings', len(b)); G['build'] = b; G['bt'] = STRtree([k[0] for k in b]); G['bc'] = [(k[0].centroid.x, k[0].centroid.y) for k in b]
    big = STRtree([Point(c) for c, k in zip(G['bc'], b) if k[0].area > 60])
    for e, g in zip(edges, geo):
        n = len(big.query(g.buffer(45), predicate='intersects')); c_ = g.interpolate(0.5, normalized=True); inner = math.hypot(c_.x, c_.y) < 7500 and 1 < e['cls'] < 6; m_ = len(big.query(g.buffer(130), predicate='intersects')) if inner and not n else n
        e['urban'] = int(e['cls'] > 1 and ((not e['link'] and n / max(g.length, 40) * 100 > 0.9) or (inner and m_ > 1))); e['pave'] = 3.2 if e['cls'] in (2, 3) else 2.2
    G['land'] = lands(); G['lt'] = STRtree([l[2] for l in G['land']]); G['water'] = pontoons(W0, b); G['wt'] = STRtree(G['water'])
    extra = infill.close(b, edges, geo, G['land'], G['water'], rails, corridor); b = b + extra; G['build'] = b; G['bt'] = STRtree([k[0] for k in b]); G['bc'] = [(k[0].centroid.x, k[0].centroid.y) for k in b]; xt = STRtree([k[0] for k in extra])
    tr = np.array([(g.x, g.y) for g, r in load('land', ['subtype', 'class']) if r['class'] == 'tree' and g.geom_type == 'Point']); pt = shapely.points(tr); k = np.unique(rt.query(pt, predicate='dwithin', distance=90)[0]); tr = tr[k]; tr = np.delete(tr, np.unique(xt.query(shapely.points(tr), predicate='dwithin', distance=1.6)[0]), 0); hedges, tr = infill.green(b, edges, geo, G['land'], G['water'], rails, tr); G['trees'] = tr; G['tt'] = STRtree(shapely.points(tr)); print('trees', len(tr), 'land', len(G['land']))
    # traffic lights: at the junction nearest to each mapped light
    deg = collections.Counter(); [deg.update((e['a'], e['b'])) for e in edges]; rbn = {x for e in edges if e.get('rb') for x in (e['a'], e['b'])}; jn = [n for n in range(len(nodes)) if deg[n] > 2 and n not in rbn]; jt = STRtree(shapely.points(nodes[jn])); sig = set()
    for g, r in load('infrastructure', ['class']):
        if r['class'] == 'traffic_signals' and g.geom_type == 'Point':
            k = jt.query_nearest(g, max_distance=30)
            if len(k): sig.add(jn[int(k[0])])
    G['signals'] = [nodes[n] for n in sig]; H50 = terrain(G['water'], b); th, ln, power, towers = furniture(G['water']); ln += hedges; ft, yards = extras.farms(load, G, G['water']); th += ft; G['build'] = b = barns(b, yards); lines_ = extras.trams(nodes, edges); G['things'] = th; G['tht'] = STRtree([Point(t[1], t[2]) for t in th]); G['lines'] = ln; G['llt'] = STRtree([l[1] for l in ln]); G['lotcars'] = lots()[1]; G['pct'] = STRtree([Point(c[0], c[1]) for c in G['lotcars']])
    sht = STRtree(G['shops']); busy = [min(15, round(len(sht.query(g, predicate='dwithin', distance=28)) / max(60, g.length) * 55 + (0.6 if e['urban'] else 0))) for e, g in zip(edges, geo)]
    names = sorted({e['name'] for e in edges}); ni = {n: i for i, n in enumerate(names)}
    # the road network, in one piece: routes are planned over the whole map
    A = [np.round(nodes * 10).astype(np.int64).ravel(), np.round(nh * 100).astype(np.int64)]; N = []; F = []
    for e in edges:
        p = np.round(e['p'] * 10).astype(np.int64); up = e['h'].max() > 0
        N += [e['a'], e['b'], e['cls'] | e['one'] << 4 | e['link'] << 5 | e['urban'] << 6 | up << 7 | bool(e.get('ring')) << 8 | bool(e.get('rb')) << 9, round(e['w'] * 10), e['lanes'], int(e['v']), ni[e['name']], len(p) - 2]
        F += list(np.diff(p, axis=0)[:-1].ravel());  F += list(np.round(e['h'][1:-1] * 100).astype(int)) if up else []
    glob = np.concatenate([*A, np.array(N), np.array(F), np.array(busy), np.diff(H50.ravel(), prepend=0)]).astype('<i4').tobytes(); glob = zlib.compress(glob, 9)
    marks = {}
    for f, h, sty, rf, shop, arch, name in b:
        if name and f.area > 150 and any(w in name for w in ('kirche', 'Kirche', 'Rathaus', 'Philharmonie', 'Hauptbahnhof', 'Chilehaus', 'Landungsbr', 'Museum', 'museum', 'Krankenhaus', 'Planetarium', 'Michaelis', 'Petri', 'Jacobi', 'Katharinen', 'Nikolai', 'Fernmeldeturm', 'Tower', 'theater', 'Theater')): c = f.centroid; marks[name] = [round(c.x), round(c.y), round(h), round(f.area)]
    if os.environ.get('DRY'): return
    with mp.get_context('fork').Pool(4) as pool: res = pool.map(tile, [(i, j) for j in range(NS) for i in range(NX)], chunksize=8)
    places = [[(r['names'] or {}).get('primary'), round(g.x), round(g.y)] for g, r in load('division', ['names', 'subtype']) if g.geom_type == 'Point' and r['subtype'] in ('neighborhood', 'macrohood', 'locality', 'borough', 'microhood')]
    head = dict(boats=boats.runs(G['water'], geo, edges, AREA), gas=G['gas'], rounds=rds, trams=lines_, x0=X0, s0=S0, tile=T, nx=NX, ns=NS, nodes=len(nodes), edges=len(edges), points=len(F), names=names, marks=marks3d, cranes=cranes(G['water']), places=places, hg=[X0, S0, GRID, H50.shape[1], H50.shape[0]], power=power, towers=towers, towns=towns(nodes, edges, places), signals=sorted(sig), glob=len(glob), tiles=[[n, len(z)] for _, n, z, _ in res], attribution='© OpenStreetMap contributors, Overture Maps Foundation')
    os.makedirs(OUT, exist_ok=True); hj = zlib.compress(json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode(), 9)
    with open(f'{OUT}/world.bin', 'wb') as f: f.write(b'HHW1' + struct.pack('<I', len(hj)) + hj + glob); [f.write(z) for _, _, z, _ in res]
    json.dump(marks, open(f'{SRC}/marks.json', 'w'), ensure_ascii=False, indent=0)
    print('size MB', round(os.path.getsize(f'{OUT}/world.bin') / 1e6, 2), 'glob', len(glob) // 1024, 'KB head', len(hj) // 1024, 'KB signals', len(sig), 'biggest tile', max(len(z) for _, _, z, _ in res) // 1024, 'KB', 'buildings', sum(r[3]['b'] for r in res), 'trees', sum(r[3]['t'] for r in res))
if __name__ == '__main__': main()
