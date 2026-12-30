"""Makes the mapped streets simple enough to drive: a street mapped as two carriageways becomes one street, junctions that
are mapped as a knot of short pieces become one point, slip lanes at town junctions go, sharp corners get a curve, and
ramps get the width and the bends of a real Autobahn exit. Runs before the heights are worked out."""
import math, collections
import numpy as np, shapely, scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
from shapely import STRtree
from shapely.geometry import LineString, Point

ang = lambda u, v: abs(math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]))
length = lambda p: float(np.hypot(*np.diff(p, axis=0).T).sum())
def cum(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
def head(p, d=12.):
    "direction in which a line leaves its first point, over the first d metres"
    D = cum(p); d = min(d, D[-1]); q = np.array([np.interp(d, D, p[:, k]) for k in (0, 1)]) - p[0]; return q / (np.hypot(*q) or 1)

class Net:
    def __init__(s, nodes, edges): s.n = [np.asarray(q, float) for q in nodes]; s.e = [e for e in edges]; s.index()
    def index(s):
        s.at = collections.defaultdict(list)
        for e in s.e: s.at[e['a']].append(e); s.at[e['b']].append(e)
    def drop(s, bad): bad = {id(e) for e in bad}; s.e = [e for e in s.e if id(e) not in bad]; s.index()
    def strong(s, without=()):
        w = {id(e) for e in without}; L = [e for e in s.e if id(e) not in w]; r = [e['a'] for e in L] + [e['b'] for e in L if not e['one']]; c = [e['b'] for e in L] + [e['a'] for e in L if not e['one']]
        _, lab = connected_components(sp.coo_matrix((np.ones(len(r)), (r, c)), shape=(len(s.n),) * 2), directed=True, connection='strong'); return lab
    def biggest(s):
        lab = s.strong(); used = [e['a'] for e in s.e]; big = np.bincount(lab[used]).argmax(); n = len(s.e); s.drop([e for e in s.e if lab[e['a']] != big or lab[e['b']] != big]); return n - len(s.e)
    def end(s, e, which, node, p=None):
        "hang one end of an edge on another node: the street bends over to it gently"
        p = s.n[node] if p is None else p; q = e['p'] if which == 'b' else e['p'][::-1]; v = e['lev'] if which == 'b' else e['lev'][::-1]; dl = p - q[-1]; m = float(np.hypot(*dl)); L = cum(q)[-1]
        if m > .01:
            if m > .3 and L > 12:                                   # points close enough together to bend
                D = cum(q); u = np.unique(np.r_[D, np.arange(6, L - 3, 6)]); i = np.clip(np.searchsorted(D, u, 'right') - 1, 0, len(D) - 2); v = np.where(np.isin(u, D), v[np.clip(np.searchsorted(D, u), 0, len(D) - 1)], np.where(np.minimum(v[i], v[i + 1]) > 0, np.maximum(v[i], v[i + 1]), 0)); q = np.column_stack([np.interp(u, D, q[:, k]) for k in (0, 1)])
            D = cum(q); R = min(L, max(36, 4.5 * m)); t = np.clip(1 - (L - D) / max(R, .1), 0, 1); q = q + (t * t * (3 - 2 * t))[:, None] * dl; q[-1] = p
        e['p'], e['lev'] = (q, v) if which == 'b' else (q[::-1], v[::-1]); e[which] = node
    def split(s, e, d):
        p = e['p']; D = cum(p); i = min(len(p) - 2, max(0, int(np.searchsorted(D, d) - 1))); t = (d - D[i]) / max(1e-6, D[i + 1] - D[i]); c = p[i] + (p[i + 1] - p[i]) * t; s.n.append(c); n = len(s.n) - 1; l = max(e['lev'][i], e['lev'][i + 1]) if min(e['lev'][i], e['lev'][i + 1]) else 0
        f = dict(e); f['a'] = n; f['p'] = np.vstack([c[None], p[i + 1:]]); f['lev'] = np.r_[l, e['lev'][i + 1:]]; e['b'] = n; e['p'] = np.vstack([p[:i + 1], c[None]]); e['lev'] = np.r_[e['lev'][:i + 1], l]; s.e.append(f); return n, f

def merge_twins(N, loose=False):
    "a street with a carriageway for each direction becomes one two-way street along the longer of the two"
    one = [e for e in N.e if e['one'] and e['cls'] > 1 and not e['link'] and not e.get('rb')]; nxt = collections.defaultdict(list)
    for e in one: nxt[e['a']].append(e)
    prv = {}; suc = {}
    for e in one:
        h = -head(e['p'][::-1]); c = [(ang(h, head(f['p'])), i) for i, f in enumerate(nxt[e['b']]) if f['name'] == e['name'] and f is not e and id(f) not in prv]
        if c:
            a, i = min(c)
            if a < .7: suc[id(e)] = nxt[e['b']][i]; prv[id(suc[id(e)])] = e
    seen = set(); S = []
    for e in one:
        if id(e) in seen: continue
        f = e; k = 0
        while id(f) in prv and prv[id(f)] is not e and k < 400: f = prv[id(f)]; k += 1
        L = []
        while f is not None and id(f) not in seen: L.append(f); seen.add(id(f)); f = suc.get(id(f))
        S.append(L)
    S.sort(key=lambda L: -sum(length(e['p']) for e in L)); gone = {}; keep = {}; geo = {id(e): LineString(e['p']) for e in one}; tree = STRtree([geo[id(e)] for e in one])
    def facing(g, p, u, dist):
        "is the line g within dist of p, running the other way?"
        d = g.project(Point(p)); L = g.length; q = np.array(g.interpolate(d).coords[0])
        if np.hypot(*(q - p)) > dist: return False
        a, b = (np.array(g.interpolate(max(0, min(L, d + z))).coords[0]) for z in (-4, 4)); return ang(b - a, u) > 2.5
    for L in S:
        for e in L:
            if id(e) in gone: continue
            g = geo[id(e)]
            for j in tree.query(g, predicate='dwithin', distance=34):
                f = one[j]; h = geo[id(f)]
                if f is e or id(f) in gone or id(f) in keep or (f['name'] != e['name'] and not (loose and f['cls'] == e['cls'])) or any(f is q for q in L): continue
                t = [(i + .5) / 6 for i in range(6)]; ok = 0
                for x in t:
                    p = np.array(h.interpolate(x, normalized=True).coords[0]); u = np.array(h.interpolate(min(1, x + .05), normalized=True).coords[0]) - np.array(h.interpolate(max(0, x - .05), normalized=True).coords[0]); ok += any(facing(geo[id(q)], p, u, 34) for q in L if id(q) not in gone and geo[id(q)].distance(Point(p)) < 34)
                if ok >= 5: gone[id(f)] = (f, L); [keep.__setitem__(id(q), 1) for q in L if id(q) not in gone and geo[id(q)].distance(h) < 34]
    # which keepers really have a twin beside them: only those become two-way
    G = [f for f, _ in gone.values()]; gt = STRtree([geo[id(f)] for f in G]) if G else None; two = []
    for e in one:
        if id(e) in gone or id(e) not in keep: continue
        g = geo[id(e)]; near = [G[j] for j in gt.query(g, predicate='dwithin', distance=36)]; ok = 0
        for x in (.1, .3, .5, .7, .9):
            p = np.array(g.interpolate(x, normalized=True).coords[0]); u = np.array(g.interpolate(min(1, x + .05), normalized=True).coords[0]) - np.array(g.interpolate(max(0, x - .05), normalized=True).coords[0]); ok += any(facing(geo[id(f)], p, u, 36) for f in near)
        if ok >= 3 or g.length < 45 and ok: two.append(e)
    N.drop(G); mine = {id(e) for e in two}; mv = {}
    for f, L in gone.values():
        for w in 'ab':
            n = f[w]
            if n in mv or not N.at.get(n) or any(id(e) in mine for e in N.at[n]): continue
            c = [e for e in L if id(e) in mine]
            if not c: continue
            p = Point(N.n[n]); e = min(c, key=lambda q: LineString(q['p']).distance(p)); mv[n] = e
    # hang what hung on the lost carriageway on the one that stays
    parts = {id(e): [e] for e in two}
    for n, e in mv.items():
        P = parts[id(e)]; pt = Point(N.n[n]); q = min(P, key=lambda k: LineString(k['p']).distance(pt)); g = LineString(q['p'])
        if g.distance(pt) > 40: continue
        d = g.project(pt)
        if d < 11: m = q['a']
        elif d > g.length - 11: m = q['b']
        else: m, f = N.split(q, d); P.append(f)
        for x in N.at[n]:
            for w in 'ab':
                if x[w] == n: N.end(x, w, m)
        N.index()
    for P in parts.values():
        for e in P: e['one'] = False; e['twin'] = True
    N.drop([e for e in N.e if e['a'] == e['b'] and length(e['p']) < 80]); return len(G), len(two)

def contract(N, dist, span=30.):
    "pieces shorter than dist between two junctions disappear: their ends become one junction"
    par = list(range(len(N.n)))
    def root(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    mem = {i: [i] for i in range(len(N.n))}; done = 0
    def weight(i): return sum({0: 40, 1: 30, 2: 12, 3: 7, 4: 3}.get(e['cls'], 1) for e in N.at[i] if not e['link']) + .1
    for e in sorted((e for e in N.e if e['a'] != e['b']), key=lambda e: length(e['p'])):
        if length(e['p']) > dist: break
        if e.get('rb') or e['cls'] < 2 or any(x.get('rb') or x.get('ex') or x['cls'] < 2 and x['one'] for n in (e['a'], e['b']) for x in N.at[n]) or max(e['lev']) > 0 and len({max(x['lev']) for n in (e['a'], e['b']) for x in N.at[n]}) > 2: continue
        a, b = root(e['a']), root(e['b'])
        if a == b: continue
        q = np.array([N.n[i] for i in mem[a] + mem[b]])
        if np.hypot(*(q.max(0) - q.min(0))) > span: continue
        par[b] = a; mem[a] += mem.pop(b); done += 1
    for a, m in list(mem.items()):
        if len(m) < 2: continue
        w = np.array([weight(i) for i in m]); w = w * (w > .45 * w.max()); N.n[a] = (np.array([N.n[i] for i in m]) * w[:, None]).sum(0) / w.sum()
    ch = {i for m in mem.values() if len(m) > 1 for i in m}; bad = []
    for e in N.e:
        a, b = root(e['a']), root(e['b'])
        if a == b and (e['a'] != e['b'] or length(e['p']) < 60) and length(e['p']) < 90: bad.append(e); continue
        for w, r in (('a', a), ('b', b)):
            if e[w] in ch: N.end(e, w, r)
    N.drop(bad); return done

def fair(N):
    "a main street runs through its junctions without a wobble"
    big = 0.
    for n, L in list(N.at.items()):
        A = [e for e in L if not e['link'] and not e.get('rb') and e['cls'] > 1]
        if len(A) != len(L) or len(A) < 2: continue
        best = None
        for i in range(len(A)):
            for k in range(i):
                e, f = A[i], A[k]
                if e is f: continue
                a, b = (x['p'] if x['a'] == n else x['p'][::-1] for x in (e, f)); g = 26
                if min(length(a), length(b)) < 14: continue
                P = [np.array([np.interp(min(g, cum(q)[-1]), cum(q), q[:, c]) for c in (0, 1)]) for q in (a, b)]; t = math.pi - ang(P[0] - N.n[n], P[1] - N.n[n]); sc = (e['cls'] + f['cls'], e['name'] != f['name'], t)
                if t < 1.0 and (best is None or sc < best[0]): best = (sc, P)
        if not best: continue
        P = best[1]; u = P[1] - P[0]; l = np.hypot(*u); u /= l; x = N.n[n] - P[0]; off = x[0] * u[1] - x[1] * u[0]; mv = np.array([u[1], -u[0]]) * -off * .6; m = abs(off) * .6
        if .25 < m < 9:
            N.n[n] = N.n[n] + mv; big = max(big, m)
            for e in L:
                for w in 'ab':
                    if e[w] == n: N.end(e, w, n)
    return round(big, 1)

def twins(N):
    "two streets between the same two junctions, side by side: the bigger one stays"
    by = collections.defaultdict(list); bad = []
    for e in N.e: by[frozenset((e['a'], e['b']))].append(e)
    for L in by.values():
        L.sort(key=lambda e: (e['link'], e['cls'], e['one'], length(e['p'])))
        for i, e in enumerate(L):
            for f in L[i + 1:]:
                if any(f is q for q in bad) or any(e is q for q in bad) or f.get('rb') or e['cls'] < 2: continue
                if LineString(e['p']).hausdorff_distance(LineString(f['p'])) < 24 or f['link'] and not f.get('ex'):
                    if e['one'] and (not f['one'] or f['a'] != e['a']): e['one'] = False
                    bad.append(f)
    N.drop(bad); return len(bad)

def free(N, cand):
    "drop the candidates one by one as long as every street can still be reached and left"
    n = 0; todo = list(cand); step = max(1, len(todo) // 14)
    def go(L):
        nonlocal n
        if not L: return
        lab = N.strong(L); w = {id(e) for e in L}; u = [e['a'] for e in N.e if id(e) not in w] + [e['b'] for e in N.e if id(e) not in w]
        if len(set(lab[u].tolist())) == 1 and all(any(id(x) not in w for x in N.at[k]) for e in L for k in (e['a'], e['b'])): N.drop(L); n += len(L); return
        if len(L) > 1: go(L[:len(L) // 2]); go(L[len(L) // 2:])
    for i in range(0, len(todo), step): go(todo[i:i + step])
    return n

def join(N):
    "a point where only two like pieces meet is no junction"
    done = 0
    for n in list(N.at):
        L = N.at[n]
        if len(L) != 2 or L[0] is L[1]: continue
        e, f = L
        if any(e[k] != f[k] for k in ('cls', 'one', 'link', 'name')) or e.get('rb') or f.get('rb') or e['w'] != f['w']: continue
        if e['one']:
            if e['b'] != n: e, f = f, e
            if e['b'] != n or f['a'] != n: continue
        else:
            if e['a'] == n: e['p'] = e['p'][::-1]; e['lev'] = e['lev'][::-1]; e['a'], e['b'] = e['b'], e['a']
            if f['b'] == n: f['p'] = f['p'][::-1]; f['lev'] = f['lev'][::-1]; f['a'], f['b'] = f['b'], f['a']
        if e['a'] == f['b'] or length(e['p']) + length(f['p']) > 900 or any({x['a'], x['b']} == {e['a'], f['b']} for x in N.at[e['a']]): continue
        e['p'] = np.vstack([e['p'], f['p'][1:]]); e['lev'] = np.r_[e['lev'], f['lev'][1:]]; e['b'] = f['b']; e['v'] = min(e['v'], f['v']); N.e = [x for x in N.e if x is not f]; N.at[n] = []; N.at[f['b']] = [e if x is f else x for x in N.at[f['b']]]; done += 1
    N.index(); return done

def soften(p, lev, R, keep=0., step=8.):
    "the widest of: as mapped, pushed outwards, evened out"
    if len(p) < 3 or length(p) < 24: return p, lev
    T = lambda q: bends({'p': q[0]}); a = (p, lev)
    if T(a) >= R * .95: return a
    c = [_soften(p, lev, R, keep, step, k) for k in ((True, False) if keep else (False,))]; b = max(c, key=lambda q: min(T(q), R)); return b if T(b) > T(a) else a

def _soften(p, lev, R, keep, step, loop):
    "round every bend that is tighter than R; the ends stay, and leave in the direction they had"
    L = length(p)
    if L < 24 or len(p) < 3: return p, lev
    D = cum(p); n = max(4, int(math.ceil(L / step))); u = np.linspace(0, L, n + 1); q = np.column_stack([np.interp(u, D, p[:, k]) for k in (0, 1)]); q0 = q.copy(); w = np.maximum(.12, np.minimum(1, np.minimum(u, L - u) / max(1, keep))) if keep else np.ones(n + 1)
    def bend(q): v = np.diff(q, axis=0); h = np.unwrap(np.arctan2(v[:, 1], v[:, 0])); l = np.hypot(*v.T); return np.r_[0, np.abs(np.diff(h)) / np.maximum(.5, (l[1:] + l[:-1]) / 2), 0]
    h0 = np.unwrap(np.arctan2(*np.diff(q, axis=0).T[::-1])); sg = np.sign(h0[-1] - h0[0]); ker = np.hanning(9)[1:-1]; ker /= ker.sum()
    for _ in range(500 if loop else 0):                             # a loop is pushed outwards: evening it out would only pull it tight
        k = bend(q); ex = np.maximum(0, k * R - 1)
        if ex.max() < .04: break
        t = np.gradient(q, axis=0); t /= np.maximum(1e-6, np.hypot(*t.T))[:, None]; out = np.column_stack([t[:, 1], -t[:, 0]]) * sg; f = np.convolve(np.minimum(ex, 1.5), ker, 'same')[:n + 1] * np.minimum(1, np.minimum(u, L - u) / 30); m = q + out * f[:, None] * .5
        m[1:-1] += .35 * (.5 * (m[:-2] + m[2:]) - m[1:-1]); D2 = cum(m); m = np.column_stack([np.interp(np.linspace(0, D2[-1], n + 1), D2, m[:, c]) for c in (0, 1)]); m[0], m[-1] = p[0], p[-1]
        if np.hypot(*(m - q0).T).max() > 60: break
        q = m
    for _ in range(0 if loop else 400):
        k = bend(q); hot = k > 1 / R
        if not hot.any(): break
        hot = np.convolve(hot, np.ones(5), 'same') > 0; m = q.copy(); m[1:-1] = .25 * q[:-2] + .5 * q[1:-1] + .25 * q[2:]; f = (hot * w)[:, None]; q = q * (1 - f) + m * f; q[0], q[-1] = p[0], p[-1]
    if np.hypot(*(q - q0).T).max() < .3: return p, lev
    i = np.clip(np.searchsorted(D, u, 'right') - 1, 0, len(D) - 2); lv = np.where(np.minimum(lev[i], lev[i + 1]) > 0, np.maximum(lev[i], lev[i + 1]), np.where(np.abs(u - D[i]) < .1, lev[i], np.where(np.maximum(lev[i], lev[i + 1]) > 0, np.maximum(lev[i], lev[i + 1]), 0))); return q, lv

def bends(e):
    "tightest radius of an edge away from its ends"
    p = e['p']; L = length(p)
    if L < 30: return 1e9
    D = cum(p); n = int(L / 7); u = np.linspace(0, L, n + 1); q = np.column_stack([np.interp(u, D, p[:, k]) for k in (0, 1)]); v = np.diff(q, axis=0); h = np.unwrap(np.arctan2(v[:, 1], v[:, 0])); return 7 / max(1e-4, float((np.abs(h[2:] - h[:-2]) / 2).max())) if len(h) > 2 else 1e9

def audit(nodes, edges, say=''):
    deg = collections.defaultdict(list)
    for e in edges: deg[e['a']].append((e, 1)); deg[e['b']].append((e, -1))
    J = [n for n in deg if len(deg[n]) > 2]; many = sum(len(deg[n]) > 4 for n in J); sharp = []; T = STRtree(shapely.points(np.array([nodes[n] for n in J]))); a, b = T.query(shapely.points(np.array([nodes[n] for n in J])), predicate='dwithin', distance=22)
    near = len({int(x) for x, y in zip(a, b) if x != y and not (any(e.get('rb') or e['cls'] < 2 for e, _ in deg[J[x]]))})
    for n in J:
        H = [(head(e['p'] if d > 0 else e['p'][::-1], 14), e) for e, d in deg[n] if not e['link'] and not e.get('rb') and e['cls'] > 1]
        for i in range(len(H)):
            for k in range(i): 
                if ang(H[i][0], H[k][0]) < .5: sharp.append(n)
    lk = [bends(e) for e in edges if e['link']]; st = [bends(e) for e in edges if not e['link'] and not e.get('rb') and e['cls'] > 1]
    tight = [(round(bends(e)), *np.round(e['p'][len(e['p']) // 2]).tolist(), round(length(e['p']))) for e in edges if e['link'] and bends(e) < 40]
    if say == 'tidied': print('tight ramps', tight)
    print(f"{say}: junctions {len(J)}, more than 4 arms {many}, another junction within 22 m {near}, arms closer than 29 deg {len(set(sharp))}, pieces under 15 m {sum(length(e['p']) < 15 for e in edges)}, ramps {len(lk)} tightest {min(lk or [0]):.0f} m, under 40 m {sum(r < 40 for r in lk)}, street bends under 9 m {sum(r < 9 for r in st)}, edges {len(edges)}"); return set(sharp)

def tidy(nodes, edges, rounds):
    for e in edges: e['h'] = np.zeros(len(e['p']))
    rounds(nodes, edges); N = Net(nodes, edges); [e.pop('h') for e in N.e]; audit(N.n, N.e, 'as mapped')
    print('carriageways merged', merge_twins(N), 'cut off', N.biggest())
    print('other names', merge_twins(N, True), 'cut off', N.biggest())
    # every ramp that hangs on an Autobahn or a trunk road belongs to an exit and stays as it is
    fast = {n for e in N.e if e['cls'] < 2 for n in (e['a'], e['b'])}
    for _ in range(12): fast |= {n for e in N.e if e['link'] and (e['a'] in fast or e['b'] in fast) for n in (e['a'], e['b'])}
    for e in N.e:
        if e['link'] and (e['a'] in fast or e['b'] in fast): e['ex'] = True
    town = [e for e in N.e if e['link'] and not e.get('ex')]; print('slip lanes in town', len(town), 'dropped', free(N, town), 'cut off', N.biggest())
    for d in (10, 16, 24): print('junctions pulled together', d, contract(N, d, 26 if d < 20 else 32), 'doubles', twins(N), 'joined', join(N))
    stub = [e for e in N.e if e['cls'] > 4 and length(e['p']) < 45 and min(len(N.at[e['a']]), len(N.at[e['b']])) == 1]; N.drop(stub); print('stubs', len(stub), 'joined', join(N))
    # two streets that leave a junction almost side by side: the smaller one goes if nobody needs it, otherwise it swings away
    for _ in range(3):
        cand = {}; 
        for n, L in N.at.items():
            H = [(head(e['p'] if e['a'] == n else e['p'][::-1], 14), e) for e in L if not e.get('rb') and e['cls'] > 1]
            for i in range(len(H)):
                for k in range(i):
                    if ang(H[i][0], H[k][0]) < .55: e = max(H[i][1], H[k][1], key=lambda x: (x['link'], x['cls'], -length(x['p']))); cand[id(e)] = e
        c = [e for e in cand.values() if e['cls'] > 3 and length(e['p']) < 420 and not e['link'] or e['link'] and not e.get('ex')]; k = free(N, c); print('side by side', len(cand), 'dropped', k, 'joined', join(N), 'cut off', N.biggest())
        if not k: break
    many = [e for n, L in N.at.items() if len(L) > 4 for e in sorted(L, key=lambda x: (x['cls'], -length(x['p'])))[4:] if e['cls'] > 4 and not e.get('rb')]; print('fifth arms', len(many), 'dropped', free(N, list({id(e): e for e in many}.values())), join(N))
    print('pulled together again', contract(N, 20, 30), twins(N), join(N), 'cut off', N.biggest())
    print('evened out by', [fair(N) for _ in range(6)])
    for e in N.e:
        R = 45 if e.get('ex') else 260 if e['cls'] == 0 else 90 if e['cls'] == 1 else 0 if e.get('rb') else 30 if e['cls'] < 4 else 16
        if R: e['p'], e['lev'] = soften(e['p'], np.asarray(e['lev']), R, 14 if e.get('ex') or e['cls'] < 2 else 0)
        if e.get('rb'): e['w'] = max(e['w'], 6.4); e['lanes'] = 1; continue
        if e['link']: e['w'], e['lanes'] = (7.2, 1) if e['one'] else (9, 1); continue
        c = e['cls']
        if c == 0: e['w'], e['lanes'] = (12.6, 3) if e['one'] else (15, 2)
        elif c == 1: e['w'], e['lanes'] = (8.6, 2) if e['one'] else (14.6, 2)
        elif c < 5 and e.get('twin') and c < 4: e['w'], e['lanes'] = 13.6, 2
        elif c == 2: e['w'], e['lanes'] = (7.4, 2) if e['one'] else (12.8, 2)
        elif c == 3: e['w'], e['lanes'] = (6.8, 2) if e['one'] else (9, 1)
        elif c == 4: e['w'], e['lanes'] = (5.6, 1) if e['one'] else (8.2, 1)
        else: e['w'], e['lanes'] = (5, 1) if e['one'] else (6.8, 1)
    # a street keeps its width: a short piece between two wider ones of the same name is as wide as they are
    for e in N.e:
        for n in (e['a'], e['b']):
            for f in N.at[n]:
                if f is not e and f['name'] == e['name'] and e['name'] and f['cls'] == e['cls'] and f['one'] == e['one'] and f['w'] > e['w'] and length(e['p']) < 120: e['w'], e['lanes'] = f['w'], f['lanes']
    for e in N.e: e.pop('twin', None); e.pop('ex', None); e.pop('rb', None)
    used = sorted({x for e in N.e for x in (e['a'], e['b'])}); m = {o: i for i, o in enumerate(used)}
    for e in N.e: e['a'] = m[e['a']]; e['b'] = m[e['b']]; e['p'][0], e['p'][-1] = N.n[used[e['a']]], N.n[used[e['b']]]
    nodes = np.array([N.n[i] for i in used])
    # points at most 24 m apart, so bridges can rise
    for e in N.e:
        p, v = e['p'], e['lev']; q = [p[0]]; w = [v[0]]
        for i in range(1, len(p)): k = max(1, math.ceil(np.hypot(*(p[i] - p[i - 1])) / 24)); q += [p[i - 1] + (p[i] - p[i - 1]) * j / k for j in range(1, k + 1)]; w += [max(v[i - 1], v[i]) if j < k else v[i] for j in range(1, k + 1)]
        e['p'] = np.array(q); e['lev'] = np.array(w)
    e0 = N.e; audit(nodes, e0, 'tidied'); return nodes, e0
