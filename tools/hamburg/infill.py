"""Closes the gaps along the streets. Where the map has a stretch of street in a built-up quarter with nothing beside it, a house
in the manner of its neighbours is put there: joined to the next one where the quarter is tall, standing free where it is low."""
import math, collections
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon

def close(B, edges, geo, land, water, rails, clearing):
    "B: buildings (outline, height, style, roof, shop, arch, name); returns the new ones"
    rng = np.random.default_rng(17); bt = STRtree([b[0] for b in B]); cen = np.array([(b[0].centroid.x, b[0].centroid.y) for b in B]); rt = STRtree(geo); wt = STRtree(water); rl = STRtree([r[0] for r in rails])
    keep = [g for p, k, g in land if k in (2, 3, 4, 7, 8, 10) or k == 1 and (p == 5 or g.area > 2500)]; kt = STRtree(keep); new = []; cell = collections.defaultdict(list); why = collections.Counter()
    def clash(q, i, own):
        "is anything in the way of this outline? own: the street it stands at"
        if len(bt.query(q.buffer(own), predicate='intersects')): return 'house'
        for k in cell_of(q):
            if new[k][0].buffer(own if own > 1 else -.05).intersects(q): return 'new'
        for k in rt.query(q, predicate='dwithin', distance=13):
            if q.distance(geo[k]) < edges[k]['w'] / 2 + (edges[k].get('pave') or 2.2) + .25: return 'street'
        if len(rl.query(q, predicate='dwithin', distance=9)): return 'rail'
        if len(wt.query(q, predicate='dwithin', distance=7)): return 'water'
        if len(kt.query(q.buffer(-.8), predicate='intersects')): return 'park'
        if clearing is not None and clearing.intersects(q): return 'ring'
        return None
    def cell_of(q): x0, y0, x1, y1 = q.bounds; return {k for i in range(int(x0 // 40) - 1, int(x1 // 40) + 2) for j in range(int(y0 // 40) - 1, int(y1 // 40) + 2) for k in cell[i, j]}
    for ei in sorted(range(len(edges)), key=lambda i: (edges[i]['cls'], -geo[i].length)):
        e, g = edges[ei], geo[ei]
        if not e['urban'] or e['cls'] < 2 or e['cls'] > 5 or e['link'] or e.get('rb') or e['h'].max() > 0 or g.length < 34: continue
        for sd in (-1, 1):
            d = 9.; L = g.length - 9
            while d < L - 8:
                m = g.interpolate(d + 8); near = bt.query(m, predicate='dwithin', distance=95); near = [k for k in near if B[k][1] > 4.2 and 70 < B[k][0].area < 2600 and B[k][2] not in (9, 12)]
                if len(near) < 4: d += 24; why['open country'] += 1; continue
                hs = np.array([B[k][1] for k in near]); h0 = float(np.median(hs)); tall = h0 >= 9; src = B[near[int(rng.integers(len(near)))]]
                if src[2] in (7,) and rng.random() < .6: d += 20; continue
                w = float(rng.uniform(14, 21) if tall else rng.uniform(9.5, 12.5)); dp = float(rng.uniform(11.5, 13.5) if tall else rng.uniform(8.5, 10.5)); back = (e.get('pave') or 2.2) + e['w'] / 2 + (.45 if tall else float(rng.uniform(3, 5.5)))
                if src[2] == 7: w, dp = float(rng.uniform(22, 32)), float(rng.uniform(15, 20))
                if d + w > L: w = L - d
                if w < 8: break
                a, b = (np.array(g.interpolate(z).coords[0]) for z in (d, d + w)); u = b - a; l = np.hypot(*u)
                if l < w * .985: d += 6; continue                    # the street bends here
                u /= l; n = np.array([u[1], -u[0]]) * sd; ok = None
                for ww in ((w, w * .72) if tall else (w,)):
                    q = Polygon([a + n * back, a + u * ww + n * back, a + u * ww + n * (back + dp), a + n * (back + dp)]); r = clash(q, ei, .02 if tall and src[2] != 7 else 3.4)
                    if r is None: ok = (q, ww); break
                    why[r] += 1
                if ok is None: d += 4.5 if tall else 3.5; continue
                q, ww = ok; h = float(np.clip(src[1] if tall and src[1] > 8 else h0 * rng.uniform(.9, 1.12), 4.6, 24)); st = src[2]
                if tall and st in (6, 10): st = 3
                if not tall and st not in (6, 10, 7): st = 6 if rng.random() < .6 else 10
                rf = 0 if st in (4, 7, 11, 5) else 1 if not tall else 3 if rng.random() < .55 else 1; shop = 0
                if e['cls'] < 5 and tall and st != 7 and rng.random() < .3: shop = int(rng.choice([1, 2, 3, 8, 9, 10, 11, 12]))
                q = shapely.geometry.polygon.orient(q); k = len(new); new.append((q, h, st, rf, shop, False, '')); c = q.centroid; cell[int(c.x // 40), int(c.y // 40)].append(k); d += ww + (.03 if tall and st != 7 else float(rng.uniform(4, 7)))
    print('gaps closed with', len(new), 'houses', dict(collections.Counter(n[2] for n in new)), 'in the way:', dict(why)); return new

def _clear(P, edges, geo, rt, extra, own=None):
    "which of the points lie outside every carriageway with its pavement, plus `extra` metres"
    w = np.array([e['w'] / 2 + (e.get('pave') or 2.2) if e['urban'] else e['w'] / 2 + .8 for e in edges]); pt = shapely.points(P); i, k = rt.query(pt, predicate='dwithin', distance=13); d = shapely.distance(pt[i], np.array(geo, dtype=object)[k]); bad = d < w[k] + extra
    ok = np.ones(len(P), bool); ok[i[bad]] = False; return ok

def green(B, edges, geo, land, water, rails, trees):
    "hedges and fences in front of the houses, trees along the streets and in the yards behind them: (lines, trees)"
    rng = np.random.default_rng(23); outl = np.array([b[0] for b in B], dtype=object); bt = STRtree(outl); rt = STRtree(geo); wt = STRtree(water); rl = STRtree([r[0] for r in rails]); hard = [g for p, k, g in land if k in (3, 5, 6, 7, 8, 10)]; ht = STRtree(hard); tt = STRtree(shapely.points(trees)); lines = []; new = []
    home = np.array([b[2] in (2, 3, 5, 6, 10) and not b[4] for b in B]); low = np.array([b[2] in (6, 10) for b in B])
    for ei, (e, g) in enumerate(zip(edges, geo)):
        if not e['urban'] or not 2 <= e['cls'] <= 5 or e['link'] or e.get('rb') or e['h'].max() > 0 or g.length < 30: continue
        L = g.length; D = np.arange(6, L - 6, 2.); pv = e.get('pave') or 2.2; a = shapely.get_coordinates(shapely.line_interpolate_point(g, D)); c = shapely.get_coordinates(shapely.line_interpolate_point(g, D + .5)); u = (c - a) * 2; n0 = np.column_stack([u[:, 1], -u[:, 0]])
        for sd in (-1, 1):
            n = n0 * sd; o = e['w'] / 2 + pv; P = a + n * (o + .35); pt = shapely.points(P); ok = _clear(P, edges, geo, rt, .2)
            i, d = bt.query_nearest(pt, max_distance=11, return_distance=True, all_matches=False); near = np.full(len(P), -1); dist = np.full(len(P), 99.); near[i[0]] = i[1]; dist[i[0]] = d
            z = rng.random(); kind = None if z < .22 else 1 if z < .68 else 0 if z < .9 else 2; f = ok & (near >= 0) & (dist > 2.3); f[f] &= home[near[f]]
            if len(hard): f[np.unique(ht.query(pt, predicate='intersects')[0])] = False
            if kind is not None and f.any():
                run = []; door = rng.integers(3, 6)
                for j in range(len(P) + 1):
                    cut = j == len(P) or not f[j] or (run and near[j] != near[run[-1]]) or len(run) > door
                    if cut:
                        if len(run) > 2: lines.append((kind, LineString(P[run])))
                        run = []; door = rng.integers(3, 6); continue
                    run.append(j)
            # a row of trees: in the pavement of a wide one, else just behind it
            if rng.random() < (.72 if e['cls'] < 5 else .5):
                q = np.arange(int(rng.integers(0, 5)), len(P), int(rng.integers(6, 9)));
                if not len(q): continue
                wide = pv > 3; T = a[q] + n[q] * (o - .5 if wide else o + 1.15); tp = shapely.points(T); k = _clear(T, edges, geo, rt, -.75 if wide else .3); k[np.unique(bt.query(tp, predicate='dwithin', distance=2.7)[0])] = False; k[np.unique(tt.query(tp, predicate='dwithin', distance=8)[0])] = False; k[np.unique(wt.query(tp, predicate='dwithin', distance=2)[0])] = False; k[np.unique(rl.query(tp, predicate='dwithin', distance=6)[0])] = False; new.append(T[k])
    n1 = sum(map(len, new)); x0, y0, x1, y1 = shapely.total_bounds(outl); X, Y = np.meshgrid(np.arange(x0, x1, 27), np.arange(y0, y1, 27)); Q = np.column_stack([X.ravel(), Y.ravel()]); Q += rng.uniform(-9, 9, Q.shape); qp = shapely.points(Q); i = bt.query(qp, predicate='dwithin', distance=32)[0]; k = np.bincount(i, minlength=len(Q)) >= 3
    k[np.unique(bt.query(qp, predicate='dwithin', distance=4.6)[0])] = False; k[np.unique(ht.query(qp, predicate='intersects')[0])] = False; k[np.unique(wt.query(qp, predicate='dwithin', distance=3)[0])] = False; k[np.unique(rl.query(qp, predicate='dwithin', distance=8)[0])] = False; k[np.unique(tt.query(qp, predicate='dwithin', distance=11)[0])] = False; k &= _clear(Q, edges, geo, rt, 2.5); new.append(Q[k])
    print('front gardens', len(lines), 'lines', round(sum(l.length for _, l in lines) / 1000), 'km; street trees', n1, 'yard trees', int(k.sum())); return lines, np.vstack([trees, *new])
