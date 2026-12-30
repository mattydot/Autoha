"""The articulated lorry: tractor unit and semi-trailer from two CC BY models, own chassis, fairings, tank and wheels layout.
   usage: truck.py <folder with the source models> <out folder>"""
import sys, os, math, re
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import *

SRCD, OUTD = sys.argv[1], sys.argv[2]
L, W, HL = 16.5, 2.55, 8.25

def soupof(path, cfg, at, keep, xf):
    """slots of the wanted objects, moved to the game's frame by xf(points) and its scale"""
    bpy.ops.wm.read_factory_settings(use_empty=True); ob = load(os.path.join(SRCD, path + '.glb')); bake_world(ob); ob = [o for o in ob if keep(o, *bb(o))]
    s = collect(ob, cfg, at, (1., 1., 1.)); k, d = xf; k = np.array(k, np.float32); out = {}
    for n, v in s.items(): N = v[1] / k; out[n] = (v[0] * k + np.array(d, np.float32), (N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)).astype(np.float32), v[2])
    return out

def rounded(cx, cy, cz, dx, dy, dz, r=.04):
    """a box with softened edges: 8 corners x 3 points"""
    V = []; F = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1): X, Y, Z = sx * dx / 2, sy * dy / 2, sz * dz / 2; V += [(cx + X - sx * r, cy + Y - sy * r, cz + Z), (cx + X - sx * r, cy + Y, cz + Z - sz * r), (cx + X, cy + Y - sy * r, cz + Z - sz * r)]
    ix = lambda sx, sy, sz, k: ((sx > 0) * 4 + (sy > 0) * 2 + (sz > 0)) * 3 + k
    for s in (-1, 1):
        F += [(ix(-1, -1, s, 0), ix(1, -1, s, 0), ix(1, 1, s, 0), ix(-1, 1, s, 0)), (ix(-1, s, -1, 1), ix(1, s, -1, 1), ix(1, s, 1, 1), ix(-1, s, 1, 1)), (ix(s, -1, -1, 2), ix(s, 1, -1, 2), ix(s, 1, 1, 2), ix(s, -1, 1, 2))]
        for t in (-1, 1): F += [(ix(-1, s, t, 0), ix(1, s, t, 0), ix(1, s, t, 1), ix(-1, s, t, 1)), (ix(s, -1, t, 0), ix(s, 1, t, 0), ix(s, 1, t, 2), ix(s, -1, t, 2)), (ix(s, t, -1, 1), ix(s, t, 1, 1), ix(s, t, 1, 2), ix(s, t, -1, 2))]
        for a in (-1, 1):
            for b in (-1, 1): F.append((ix(s, a, b, 0), ix(s, a, b, 1), ix(s, a, b, 2)))
    return np.array(V, np.float32), F, np.array([cx, cy, cz], np.float32)

def solid(V, F, at, col, centre=None):
    """triangles with flat outward normals in one colour"""
    V = np.array(V, np.float32); T = np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)]); P = V[T]; N = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ln = np.linalg.norm(N, axis=1); P, N = P[ln > 1e-9], N[ln > 1e-9] / ln[ln > 1e-9][:, None]
    c = V.mean(0) if centre is None else centre; f = (N * (P.mean(1) - c)).sum(1) < 0; P[f] = P[f][:, ::-1]; N[f] *= -1
    return P, np.repeat(N[:, None], 3, 1).astype(np.float32), np.tile(np.array(at.swatch(col), np.float32), (len(P), 3, 1))

def rbox(at, col, *a, **k): V, F, c = rounded(*a, **k); return solid(V, F, at, col, c)

def tube(at, col, x, y0, y1, z, r, n=20):
    A = [i / n * 2 * math.pi for i in range(n)]; V = [(x + math.cos(a) * r, y, z + math.sin(a) * r) for y in (y0, y1) for a in A]; F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n)), tuple(range(n, 2 * n))]
    return smooth(solid(V, F, at, col), 40)

def main():
    at = Atlas(512); S = {}
    def add(slot, *s): S[slot] = cat([S.get(slot), *s])
    # ---- tractor unit: the source looks to -y; 2.4 m long, 2.5 m wide ----
    KX, KY, KZ = .885, .72, .93; z0 = -2.29
    cab = soupof('eda924f2', dict(L=4, slots={'paint': '^head_paint$', 'glass': '^windglass$', 'head': '^light_emit$|^full_glass$', 'ind': '^signal_light$', 'lens': '^glass$', 'chrome': '^door_knob$|^Material.003$|^material_0$', 'rest': '^flat_black|^deep_black|^gloss_black|^full_glossy'},
        recol={'flat_black': (.022, .023, .025), 'deep_black': (.008, .008, .009), 'gloss_black': (.012, .012, .014), 'full_glossy': (.02, .021, .023), 'glass': (.03, .032, .035), 'door_knob': (.35, .36, .38), 'Material.003': (.3, .31, .33), 'material_0': (.4, .41, .43), 'light_emit': (.95, .97, 1.), 'full_glass': (.9, .93, 1.), 'signal_light': (1., .42, .02)}),
        at, lambda o, lo, hi: hi[1] < -4.4 and not re.search('tyre|wheels', o.data.materials[0].name), ((-KX, -KY, KZ), (0, HL - 7.99 * KY, -z0 * KZ - .06)))
    print('cab', {k: (tris(v), v[0].reshape(-1, 3).min(0).round(2).tolist(), v[0].reshape(-1, 3).max(0).round(2).tolist()) for k, v in cab.items()})
    # the lamp glass becomes the lamp: a lens picture on it, lit at night
    P, N = cab.pop('lens')[:2]; m = P.mean(1); on = (m[:, 2] > .5) & (m[:, 2] < .92) & (np.abs(m[:, 0]) > .5); print('lens faces', on.sum(), m[on].min(0), m[on].max(0)); P, N = P[on] + N[on] * .002, N[on]; X = np.abs(P[..., 0]); Z = P[..., 2]
    u = (X - X.min()) / (X.max() - X.min()); v = (Z - Z.min()) / (Z.max() - Z.min()); cab['head'] = cat([cab['head'], (P, N, at.uv(at.add('lens', lens(True), 192), np.stack([u, v], -1)).astype(np.float32))])
    for k in list(cab):                                                          # mirrored? no: two axes flipped, so the winding stays
        add(k, cab[k])
    yb = float(cab['paint'][0][..., 1].min()); top = float(cab['paint'][0][..., 2].max()); cw = float(np.abs(cab['paint'][0][..., 0]).max())
    fa = HL - (7.99 - 5.735) * KY; da = fa - 3.65
    BLK, DRK, STL, ALU = (.014, .014, .016), (.028, .029, .032), (.10, .105, .11), (.42, .43, .45)
    # roof deflector and side fairings close the step up to the trailer
    n = 9; V = []; F = []; pr = [(0., 1.), (.45, 1.), (.72, .96), (.9, .8), (1., .0)]
    for i in range(n):
        t = i / (n - 1); y = yb + 1.55 - 1.6 * t; h = top - .06 + (3.95 - top + .06) * math.sin(t * math.pi / 2) ** 1.25; hw = cw * (.80 + .17 * t)
        V += [(sx * hw * a, y, top - .16 + (h - top + .16) * b) for sx, q in ((-1, pr[::-1]), (1, pr[1:])) for a, b in q]
    m = len(pr) * 2 - 1
    for i in range(n - 1): F += [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for j in range(m - 1)]
    add('paint', smooth(solid(V, F, at, (1, 1, 1), np.array([0, yb + .5, 1.])), 50))
    for sd in (-1, 1): add('paint', rbox(at, (1, 1, 1), sd * (cw - .03), yb - .17, 2.33, .05, .42, 2.95, r=.02)); add('paint', rbox(at, (1, 1, 1), sd * (W / 2 - .05), (fa + da) / 2 - .08, .68, .06, 1.62, .66, r=.025)); add('rest', rbox(at, DRK, sd * (W / 2 - .06), (fa + da) / 2 - .08, .3, .05, 1.6, .1, r=.02))
    # chassis: rails, cross members, tank and battery box, fifth wheel, wings over the driven axle
    for sd in (-1, 1):
        add('rest', rbox(at, DRK, sd * .42, (yb + da - 1.1) / 2 + .4, .86, .09, yb - da + 1.9, .26, r=.015)); add('chrome', tube(at, ALU, sd * .86, da + .75, fa - .78, .7, .3))
        A = [math.radians(18 + 144 * i / 10) for i in range(11)]; V = [(sd * x, da + math.cos(a) * r, .53 + math.sin(a) * r) for a in A for x, r in ((.66, .6), (1.26, .6), (1.26, .57), (.66, .57))]; add('rest', solid(V, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(10) for j in range(4)], at, BLK))
        add('rest', rbox(at, BLK, sd * .96, da - .68, .5, .58, .02, .52, r=.005)); add('rest', rbox(at, BLK, sd * .96, fa - .66, .48, .5, .02, .5, r=.005))
    for y in (da + .5, da - .1, da - .9, fa - .9): add('rest', rbox(at, DRK, 0, y, .84, .84, .1, .16, r=.01))
    add('rest', rbox(at, STL, 0, da + .15, 1.08, .92, .95, .07, r=.02), rbox(at, DRK, 0, (fa + da) / 2 + .1, 1.0, 1.5, 1.9, .03, r=.01)); add('rest', tube(at, STL, .42, da + .9, da + 1.7, 1.15, .05, 10), tube(at, (.5, .04, .03), -.3, da + .8, yb, 1.3, .02, 8), tube(at, (.5, .4, .03), -.2, da + .8, yb, 1.32, .02, 8))
    add('rest', rbox(at, (.01, .01, .011), 0, HL - 1.3, .62, 1.5, 2.2, .3, r=.03))                                    # dark belly, so nobody looks through
    # ---- semi-trailer, 13.6 m ----
    KT = (W / .5025, 13.6 / 2.89, 4.7)
    tr = soupof('f507a422', dict(L=4, slots={'box': '^paint_trailer', 'tail': '^Red_glass', 'ind': '^turn_signal', 'chrome': '^Chrome_matt', 'rest': '^gray|^grill|^The_texture|^Red_plastic|^orange_glass|^headlight'},
        plain={'^paint_trailer': (1., 1., 1.), '^The_texture': (.05, .052, .056), '^grill': (.12, .125, .13), '^orange_glass': (.9, .35, .03), '^gray': (.30, .31, .33), '^Red_plastic': (.35, .02, .015), '^headlight': (.8, .8, .82), '^Red_glass': (.75, .02, .015), '^turn_signal': (1., .42, .02), '^Chrome': (.45, .46, .48),
              '^Thermo': (.62, .63, .64), '^YellowRefl': (.72, .5, .02), '^RedRefl|^red_refl': (.6, .02, .015), '^white_glass': (.5, .5, .52), '^rubber|^black|^plastic_black': (.015, .015, .017)}),
        at, lambda o, lo, hi: not re.search('Tyre|tyre', o.data.materials[0].name), (KT, (0, 1.885 * KT[1] - HL, 0)))
    print('trailer', {k: (tris(v), v[0].reshape(-1, 3).min(0).round(2).tolist(), v[0].reshape(-1, 3).max(0).round(2).tolist()) for k, v in tr.items()})
    b = tr['box'][0].reshape(-1, 3); by = [float(b[:, 1].min()), float(b[:, 1].max())]; bz = [float(np.percentile(b[:, 2], 1)), float(b[:, 2].max())]; bx = float(np.abs(b[:, 0]).max())
    for k in tr: add('chrome' if k == 'chrome' else k, tr[k])
    # our wheels go where the trailer's own axles are; its rims and tyres go
    ty = soupof('f507a422', dict(L=4, slots={'rest': '.'}, plain={'.': (0., 0., 0.)}), Atlas(64), lambda o, lo, hi: 'tyre_protector' in o.data.materials[0].name or 'Tyre' in o.data.materials[0].name, (KT, (0, 1.885 * KT[1] - HL, 0)))['rest']
    q = comps(ty); lo, hi = boxes(ty, q); big = (hi[:, 2] - lo[:, 2] > .8) & (hi[:, 1] - lo[:, 1] < 1.4); cy = np.sort(np.round((lo[big, 1] + hi[big, 1]) / 2, 2)); ta = [float(g.mean()) for g in np.split(cy, np.where(np.diff(cy) > .5)[0] + 1)]; print('axles', ta)
    # two spare wheels lie in their cradle: their rims stay, with a simple tyre round them
    pr = [(.3, -.11), (.36, -.15), (.47, -.15), (.51, -.1), (.51, .1), (.47, .15), (.36, .15), (.3, .11)]
    for x, y, z in ((-.58, -6.84, .65), (.57, -6.84, .65)):
        for i in range(18):
            a, b = i / 18 * 2 * math.pi, (i + 1) / 18 * 2 * math.pi; V = [(x + math.cos(t) * r, y + math.sin(t) * r, z + h) for t in (a, b) for r, h in pr]
            add('rest', solid(V, [(k, (k + 1) % 8, 8 + (k + 1) % 8, 8 + k) for k in range(8)], at, (.013, .013, .014), np.array([x + math.cos((a + b) / 2) * .4, y + math.sin((a + b) / 2) * .4, z])))
    for k in ('chrome', 'rest'):
        m = S[k][0].mean(1); d = np.min([np.hypot(m[:, 1] - y, m[:, 2] - .515) for y in ta], axis=0); S[k] = tuple(a[~((d < .47) & (np.abs(m[:, 0]) > .55) & (m[:, 1] < yb - .6))] for a in S[k])
    # ---- wheels ----
    WH = {}
    for nm, tag, tt in (('A', '001', 700), ('B', '013', 800)):
        w = soupof('eda924f2', dict(L=4, slots={'rest': '^tyres', 'chrome': '^wheels'}, recol={f'tyres.{tag}': (.013, .013, .014), f'wheels.{tag}': (.33, .335, .35)}), at, lambda o, lo, hi: re.search(r'(tyres|wheels)\.' + tag + '$', o.data.materials[0].name), ((1, 1, 1), (0, 0, 0)))
        a = np.concatenate([s[0].reshape(-1, 3) for s in w.values()]); c = (a.min(0) + a.max(0)) / 2; r = (a[:, 2].max() - a[:, 2].min()) / 2; k = .515 / r; w = {q: (np.stack([(s[0][..., 0] - a[:, 0].max()) * (k * 1.08), (s[0][..., 1] - c[1]) * k, (s[0][..., 2] - c[2]) * k], -1), s[1], s[2]) for q, s in w.items()}
        WH[nm] = {q: decimate(s, int(tt * (.45 if q == 'rest' else .55))) for q, s in w.items()}; print('wheel', nm, {q: (tris(s), s[0].reshape(-1, 3).min(0).round(2).tolist(), s[0].reshape(-1, 3).max(0).round(2).tolist()) for q, s in WH[nm].items()})
    AX = [[round(fa, 3), 'A', 1.255], [round(da, 3), 'B', 1.265], *[[round(y, 3), 'A', 1.265] for y in ta]]
    # ---- lamps, plates, levels ----
    ind = S.pop('ind'); m = ind[0].mean(1)[:, 0] < 0; il, ir = tuple(a[m] for a in ind), tuple(a[~m] for a in ind); lh, lt = S.pop('head'), S.pop('tail')
    q = lambda y, z, s: (np.array([[(-.26 * s, y, z - .055), (.26 * s, y, z - .055), (.26 * s, y, z + .055)], [(-.26 * s, y, z - .055), (.26 * s, y, z + .055), (-.26 * s, y, z + .055)]], np.float32), np.tile(np.array([0, s * 1., 0], np.float32), (2, 3, 1)), np.array([[(0, 0), (1, 0), (1, 1)], [(0, 0), (1, 1), (0, 1)]], np.float32))
    def nose(z, s): P = np.concatenate([v[0].reshape(-1, 3) for v in S.values()]); P = P[(np.abs(P[:, 2] - z) < .14) & (np.abs(P[:, 0]) < 1.4)]; return (float((P[:, 1] * s).max()) + .012) * s
    zp = (.52, .25); plate = cat([q(nose(zp[0], 1), zp[0], -1), q(nose(zp[1], -1), zp[1], 1)]); plate = (plate[0], np.concatenate([np.tile(np.array([0, 1, 0], np.float32), (2, 3, 1)), np.tile(np.array([0, -1, 0], np.float32), (2, 3, 1))]), plate[2])
    share = {'paint': .30, 'box': .12, 'rest': .38, 'chrome': .13, 'glass': .07}
    print('source', {k: tris(v) for k, v in S.items()}, tris(lh), tris(lt))
    def level(t): return {k: decimate(v, int(t * share[k])) if tris(v) > t * share[k] else v for k, v in S.items()}
    hi = level(13000); hi.update(lh=decimate(lh, 160) if tris(lh) > 160 else lh, lt=decimate(lt, 240), il=il if tris(il) < 120 else decimate(il, 90), ir=ir if tris(ir) < 120 else decimate(ir, 90), plate=plate)
    for nm in WH:
        for k, v in WH[nm].items(): hi[f'w{nm}_{k}'] = v
    def disc(r, w, n):
        T = []; C = []; TY, RM, GP = [at.swatch(q) for q in ((.012, .012, .014), (.3, .315, .34), (.09, .092, .1))]; p = lambda x, rr, a: (x, math.cos(a) * rr, math.sin(a) * rr)
        for i in range(n):
            a, b = i / n * 2 * math.pi, (i + 1) / n * 2 * math.pi
            for t, col in (((p(0, r, a), p(-w, r, a), p(-w, r, b)), TY), ((p(0, r, a), p(-w, r, b), p(0, r, b)), TY), ((p(0, r, a), p(0, r, b), p(-.01, r * .6, b)), TY), ((p(0, r, a), p(-.01, r * .6, b), p(-.01, r * .6, a)), TY), ((p(-.01, r * .6, a), p(-.01, r * .6, b), (-.05, 0, 0)), RM if i % 2 else GP)): T.append(t); C.append([col] * 3)
        P = np.array(T, np.float32); N = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); f = np.where(np.arange(len(P)) % 5 < 2, (N * (P.mean(1) * [0, 1, 1])).sum(1), N[:, 0]) < 0; P[f] = P[f][:, ::-1]; N[f] *= -1
        return P, np.repeat(N[:, None], 3, 1).astype(np.float32), np.array(C, np.float32)
    def wheels(n):
        o = []
        for y, k, x in AX: d = disc(.515, .32 if k == 'A' else .62, n); o += [shift(d, (x, y, .515)), shift(turn(d), (-x, y, .515))]
        return cat(o)
    dark = lambda s: (s[0], s[1], np.tile(np.array(at.swatch((.012, .015, .018)), np.float32), (len(s[0]), 3, 1)))
    f = level(3600); out = {'hi': hi, 'mid': {'paint': f['paint'], 'box': f['box'], 'rest': cat([f['rest'], f['chrome'], dark(f['glass']), wheels(12)]), 'lh': decimate(lh, 60), 'lt': decimate(lt, 60)}}
    # far away: the trailer is a plain box, the cab a coarse shell
    v, F, c = rounded(0, sum(by) / 2, sum(bz) / 2, bx * 2, by[1] - by[0], bz[1] - bz[0], .02); BX = solid(v, F, at, (1, 1, 1), c); FL = {k: S[k] for k in ('paint', 'glass', 'rest')}
    big = rbox(at, DRK, 0, -1.6, .95, 2.0, 12.6, .3, r=.02)
    for nm, t, n in (('lo', 900, 8), ('lo2', 260, 6)):
        pa = decimate(S['paint'], int(t * .5), 60); gl = decimate(S['glass'], max(16, int(t * .1)), 60); re_ = decimate(tuple(a[S['rest'][0].mean(1)[:, 1] > yb - .3] for a in S['rest']), int(t * .25), 60)
        out[nm] = {'paint': pa, 'box': BX, 'rest': cat([avgcol(re_, at), flat(gl, (.012, .015, .018)), avgcol(big, at), avgcol(wheels(n), at)])}
        if nm == 'lo': out[nm]['lamps'] = cat([flat(decimate(lh, 40), (1., .95, .85)), flat(decimate(lt, 40), (.9, .03, .02))])
    M = dict(L=L, W=W, H=4.0, F=[1.255, round(fa, 3), .515], R=[1.265, round(da, 3), .515], axles=AX, rim=False, c=.3, box=[round(bx, 3), round(by[0], 3), round(by[1], 3), round(bz[0], 3), round(bz[1], 3)], cab=round(yb, 3))
    a, b = write(os.path.join(OUTD, 'truck.car'), M, out, at); print('## truck', {k: v for k, v in M.items() if k not in ('parts', 'img')}, {k: sum(tris(x) for x in v.values() if x is not None) for k, v in out.items()}, {k: tris(v) for k, v in hi.items()}, 'KB', a // 1024, b // 1024)
main()
