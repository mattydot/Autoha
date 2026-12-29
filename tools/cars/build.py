# Turns the licensed source models into the game's compact car files (assets/cars/<id>.car).
#   python build.py <folder with source .glb> <output folder> [ids...]
# See cars.json for what each car is made from and CREDITS in the game for the authors.
import sys, os, json, struct, zlib, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carlib import *
from mathutils.bvhtree import BVHTree
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
CFG = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars.json')))
DROP = r'shadow|ground|cylinder001|numberplate|license|^plate|badge|logo|decal'
SLOT = [('glass', r'glass(?!_rim)|window|^gl_'), ('lamp', r'light|lamp|optic|krmlgt'), ('cab', r'interior|seat|dashboard|floormat|mechanical'), ('chrome', r'chrome|mirror|metall?$|metal_?\d')]

# ---------- materials ----------
def matinfo(m):
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.node_tree else None
    if not b: return dict(col=(.5, .5, .5), img=None, metal=0, rough=.6)
    s = b.inputs['Base Color']; im = None
    if s.is_linked:
        q = [s.links[0].from_node]
        while q:
            n = q.pop()
            if n.type == 'TEX_IMAGE' and n.image: im = n.image; break
            q += [l.from_node for i in n.inputs for l in i.links]
    return dict(col=tuple(s.default_value[:3]), img=im, metal=b.inputs['Metallic'].default_value, rough=b.inputs['Roughness'].default_value)
def srgb(c): c = np.clip(np.asarray(c, float), 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def pixels(im, size=1024):
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = (np.clip(a.reshape(h, w, 4)[::-1], 0, 1) * 255).astype(np.uint8)
    p = Image.fromarray(a[:, :, :3]); return np.asarray(p.resize((size, size), Image.LANCZOS)) if (w, h) != (size, size) else np.asarray(p)

# ---------- meshes <-> triangle soup ----------
def soup(o):
    """triangles of an object: P (n,3,3), N (n,3,3), UV (n,3,2), material index per triangle"""
    me = o.data; me.calc_loop_triangles(); nt = len(me.loop_triangles); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    tv = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', tv); tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); mi = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', mi)
    n = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', n); n = n.reshape(-1, 3)
    if me.uv_layers: u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].uv.foreach_get('vector', u); u = u.reshape(-1, 2)
    else: u = np.zeros((len(me.loops), 2), np.float32)
    return v[tv].reshape(-1, 3, 3), n[tl].reshape(-1, 3, 3), u[tl].reshape(-1, 3, 2), mi
def cat(L):
    L = [l for l in L if l is not None and len(l[0])]
    return tuple(np.concatenate([l[i] for l in L]) for i in range(3)) if L else None
def tris(s): return 0 if s is None else len(s[0])
def decimate(s, target, ang=38):
    if s is None or len(s[0]) <= target: return s
    out = decimate_once(s, target, ang)
    if target < 2500 and len(out[0]) > target * 1.25:                            # many small parts cannot be merged: leave the smallest out
        for d in (.06, .12, .2, .35):
            q = big_only(s, d)
            if len(q[0]) < len(s[0]): z = decimate_once(q, target, ang); out = z if len(z[0]) < len(out[0]) else out
            if len(out[0]) <= target * 1.25: break
        for grid in (.03, .05, .08):                                             # still too many loose sheets: snap to a grid so they weld
            if len(out[0]) <= target * 1.4: break
            q = snapped(s, grid); z = decimate_once(q, target, 60); out = z if 20 < len(z[0]) < len(out[0]) else out
    return out[:3]
def snapped(s, g):
    P = np.round(s[0] / g) * g; n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); k = np.linalg.norm(n, axis=1) > 1e-8; key = np.sort(np.round(P / g).astype(np.int64) @ np.array([1, 4001, 4001 * 4001]), axis=1); _, first = np.unique(key, axis=0, return_index=True); u = np.zeros(len(P), bool); u[first] = True; k &= u; return P[k].astype(np.float32), s[1][k], s[2][k]
def by_part(s, target, ang=60):
    """every window gets its share by size, so no pane falls apart"""
    if s is None or len(s[0]) <= target: return s
    g = comps(s); lo, hi = boxes(s, g); d = np.linalg.norm(hi - lo, axis=1); big = np.where(d > .22)[0]
    if not len(big) or len(big) > 40: return decimate(s, target, ang)
    w = d[big] ** 1.5; w /= w.sum(); return cat([decimate_once(tuple(a[g == i] for a in s), max(10, int(target * q)), ang)[:3] for i, q in zip(big, w)])
def decimate_once(s, target, ang):
    if len(s[0]) <= target: return s
    P, N, U = s; q = np.round(P.reshape(-1, 3) / 2e-4).astype(np.int64); uq, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1, 3)
    good = (inv[:, 0] != inv[:, 1]) & (inv[:, 1] != inv[:, 2]) & (inv[:, 0] != inv[:, 2]); f = inv[good]
    me = bpy.data.meshes.new('d'); me.from_pydata(P.reshape(-1, 3)[first].tolist(), [], f.tolist()); uv = me.uv_layers.new(name='UVMap'); ok = len(me.polygons) == len(f)
    if ok: uv.uv.foreach_set('vector', U[good].reshape(-1).astype(np.float32))
    me.validate(); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = max(0.002, target / max(1, len(f))); m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); r = bpy.data.meshes.new_from_object(e); bpy.data.objects.remove(o)
    r.shade_smooth(); r.set_sharp_from_angle(angle=math.radians(ang)); t = bpy.data.objects.new('t', r); out = soup(t); bpy.data.objects.remove(t)
    return out[:3]
def comps(s):
    """connected part number of every triangle"""
    q = np.round(s[0].reshape(-1, 3) / 3e-4).astype(np.int64); _, inv = np.unique(q, axis=0, return_inverse=True); f = inv.reshape(-1, 3); lab = np.arange(f.max() + 1)
    while True:
        m = lab[f].min(1); nl = lab.copy()
        for k in range(3): np.minimum.at(nl, f[:, k], m)
        nl = nl[nl]
        if (nl == lab).all(): break
        lab = nl
    return np.unique(lab[f[:, 0]], return_inverse=True)[1].ravel()
def boxes(s, g):
    n = g.max() + 1; lo = np.full((n, 3), 1e9); hi = -lo; np.minimum.at(lo, g, s[0].min(1)); np.maximum.at(hi, g, s[0].max(1)); return lo, hi
def outer(s, d):
    """of a panel modelled with thickness keep only the outer sheet"""
    if s is None or len(s[0]) < 60: return s
    P = s[0]; t = BVHTree.FromPolygons(P.reshape(-1, 3).tolist(), np.arange(len(P) * 3).reshape(-1, 3).tolist()); C = P.mean(1); k = np.ones(len(P), bool)
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9); o = C - np.array([0, 0, .55]); o[:, 1] *= .3; fn *= np.where((fn * o).sum(1) < 0, -1, 1)[:, None]
    for i in range(len(P)):
        h = t.ray_cast(Vector(C[i] + fn[i] * 1e-4), Vector(fn[i]), d); k[i] = h[0] is None
    return tuple(a[k] for a in s) if k.sum() > len(k) * .25 else s
def faceout(s):
    """every single pane triangle looks away from the cabin"""
    if s is None: return s
    P, N, U = (np.array(a) for a in s); fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); o = P.mean(1) - np.array([0, 0, .75]); o[:, 1] *= .3; k = (fn * o).sum(1) < 0
    for a in (P, N, U): a[k] = a[k][:, ::-1]
    f2 = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); m = (N * f2[:, None]).sum(2) < 0; N[m] *= -1; return P, N, U
def big_only(s, d):
    g = comps(s); lo, hi = boxes(s, g); k = (np.linalg.norm(hi - lo, axis=1) > d)[g]; return tuple(a[k] for a in s) if k.sum() > 8 else s
def outward(s):
    """turn windows whose faces look into the car"""
    P, N, U = (a.copy() for a in s); g = comps(s); fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); c = P.mean(1) - np.array([0, 0, P[..., 2].min() - .6]); c[:, 1] *= .35; d = (fn * c).sum(1); t = np.zeros(g.max() + 1); np.add.at(t, g, d); k = t[g] < 0
    for a in (P, N, U): a[k] = a[k][:, ::-1]
    N[k] *= -1; return P, N, U
def quad_soup(V, F, uv):
    """faces (lists of vertex indices) -> soup with flat normals and one texture point"""
    P = []
    for f in F:
        for k in range(1, len(f) - 1): P.append([V[f[0]], V[f[k]], V[f[k + 1]]])
    P = np.array(P, np.float32); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    return P, np.repeat(n[:, None], 3, 1).astype(np.float32), np.tile(np.array(uv, np.float32), (len(P), 3, 1))
def smooth(s, ang=45):
    """smooth normals across welded vertices"""
    P, N, U = s; q = np.round(P.reshape(-1, 3) / 1e-4).astype(np.int64); _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); fn = np.repeat(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])[:, None], 3, 1).reshape(-1, 3)
    acc = np.zeros((inv.max() + 1, 3)); np.add.at(acc, inv, fn); a = acc[inv]; a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); f = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9)
    k = (a * f).sum(1) > math.cos(math.radians(ang)); return P, np.where(k[:, None], a, f).reshape(-1, 3, 3).astype(np.float32), U

# ---------- texture atlas ----------
def lens(front):
    """what is behind a clear lamp cover: projectors and a light strip, or red light bars"""
    n = 256; y, x = np.mgrid[0:n, 0:n] / n; im = np.zeros((n, n, 3))
    if front:
        im[:] = (26, 28, 32); im += (40 * (1 - y))[..., None]
        for cx, cy, r in ((.34, .5, .2), (.7, .46, .16)):
            d = np.hypot((x - cx) * 1.6, y - cy) / r; im[d < 1.25] = (150, 154, 160); im[d < 1.05] = (40, 42, 46); k = d < .85; im[k] = (np.array([215, 225, 238]) * (1 - .45 * d[k, None] ** 2)); im[np.hypot((x - cx + .03) * 1.6, y - cy + .05) / r < .2] = 255
        im[(y > .82) & (y < .92)] = (240, 244, 250); im[(x > .9)] = (235, 130, 30)
    else:
        im[:] = (96, 8, 10); b = (y * 9 % 1) < .62; im[b] = (170, 14, 16); im[(np.abs(y - .5) < .13) & (x > .1) & (x < .92)] = (255, 60, 48); im[(y > .72) & (x < .4)] = (225, 222, 220); im[(y > .72) & (x > .6)] = (235, 120, 20); im[(x * 14 % 1) < .08] *= .75
    return np.clip(im, 0, 255).astype(np.uint8)
class Atlas:
    def __init__(s, size): s.n = size; s.img = np.zeros((size, size, 3), np.uint8); s.x = s.y = s.h = 0; s.map = {}; s.sw = {}; s.sx = 0; s.sy = size - 16; s.img[size - 16:] = 20
    def add(s, key, px, w):
        if key in s.map: return s.map[key]
        while True:
            if s.x + w > s.n: s.x = 0; s.y += s.h; s.h = 0
            if s.y + w <= s.n - 16: break
            w //= 2
            if w < 64: raise SystemExit('atlas full')
        s.img[s.y:s.y + w, s.x:s.x + w] = np.asarray(Image.fromarray(px).resize((w, w), Image.LANCZOS)); r = (s.x, s.y, w); s.x += w; s.h = max(s.h, w); s.map[key] = r; return r
    def swatch(s, col):
        c = tuple(int(v) for v in np.round(srgb(col) * 255)); 
        if c not in s.sw:
            if s.sx + 16 > s.n: s.sx = 0; s.sy -= 16
            s.img[s.sy:s.sy + 16, s.sx:s.sx + 16] = c; s.sw[c] = ((s.sx + 8) / s.n, (s.sy + 8) / s.n); s.sx += 16
        return s.sw[c]
    def uv(s, r, U):
        """texture coordinates (Blender, v up, may repeat) -> atlas (v down)"""
        b = np.floor(U.min(1, keepdims=True) + 1e-4); u = np.clip(U - b, 0, 1); m = 0.75 / r[2]; u = u * (1 - 2 * m) + m
        return np.stack([(r[0] + u[..., 0] * r[2]) / s.n, (r[1] + (1 - u[..., 1]) * r[2]) / s.n], -1).astype(np.float32)

def facecol(px, U):
    """texture colours at 4 points inside each triangle"""
    n = px.shape[0]; w = np.array([[1/3, 1/3, 1/3], [.7, .15, .15], [.15, .7, .15], [.15, .15, .7]]); q = np.einsum('kc,tcd->tkd', w, U); q = q - np.floor(q)
    return px[np.clip(((1 - q[..., 1]) * n).astype(int), 0, n - 1), np.clip((q[..., 0] * n).astype(int), 0, n - 1)].astype(float)

# ---------- one source model: wheels off, squared up, sorted into slots ----------
def prepare(c, only_wheel=False):
    ob = load(os.path.join(SRC, c['src'] + '.glb')); bake_world(ob)
    if 'pick' in c:                                                             # one car out of a pack
        body = [o for o in ob if o.name.startswith(c['pick'])]; a = np.concatenate([pts(o) for o in body]); m = (a.min(0) + a.max(0)) / 2
        W = sorted([o for o in ob if re.search('wheel|wheek', o.name, re.I) and len(o.data.polygons) > 40], key=lambda o: np.hypot(*((bb(o)[0] + bb(o)[1]) / 2 - m)[:2]))[:4]
        for o in ob:
            if o not in body + W: bpy.data.objects.remove(o)
        ob = body + W
    drop = c.get('drop', DROP)
    for o in list(ob):
        if re.search(r'shadow', o.name, re.I): ob.remove(o); bpy.data.objects.remove(o); continue
        kill = [i for i, m in enumerate(o.data.materials) if m and re.search(drop, m.name, re.I)]
        if kill:
            mi = np.empty(len(o.data.polygons), np.int32); o.data.polygons.foreach_get('material_index', mi); k = np.isin(mi, kill)
            if k.all(): ob.remove(o); bpy.data.objects.remove(o)
            elif k.any(): split_faces(o, lambda me: k)
    ob = [o for o in ob if len(o.data.polygons)]
    for o in list(bpy.context.scene.objects):
        if o not in ob: bpy.data.objects.remove(o)
    if c.get('wheel_re'):                                                       # wheels known by name
        g = {}
        for o in ob:
            k = re.search(c['wheel_re'], o.name)
            if k: g.setdefault(k.group(1), []).append(o)
        C = []
        for L in g.values(): p = np.concatenate([pts(o) for o in L]); C.append(dict(lo=p.min(0), hi=p.max(0), c=(p.min(0) + p.max(0)) / 2))
        a = np.concatenate([pts(o) for o in ob]); lo, hi = a.min(0), a.max(0)
    else:
        C, (lo, hi) = find_wheels(ob, 'wheel|wheek' if 'pick' in c else None)
        cc = np.mean([q['c'] for q in C], 0) if len(C) == 4 else (lo + hi) / 2; C.sort(key=lambda q: -min(abs((q['c'] - cc)[:2])) - 1e-3 * np.hypot(*(q['c'] - cc)[:2])); C = C[:4]
    assert len(C) == 4, (c['src'], 'wheels', len(C))
    cs = np.array([q['c'] for q in C]); mid = cs.mean(0); D = np.hypot(*(cs - cs[0])[:, :2].T); o1 = np.argsort(D)[1]                      # nearest other wheel = same axle
    ax = cs[o1] - cs[0]; fwd = np.array([-ax[1], ax[0]]) / np.hypot(ax[0], ax[1]); ang = math.atan2(fwd[1], fwd[0]) - math.pi / 2
    red = [0., 0.]                                                              # which end is the rear: the one with the red lamps
    for o in ob:
        if not o.data.uv_layers and not any(m and matinfo(m)['img'] is None for m in o.data.materials): continue
        P, N, U, mi = soup(o)
        for i in np.unique(mi):
            m = o.data.materials[i] if len(o.data.materials) else None
            if slotname(m, c) not in ('lamp', 'tail'): continue
            I = matinfo(m); k = mi == i; q = P[k]; f = facecol(pixels(I['img'], 256), U[k]).mean(1) / 255 if I['img'] else np.tile(srgb(I['col']), (len(q), 1)); a = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1); r = np.clip(f[:, 0] - 2.2 * f[:, 1], 0, 1) * a; d = (q.mean(1)[:, :2] - mid[:2]) @ fwd
            red[0] += r[d > 0].sum(); red[1] += r[d < 0].sum()
    if (red[0] > red[1] * 1.3 and red[0] > 0) != bool(c.get('flip')): ang += math.pi
    print('   red front/rear %.4g %.4g' % tuple(red))
    gz = min(q['lo'][2] for q in C); R0 = Matrix.Rotation(-ang, 4, 'Z') @ Matrix.Translation((-mid[0], -mid[1], -gz))
    for o in ob: o.data.transform(R0)
    Rn = np.array(R0)
    for q in C: q['c'] = Rn[:3, :3] @ q['c'] + Rn[:3, 3]; q['r'] = (q['hi'][2] - q['lo'][2]) / 2; q['c'][2] = q['r']; q['w'] = None
    al = np.concatenate([pts(o) for o in ob]); L0 = al[:, 1].max() - al[:, 1].min(); k = (c['L'] if not only_wheel else 4.5) / L0; sx = k * c.get('sx', 1); sz = k * c.get('sz', 1)
    # wheel faces: islands that lie inside a wheel's cylinder
    parts = []; body = []; xmax = np.abs(al[:, 0]).max()
    for o in ob:
        rest = o
        for i, q in enumerate(C):
            sg = np.sign(q['c'][0]); st = bool(c.get('steered')) and q['c'][1] > 0; r = q['r'] * (1.2 if st else 1.04); deep = 2.0 if st else 1.4
            def inside(a, b, q=q, r=r, sg=sg, deep=deep):
                m = (a + b) / 2; d = (b - a) / 2
                return abs(m[1] - q['c'][1]) + d[1] < r and abs(m[2] - q['c'][2]) + d[2] < r and sg * m[0] > abs(q['c'][0]) - q['r'] * 1.0 and m[0] * sg > 0 and np.hypot(m[1] - q['c'][1], m[2] - q['c'][2]) < 0.62 * q['r'] and max(sg * a[0], sg * b[0]) - min(sg * a[0], sg * b[0]) < deep * q['r']
            w = split_islands(rest, inside)
            if w is not None: parts.append((i, w))
            if w is rest: rest = None; break
        if rest is not None and len(rest.data.polygons): body.append(rest)
    return ob, C, parts, body, (sx, k, sz)

def slotname(m, c, wheel=False):
    n = m.name if m else ''
    for k, r in (c.get('slots') or {}).items():
        if re.search(r, n): return k
    for k, r in SLOT:
        if re.search(r, n, re.I): return k
    return 'rest'

def collect(objs, c, atlas, S, wheel=False, off=(0, 0, 0)):
    """soup by slot, texture coordinates already in the atlas"""
    out = {}; px = {}
    for o in objs:
        P, N, U, mi = soup(o); P = (P - np.array(off, np.float32)) * np.array(S, np.float32); N = N / np.array(S, np.float32); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
        ar = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) > 1e-9
        for i in np.unique(mi):
            m = o.data.materials[i] if len(o.data.materials) else None; k = (mi == i) & ar
            if not k.any(): continue
            I = matinfo(m); sl = slotname(m, c, wheel); p, n, u = P[k], N[k], U[k]
            pl = next((v for q, v in (c.get('plain') or {}).items() if m and re.search(q, m.name)), None)            # no lettering: one colour instead of the texture
            if pl: I = dict(I, img=None, col=pl)
            if sl == 'drop' or (wheel and sl == 'cab' and c.get('L') == 4.5 and 'slots' in c): continue
            if I['img'] is None:
                if sl == 'paint': I['col'] = (1, 1, 1)
                col = c.get('recol', {}).get(m.name if m else '', I['col'])
                if sl == 'rest' and not wheel and I['metal'] > .8 and I['rough'] < .35 and sum(I['col']) > .6: sl = 'chrome'
                if wheel and sl in ('chrome', 'cab', 'lamp', 'glass'): sl = 'rim' if sl == 'chrome' else 'rest'
                uv = np.tile(np.array(atlas.swatch(col), np.float32), (len(p), 3, 1)); out.setdefault(sl, []).append((p, n, uv)); 
                continue
            key = I['img'].name
            if key not in px: px[key] = pixels(I['img'])
            tex = px[key]; fc = facecol(tex, u); nm = m.name if m else ''
            if re.search(c.get('allpaint', '^$'), nm): out.setdefault('paint', []).append((p, n, np.tile(np.array(atlas.swatch((1, 1, 1)), np.float32), (len(p), 3, 1)))); continue
            if re.search(c.get('lampglass', '^$'), nm):                           # windows and lamps share one texture: grey faces are windows
                g = fc.mean(1); grey = ((g.max(1) - g.min(1)) < 30) & (g.max(1) > 70); uv = atlas.uv(atlas.add(key, tex, 128), u)
                for q, s2 in ((grey, 'glass'), (~grey, 'lamp')):
                    if q.any(): out.setdefault(s2, []).append((p[q], n[q], uv[q]))
                continue
            if nm in (c.get('also') or {}):                                       # a second body colour becomes the first one
                tex = tex.copy(); a, b2 = np.array(c['also'][nm], float), np.array(c['paintcol'][nm], float); T = tex.astype(float); tl = np.linalg.norm(T, axis=2); q = ((T @ a) / np.maximum(tl * np.linalg.norm(a), 1e-6) > .985) & (tl > 60)
                tex[q] = np.clip(tl[q][:, None] / np.linalg.norm(a) * b2, 0, 255).astype(np.uint8); fc = facecol(tex, u)
            pc = (c.get('paintcol') or {}).get(m.name)
            if pc and sl in ('rest', 'paint'):                                   # a painted body in one texture: paint texels become shades of white
                b = np.array(pc, float); bl = np.linalg.norm(b); lum = np.linalg.norm(fc, axis=2)
                hue = (fc @ b) / np.maximum(lum * bl, 1e-6); lim = c.get('hue', .965); ok = (hue > lim) & (lum > bl * c.get('dark', .22)) & (lum < bl * c.get('bright', 1.9)); isp = ok.any(1)
                T = tex.astype(float); tl = np.linalg.norm(T, axis=2); th = (T @ b) / np.maximum(tl * bl, 1e-6); g = np.clip(tl / bl, 0, 1) ** c.get('gam', .75); pm = (th > lim) & (tl > bl * c.get('dark', .22)) & (tl < bl * c.get('bright', 1.9))
                T2 = np.where(pm[..., None], (g * 255)[..., None], T).astype(np.uint8); r = atlas.add(key, T2, c.get('texw', {}).get(m.name, c.get('btex', 512)))
                uv = atlas.uv(r, u)
                for q, s2 in ((isp, 'paint'), (~isp, 'rest')):
                    if q.any(): out.setdefault(s2, []).append((p[q], n[q], uv[q]))
                continue
            r = atlas.add(key, tex, c.get('texw', {}).get(m.name, 256)); uv = atlas.uv(r, u)
            out.setdefault(sl if not wheel else 'rest', []).append((p, n, uv))
    out = {k: cat(v) for k, v in out.items()}
    if c.get('dedupe') and out.get('paint') and out.get('rest'):                  # a clear coat modelled as a second skin: keep one of the two
        key = lambda s: [tuple(v) for v in np.round(s[0].mean(1) / .002).astype(int)]; have = set(key(out['paint'])); k = np.array([q not in have for q in key(out['rest'])]); print('   doubled faces', int((~k).sum())); out['rest'] = tuple(a[k] for a in out['rest'])
    return out

# ---------- own parts: grille, spoiler, plates ----------
def bvh(*S):
    P = np.concatenate([s[0] for s in S if s is not None]).reshape(-1, 3); return BVHTree.FromPolygons(P.tolist(), np.arange(len(P)).reshape(-1, 3).tolist())
def cast(t, o, d):
    h = t.ray_cast(Vector(o), Vector(d)); return h[0] if h[0] is not None else None
class Own:
    def __init__(s, slots, atlas, L):
        s.t = bvh(slots.get('paint'), slots.get('rest'), slots.get('chrome'), slots.get('lamp')); s.top = bvh(slots.get('paint'), slots.get('glass')); s.a = atlas; s.hl = L; s.out = {}; s.gr = []
    def put(s, slot, V, F, col=(0, 0, 0), sm=False):
        q = quad_soup(np.array(V, np.float32), F, s.a.swatch(col)); s.out.setdefault(slot, []).append(smooth(q) if sm else q)
    def nose(s, x, z, sgn=1):
        h = cast(s.t, (x, sgn * 6, z), (0, -sgn, 0)); return h.y if h else None
    def deck(s, x, y):
        h = cast(s.top, (x, y, 5), (0, 0, -1)); return h.z if h else None
    def box(s, slot, c, d, col=(0, 0, 0), rx=0):
        x, y, z = c; a, b, e = d; V = []
        for i in (-1, 1):
            for j in (-1, 1):
                for k in (-1, 1): dy, dz = j * b / 2, k * e / 2; V.append((x + i * a / 2, y + dy * math.cos(rx) - dz * math.sin(rx), z + dy * math.sin(rx) + dz * math.cos(rx)))
        s.put(slot, V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], col)
    def grille(s, g, sgn=1):
        """a new grille laid on the nose: outline [[half width, z] from bottom to top], pattern of bars or mesh, surround"""
        O = np.array(g['shape'], float); z0, z1 = O[0, 1], O[-1, 1]; wid = lambda z: float(np.interp(z, O[:, 1], O[:, 0])); x0 = g.get('gap', 0); off = g.get('off', .005)
        ys = {}
        def Y(x, z):
            k = (round(x / .02), round(z / .02))
            if k not in ys: v = s.nose(k[0] * .02, k[1] * .02, sgn); ys[k] = v
            return ys[k]
        def fit(x, z):                                                          # smooth local depth: the front-most of the neighbourhood
            v = [Y(x + a, z + b) for a in (-.02, 0, .02) for b in (-.02, 0, .02)]; v = [q for q in v if q is not None]
            return (max(v) if sgn > 0 else min(v)) if v else None
        sides = (-1, 1) if x0 > 0 else (0,)
        nz = max(4, int((z1 - z0) / .03)); nx = 18
        for sd in sides:
            rng = (lambda z: (-wid(z), wid(z))) if sd == 0 else (lambda z, sd=sd: tuple(sorted((sd * x0, sd * max(x0 + .02, wid(z))))))
            Z = np.linspace(z0, z1, nz + 1); G = np.full((nz + 1, nx + 1), np.nan); X = np.zeros_like(G)
            for i, z in enumerate(Z):
                a, b = rng(z)
                for j in range(nx + 1): X[i, j] = a + (b - a) * j / nx; v = fit(X[i, j], z); G[i, j] = np.nan if v is None else v
            if np.isnan(G).all(): print('   grille: nothing there'); continue
            fill = np.nanmedian(G); G = np.where(np.isnan(G), fill, G)
            for _ in range(3): G[1:-1, 1:-1] = np.maximum(G[1:-1, 1:-1], (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:]) / 4) if sgn > 0 else np.minimum(G[1:-1, 1:-1], (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:]) / 4)
            V = [(X[i, j], G[i, j] + sgn * off, Z[i]) for i in range(nz + 1) for j in range(nx + 1)]; F = [(i * (nx + 1) + j, i * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j) for i in range(nz) for j in range(nx)]
            if sgn > 0: F = [f[::-1] for f in F]
            s.put('rest', V, F, (.004, .004, .005), True)
            at = lambda x, z: float(np.interp(z, Z, [np.interp(x, X[i], G[i]) for i in range(nz + 1)]))
            bs = 'chrome' if g.get('chrome') else 'rest'; bc = (.55, .56, .58) if g.get('chrome') else g.get('col', (.012, .012, .014)); th = g.get('th', .012)
            def bar(pq, w, dep, slot, col):                                     # a strip through points, w wide, dep deep
                pq = [p for p in pq]; V = []; F = []; n = len(pq)
                for i, (x, z) in enumerate(pq):
                    a = pq[max(0, i - 1)]; b = pq[min(n - 1, i + 1)]; tx, tz = b[0] - a[0], b[1] - a[1]; l = math.hypot(tx, tz) or 1; nxv, nzv = -tz / l * w / 2, tx / l * w / 2; y = at(x, z) + sgn * off
                    V += [(x - nxv, y, z - nzv), (x - nxv, y + sgn * dep, z - nzv), (x + nxv, y + sgn * dep, z + nzv), (x + nxv, y, z + nzv)]
                for i in range(n - 1):
                    for k in range(3): q = (i * 4 + k, i * 4 + k + 1, (i + 1) * 4 + k + 1, (i + 1) * 4 + k); F.append(q if sgn < 0 else q[::-1])
                q = quad_soup(np.array(V, np.float32), F, s.a.swatch(col)); P, N, U = q; bad = (N[:, 0] * np.array([0, sgn, 0])).sum(1) < -.5; P[bad] = P[bad][:, ::-1]; N[bad] *= -1; s.out.setdefault(slot, []).append((P, N, U))
            pat = g.get('bars', 'h'); n = g.get('n', 6)
            if pat == 'h':
                for k in range(1, n): z = z0 + (z1 - z0) * k / n; a, b = rng(z); bar([(a + (b - a) * j / 12, z) for j in range(13)], th, .011, bs, bc)
            elif pat == 'v':
                a, b = min(rng(z)[0] for z in Z), max(rng(z)[1] for z in Z)
                for k in range(1, n):
                    x = a + (b - a) * k / n; zz = [z for z in np.linspace(z0, z1, 13) if rng(z)[0] <= x <= rng(z)[1]]
                    if len(zz) > 1: bar([(x, z) for z in zz], th, .012, bs, bc)
            else:                                                               # diamond mesh
                a, b = min(rng(z)[0] for z in Z), max(rng(z)[1] for z in Z); st = (z1 - z0) / n
                for d in (-1, 1):
                    x = a - (z1 - z0)
                    while x < b + (z1 - z0):
                        pp = [(x + d * (z - z0), z) for z in np.linspace(z0, z1, 9)]; pp = [p for p in pp if rng(p[1])[0] <= p[0] <= rng(p[1])[1]]
                        if len(pp) > 1: bar(pp, th * .7, .008, bs, bc)
                        x += st
            fr = 'chrome' if g.get('frame') == 'chrome' else 'paint' if g.get('frame') == 'paint' else 'rest'; ring = [(rng(z)[1], z) for z in Z] + [(rng(z1)[1] + (rng(z1)[0] - rng(z1)[1]) * k / 14, z1) for k in range(1, 14)] + [(rng(z)[0], z) for z in Z[::-1]] + [(rng(z0)[0] + (rng(z0)[1] - rng(z0)[0]) * k / 14, z0) for k in range(1, 14)] + [(rng(z0)[1], z0)]
            bar(ring, g.get('fw', .02), .014, fr, (.6, .6, .62) if fr == 'chrome' else (.006, .006, .007) if fr == 'rest' else (1, 1, 1))
        if g.get('badge'): z = g['badge']; y = fit(0, z); s.box('chrome', (0, y + sgn * .02, z), (.075, .016, .05), (.6, .6, .62))
    def spoiler(s, g, slots):
        g = dict(g)
        if 'y' not in g:
            ys = np.arange(-s.hl + .02, 0, .02); zz = np.array([s.deck(0, y) or 0 for y in ys])
            if g['kind'] == 'roof': i = int(np.argmax(zz > zz.max() - .07)); g['y'] = float(ys[i]) + .02
            else: st = np.abs(np.diff(zz)) < .008; i = int(np.argmax(st & (zz[:-1] > .55))); g['y'] = float(ys[i]) + g.get('in', .03)
            if g['kind'] == 'wing': g['y'] += .1; g['z'] = float(zz[i]) + g.get('up', .28)
        k = g['kind']; w = g['w'] / 2; sl = 'paint' if g.get('paint') else 'rest'; col = (1, 1, 1) if sl == 'paint' else (.008, .008, .009)
        if k in ('lip', 'duck', 'roof'):                                         # grows out of the deck (or the roof) edge
            n = 24; y = g['y']; d = g.get('d', .12); h = g.get('h', .035); V = []
            for i in range(n + 1):
                x = -w + 2 * w * i / n; e = 1 - .55 * abs(x / w) ** 6; bend = g.get('bend', .06) * (x / w) ** 2; ya = y + bend; za = s.deck(x, ya); zc = s.deck(0, y) or 1; za = za if za and abs(za - zc) < .09 + .1 * abs(x / w) else (V[-5][2] + .001 if V else zc - .05); zb = za
                V += [(x, ya + .01, za + .001), (x, ya - d * .75, zb + h * e * (1 if k != 'roof' else .35)), (x, ya - d, zb + h * e * (.92 if k != 'roof' else .15)), (x, ya - d * .92, zb + (h * e * .92 - .02 if k != 'roof' else -.03)), (x, ya, za - .03)]
            F = [];
            for i in range(n):
                for j in range(5): a = i * 5 + j; b = i * 5 + (j + 1) % 5; F.append((a, a + 5, b + 5, b))
            F += [(0, 1, 2, 3, 4), tuple(n * 5 + j for j in (4, 3, 2, 1, 0))]; s.put(sl, V, [f[::-1] for f in F], col, True)
        elif k == 'wing':                                                       # a proper wing on two posts
            y, z = g['y'], g['z']; ch = g.get('ch', .3); n = 20; V = []; prof = [(0, 0), (.3, -.028), (.75, -.022), (1, .012), (.7, .016), (.3, .012)]
            for i in range(n + 1):
                x = -w + 2 * w * i / n; lift = -.05 * abs(x / w) ** 3
                V += [(x, y + ch / 2 - ch * p, z + lift + q + p * .06) for p, q in prof]
            m = len(prof); F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)] + [tuple(range(m))[::-1], tuple(n * m + j for j in range(m))]
            s.put(sl, V, F, col, True)
            for sd in (-1, 1):
                s.box(sl, (sd * w, y - .02, z - .01), (.014, ch * 1.15, .15), col); px = sd * w * g.get('post', .55); zd = s.deck(px, y + .06) or z - .3
                s.box('rest', (px, y + .04, (z + zd) / 2 - .02), (.018, .12, max(.05, z - zd + .06)), (.008, .008, .009), g.get('lean', 0))
        elif k == 'splitter': pass
    def covers(s, z, sgn): return any((-1 if g.get('rear') else 1) == sgn and g['shape'][0][1] - .06 < z < g['shape'][-1][1] + .06 for g in s.gr)
    def spot(s, x, z, r=.08, y=None):
        """a round driving lamp in front of the nose"""
        y = y if y is not None else (s.nose(x, z) or s.hl) + .07; n = 18; A = [i / n * 2 * math.pi for i in range(n)]; ring = lambda rr, yy: [(x + math.cos(a) * rr, yy, z + math.sin(a) * rr) for a in A]
        V = ring(r, y) + ring(r * .75, y - .07); s.put('rest', V, [(i, (i + 1) % n, n + (i + 1) % n, n + i)[::-1] for i in range(n)] + [tuple(range(n, 2 * n))], (.01, .01, .011), True); s.put('head', ring(r * .92, y - .004), [tuple(range(n))[::-1]], (.85, .88, .9)); s.put('chrome', ring(r, y + .002) + ring(r * .9, y - .006), [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], (.7, .7, .7), True)
    def plate(s, z, sgn, w=.52, h=.11):
        ys = [s.nose(x, z + dz, sgn) for x in (-w / 2, -w / 4, 0, w / 4, w / 2) for dz in (-h / 2, 0, h / 2)]; ys = [y for y in ys if y is not None]
        if not ys: return None
        y = (max(ys) if sgn > 0 else min(ys)) + sgn * (.03 if s.covers(z, sgn) else .012); q = np.array([(-sgn * w / 2, y, z - h / 2), (sgn * w / 2, y, z - h / 2), (sgn * w / 2, y, z + h / 2), (-sgn * w / 2, y, z + h / 2)], np.float32); u = np.array([(1, 1), (0, 1), (0, 0), (1, 0)] if sgn > 0 else [(1, 1), (0, 1), (0, 0), (1, 0)], np.float32)
        q = q * np.array([-1, 1, 1]) if False else q
        T = [(0, 1, 2), (0, 2, 3)]; P = np.array([q[list(t)] for t in T]); U = np.array([u[list(t)] for t in T]); n = np.cross(P[0, 1] - P[0, 0], P[0, 2] - P[0, 0]); 
        if n[1] * sgn < 0: P = P[:, ::-1]; U = U[:, ::-1]
        s.box('rest', (0, y - sgn * .008, z), (w + .03, .012, h + .03), (.01, .01, .01))
        U = U.copy(); U[..., 1] = 1 - U[..., 1]; return P, np.tile(np.array([0, sgn, 0], np.float32), (len(P), 3, 1)), U.astype(np.float32)

# ---------- file ----------
def write(path, meta, levels, atlas, q=82):
    buf = bytearray(); parts = {}
    for lv, S in levels.items():
        parts[lv] = {}
        for name, s in S.items():
            if s is None or not len(s[0]): continue
            P, N, U = s[:3]; P = P.reshape(-1, 3); G = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); Nn = N.reshape(-1, 3); Nn = np.stack([Nn[:, 0], Nn[:, 2], -Nn[:, 1]], 1)      # to game axes: x right, y up, nose at -z
            sc = float(np.abs(G).max()) or 1.; a = np.round(G / sc * 32767).astype(np.int16); b = np.round(np.clip(Nn, -1, 1) * 127).astype(np.int8)
            if U.shape[-1] == 3: c = np.round(np.clip(U.reshape(-1, 3), 0, 1) * 255).astype(np.uint8); kind = 'c'; row = np.concatenate([a.view(np.uint8).reshape(-1, 6), b.view(np.uint8), c], 1)
            else: c = np.round(np.clip(U.reshape(-1, 2), 0, 1) * 65535).astype(np.uint16); kind = 'u'; row = np.concatenate([a.view(np.uint8).reshape(-1, 6), b.view(np.uint8), c.view(np.uint8).reshape(-1, 4)], 1)
            uq, inv = np.unique(row, axis=0, return_inverse=True); inv = inv.ravel(); first = np.full(len(uq), len(inv)); np.minimum.at(first, inv, np.arange(len(inv))); od = np.argsort(first); rk = np.empty(len(uq), np.int64); rk[od] = np.arange(len(uq)); uq = uq[od]; idx = rk[inv]
            nv = len(uq); pt = dict(n=nv, i=len(idx), s=sc, k=kind, o=len(buf)); cols = [uq[:, :6].tobytes(), uq[:, 6:9].tobytes(), uq[:, 9:].tobytes()]
            for cb in cols: buf += cb + b'\0' * (-len(cb) % 4)
            ib = idx.astype(np.uint16 if nv < 65536 else np.uint32).tobytes(); buf += ib + b'\0' * (-len(ib) % 4); parts[lv][name] = pt
    im = io.BytesIO(); Image.fromarray(atlas.img).save(im, 'WEBP', quality=q, method=6); w = im.getvalue(); meta['parts'] = parts; meta['img'] = [len(buf), len(w)]; buf += w
    h = json.dumps(meta, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = struct.pack('<I', len(h)) + h + bytes(buf); z = zlib.compress(raw, 9)
    open(path, 'wb').write(z); return len(raw), len(z)

RIMS = {}
def rim_of(src, atlas, target=4200):
    """a wheel from another model: unit radius, outer face at +x"""
    c = dict(CFG['_rims'][src]); ob, C, parts, body, S = prepare(c, True); i = max(range(4), key=lambda i: (C[i]['c'][0] > 0) * 10 - C[i]['c'][1]); q = C[i]
    sl = collect([o for k, o in parts if k == i], c, atlas, (1, 1, 1), True, q['c']); a = np.concatenate([s[0].reshape(-1, 3) for s in sl.values()]); r = q['r']; n = sum(tris(s) for s in sl.values()); out = {}
    for k, s in sl.items(): s = decimate(s, max(200, int(tris(s) * target / n)), 45); out[k] = (s[0] / r, s[1], s[2])
    print('   rim', src, {k: tris(v) for k, v in out.items()}, 'width %.2f' % ((a[:, 0].max() - a[:, 0].min()) / r)); return out
def turn(s): return None if s is None else (s[0] * np.array([-1, -1, 1], np.float32), s[1] * np.array([-1, -1, 1], np.float32), s[2])
def shift(s, d, k=1.): return None if s is None else (s[0] * np.float32(k) + np.array(d, np.float32), s[1], s[2])
def avgcol(s, atlas):
    """atlas colours -> one colour per triangle (for the far versions)"""
    n = atlas.n; px = np.asarray(Image.fromarray(atlas.img)); w = np.array([[1/3, 1/3, 1/3], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]]); q = np.einsum('kc,tcd->tkd', w, s[2]); c = px[np.clip((q[..., 1] * n).astype(int), 0, n - 1), np.clip((q[..., 0] * n).astype(int), 0, n - 1)].mean(1) / 255.
    lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); return s[0], s[1], np.repeat(lin[:, None], 3, 1)
def flat(s, col): return None if s is None else (s[0], s[1], np.tile(np.array(col, np.float32), (len(s[0]), 3, 1)))

def build(cid):
    c = CFG[cid]; at = Atlas(c.get('atlas', 512)); rim = None
    if c.get('rim'): rim = rim_of(c['rim'], at, 4200 if c.get('player') else 900)
    ob, C, parts, body, S = prepare(c); al = np.concatenate([pts(o) for o in body]) * np.array(S); hl = c['L'] / 2; oy = (al[:, 1].max() + al[:, 1].min()) / 2; S1 = np.array(S)
    sl = collect(body, c, at, S, off=(0, oy / S[1], 0))
    if 'paint' not in sl: raise SystemExit(cid + ': no paint; slots ' + str({k: tris(v) for k, v in sl.items()}))
    _p = sl['paint'][0].reshape(-1, 3); W = 2 * float(np.percentile(np.abs(_p[_p[:, 2] < .5 * _p[:, 2].max()][:, 0]), 99.5)); H = float(max(sl['paint'][0][..., 2].max(), sl['glass'][0][..., 2].max() if sl.get('glass') else 0))
    if c.get('W'):                                                               # the width of a real car of this kind; own parts follow
        fx = c['W'] / W; W = c['W']; S = (S[0] * fx, S[1], S[2]); S1 = np.array(S)
        for k, v in sl.items(): n = v[1] / np.array([fx, 1, 1], np.float32); sl[k] = (v[0] * np.array([fx, 1, 1], np.float32), n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9), *v[2:])
        c = dict(c, grille=[dict(g, shape=[[a * fx, *b] for a, *b in g['shape']]) for g in c.get('grille', [])], spoiler=[dict(g, w=g['w'] * fx) for g in c.get('spoiler', [])], spots=[[q[0] * fx, *q[1:]] for q in c.get('spots', [])])
        print('   width x%.3f' % fx)
    sl.pop('cab', None)
    if sl.get('glass'):
        g = sl['glass']; q = comps(g); lo, hi = boxes(g, q); cy = (lo[:, 1] + hi[:, 1]) / 2; low = (hi[:, 2] < g[0][..., 2].max() - c.get('lampdrop', .3)) & (np.abs(cy) > hl * .6) & (np.abs(lo[:, 0] + hi[:, 0]) / 2 > .2)
        for k, nm, col in ((low & (cy > 0), 'head', (.55, .58, .6)), (low & (cy < 0), 'tail', (.3, .012, .012))):
            m = k[q]
            if m.any() and not c.get('keeplampglass'):
                P = g[0][m] + g[1][m] * .002; X = np.abs(P[..., 0]); Z = P[..., 2]; u = (X - X.min()) / max(1e-3, X.max() - X.min()); v = (Z - Z.min()) / max(1e-3, Z.max() - Z.min()); sl[nm] = cat([sl.get(nm), (P, g[1][m], at.uv(at.add('lens' + nm, lens(nm == 'head'), 128), np.stack([u, v], -1)))])
        m = ~low[q]; sl['glass'] = tuple(a[m] for a in g)
    for k in ('rest', 'chrome', 'paint'):                                        # no maker's emblems
        if sl.get(k) and not c.get('emblem'):
            q = comps(sl[k]); lo, hi = boxes(sl[k], q); d = hi - lo; m = (np.abs(lo[:, 0] + hi[:, 0]) < .12) & (np.abs(lo[:, 1] + hi[:, 1]) / 2 > hl * .72) & (d[:, 0] < .3) & (d[:, 2] < .14) & (d[:, 1] < .16) & (lo[:, 2] > .42)
            if m[q].any(): sl[k] = tuple(a[~m[q]] for a in sl[k])
    if sl.get('glass'): sl['glass'] = outer(sl['glass'], .05)
    if c.get('smooth'): sl = {k: smooth(v, c['smooth']) for k, v in sl.items()}
    # ride height: lower the body over the wheels
    drop = c.get('low', 0)
    if drop: sl = {k: shift(v, (0, 0, -drop)) for k, v in sl.items()}; H -= drop
    # wheels
    for q in C: q['c'] = q['c'] * S1 - np.array([0, oy, 0]); q['r'] = q['r'] * S[2]
    F = [i for i in range(4) if C[i]['c'][1] > 0]; Rr = [i for i in range(4) if C[i]['c'][1] <= 0]; wh = {}; info = {}
    for nm, g in (('F', F), ('R', Rr)):
        i = max(g, key=lambda i: C[i]['c'][0]); q = C[i]; r = q['r'] * c.get('wr', 1); tx = abs(q['c'][0]) 
        if rim: w = {k: shift(s, (0, 0, 0), r) for k, s in rim.items()}; own = None
        else:
            w = collect([o for k, o in parts if k == i], c, at, S, True, C[i]['c'] / S1 + np.array([0, oy / S[1], 0])); w.pop('paint', None); w = {k: decimate(s, max(80, int(c.get('wt', 3600 if c.get('player') else 900) * tris(s) / max(1, sum(tris(t) for t in w.values()))))) for k, s in w.items()}
            a = np.concatenate([s[0].reshape(-1, 3) for s in w.values()]); mz = (a[:, 2].max() + a[:, 2].min()) / 2; my = (a[:, 1].max() + a[:, 1].min()) / 2; r = (a[:, 2].max() - a[:, 2].min()) / 2; w = {k: shift(s, (0, -my, -mz)) for k, s in w.items()}
        ex = max(s[0][..., 0].max() for s in w.values()); want = c.get('track', None); face = (want / 2 if want else tx + (max(s[0][..., 0].max() for s in collect([o for k, o in parts if k == i], c, Atlas(1024), S, True, C[i]['c'] / S1 + np.array([0, oy / S[1], 0])).values()) if rim else ex)) + c.get('poke', 0)
        w = {k: shift(s, (-ex, 0, 0)) for k, s in w.items()}                                   # origin: middle of the wheel's outer face
        wh[nm] = w; info[nm] = [round(face, 4), round(float(q['c'][1]), 4), round(float(r), 4)]
    if c.get('steered'): wh['F'] = wh['R']; info['F'] = [info['R'][0], info['F'][1], info['R'][2]]
    # wheels stay inside the bodywork, with a dark inner arch behind them
    liner = []
    for nm in 'FR':
        x0, y0, r0 = info[nm]; P = np.concatenate([sl[k][0].reshape(-1, 3) for k in ('paint', 'rest') if sl.get(k)]); P = P[(P[:, 0] > 0) & (P[:, 0] < W * .56) & (P[:, 2] > r0 * .9) & (P[:, 2] < r0 * 2.6)]; dy = np.abs(P[:, 1] - y0); m = dy < r0 * 1.25
        if m.any(): x0 = min(x0, float(np.percentile(P[m][:, 0], 99.7)) - .012); info[nm][0] = round(x0, 4)
        q = sl['paint'][0].reshape(-1, 3); q = q[(np.abs(q[:, 1] - y0) < r0 * .8) & (np.abs(np.abs(q[:, 0]) - x0 + .16) < .13)]; top = float(np.percentile(q[:, 2], 90)) if len(q) else 2.3 * r0
        for k in ('paint', 'rest', 'chrome'):                                     # nothing of the body shows between the spokes
            if sl.get(k): V = sl[k][0]; ins = ((np.hypot(V[..., 1] - y0, V[..., 2] - r0) < r0 * .97) & (np.abs(V[..., 0]) > x0 - max(.34, r0 * 1.05)) & (np.abs(V[..., 0]) < x0 + .03)).all(1); sl[k] = tuple(q2[~ins] for q2 in sl[k])
        R1 = min(max(min(r0 * 1.16, top - .03 - r0), r0 * 1.03), r0 * 1.16); n = 14; A = [math.radians(-25 + 230 * i / n) for i in range(n + 1)]; dp = max(.34, r0 * 1.05); col = np.array(at.swatch((.010, .010, .011)), np.float32)
        for sd in (-1, 1):
            xo, xi = sd * (x0 - .05), sd * max(.12, x0 - dp); T = []; cen = np.array([0, y0, r0]); p = lambda x, a: (x, y0 + math.cos(a) * R1, r0 + math.sin(a) * R1)
            for a, b in zip(A, A[1:]): T += [(p(xo, a), p(xi, a), p(xi, b)), (p(xo, a), p(xi, b), p(xo, b)), ((xi, y0, r0), p(xi, a), p(xi, b))]
            T = np.array(T, np.float32); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); want = np.array([sd * (x0 - .1), y0, r0], np.float32) - T.mean(1); f = (N * want).sum(1) < 0; T[f] = T[f][:, ::-1]; N[f] *= -1
            liner.append((T, np.repeat(N[:, None], 3, 1), np.tile(col, (len(T), 3, 1))))
    liner = cat(liner)
    # own parts
    own = Own(sl, at, hl)
    own.gr = c.get('grille', [])
    for q in c.get('spots', []): own.spot(*q)
    for g in c.get('grille', []): own.grille(g, -1 if g.get('rear') else 1)
    for b in c.get('boxes', []): own.box(b[0], b[1], b[2], b[3], b[4] if len(b) > 4 else 0)
    pl = [own.plate(c[k] if k in c else d, e) for k, d, e in (('pf', .42, 1), ('pr', .7, -1)) if c.get(k, 1)]
    # the car's own spoiler stays a part of its own near the camera, so that a wing from the garage can replace it
    sp = Own(sl, at, hl)
    for g in c.get('spoiler', []): sp.spoiler(g, sl)
    SP = {k: cat(v) for k, v in sp.out.items() if v}
    for k, v in own.out.items(): sl[k] = cat([sl.get(k)] + v)
    # lamps: front and rear; turn signals are the orange parts, or the outer corners
    lamp = sl.pop('lamp', None); ind = {'l': [], 'r': []}
    lh, lt = sl.pop('head', None), sl.pop('tail', None)
    if lamp is not None: f = lamp[0][..., 1].mean(1) > 0; lh = cat([lh, tuple(a[f] for a in lamp)]); lt = cat([lt, tuple(a[~f] for a in lamp)])
    al2 = cat([lh, lt]); oi = sl.pop('ind', None)
    if al2 is not None or oi is not None:
        A = avgcol(al2, at)[2][:, 0] if al2 is not None else None; orange = (A[:, 0] > .2) & (A[:, 1] > .25 * A[:, 0]) & (A[:, 1] < .7 * A[:, 0]) & (A[:, 2] < .3 * A[:, 0]) if al2 is not None else None
        src = []
        for part, front in ((lh, True), (lt, False)):
            if part is None: continue
            m = part[0].mean(1); o = avgcol(part, at)[2][:, 0]; org = (o[:, 0] > .15) & (o[:, 1] > .12 * o[:, 0]) & (o[:, 1] < .7 * o[:, 0]) & (o[:, 2] < .3 * o[:, 0]) & ((o[:, 1] > .22 * o[:, 0]) | front); org &= (part[1].mean(1)[:, 1] * (1 if front else -1)) > -.2
            if org.sum() < 2: x = np.abs(m[:, 0]); org = x > np.percentile(x, 68)
            src.append(tuple(a[org] for a in part))
        if oi is not None: src = [oi]
        for s in src:
            for k, sg in (('l', -1), ('r', 1)):
                q = s[0].mean(1)[:, 0] * sg > 0
                if q.any(): ind[k].append((s[0][q] + s[1][q] * .006, s[1][q], s[2][q]))
    ind = {k: decimate(cat(v), 160) for k, v in ind.items()}
    glass = sl.get('glass')
    # the dimensions the rest of the game asks for (cockpit view, exhaust, lettering)
    M = dict(L=c['L'], W=round(W, 3), H=round(H, 3), F=info['F'], R=info['R'], rim=bool(rim), c=round(max(.08, float(np.percentile(sl['paint'][0][..., 2], .5))), 3))
    if glass is not None:
        g = glass[0].reshape(-1, 3); gn = glass[1].reshape(-1, 3); q = comps(glass); lo, hi = boxes(glass, q); pane = np.where((lo[:, 0] < -.3) & (hi[:, 0] > .3) & (hi[:, 2] - lo[:, 2] > .16))[0]; q3 = np.repeat(q, 3); mid = np.abs(g[:, 0]) < .45
        if len(pane):
            f = pane[np.argmax(hi[pane, 1])]; p = g[(q3 == f) & mid]
            if len(p) > 3: M.update(cowlX=round(float(p[:, 1].max()), 3), cowlH=round(float(p[p[:, 1] > p[:, 1].max() - .06][:, 2].min()), 3)); M['roofF'] = round(min(float(p[p[:, 2] > p[:, 2].max() - .035][:, 1].max()), M['cowlX'] - .45), 3)
            r = pane[np.argmin(lo[pane, 1])]; p = g[(q3 == r) & mid]
            if len(p) > 3 and lo[r, 1] < -.2: M.update(baseR=round(float(p[:, 1].min()), 3)); M['roofR'] = round(max(float(p[p[:, 2] > p[:, 2].max() - .035][:, 1].min()), M['baseR'] + .2) if r != f else M['baseR'] + .5, 3)
        sd = np.abs(gn[:, 0]) > .6
        if sd.sum(): M['beltR'] = round(float(np.percentile(g[sd][:, 2], 3)), 3)
    tz = own.deck(0, -hl + .18); nz = own.deck(0, hl - .12); hz = own.deck(0, M.get('cowlX', .7) + .25); M.update(tailH=round(tz or .9, 3), noseH=round(nz or .6, 3), hoodH=round(hz or .85, 3))
    M.update(c.get('dims', {}))
    # levels
    T = c.get('tris', 14000); n0 = {k: tris(v) for k, v in sl.items()}
    def level(t, drop=()):
        src = {k: v for k, v in dict(sl, lh=lh, lt=lt).items() if v is not None and k not in drop}; w = {k: (tris(v) * (1.0 if k == 'paint' else .5 if k == 'glass' and tris(v) > 4000 else 1.3 if k in ('lh', 'lt') and t > 9000 else .6)) for k, v in src.items()}; sm = sum(w.values()); return {k: (by_part if k == 'glass' and t < 6000 else decimate)(v, max(24, int(t * w[k] / sm))) for k, v in src.items()}
    hi = level(T) if sum(n0.values()) + tris(lh) + tris(lt) > T else dict(sl, lh=lh, lt=lt)
    hi.update({'il': ind['l'], 'ir': ind['r'], 'plate': cat(pl)})
    for nm in 'FR':
        for k, v in wh[nm].items(): hi[f'w{nm}_{k}'] = v
    if not c.get('player') or c.get('traffic', True):
        pass
    def disc(n):
        """a round wheel for the distance: tyre, bright rim with dark gaps"""
        TY, RM, GP = [at.swatch(q) for q in ((.012, .012, .014), (.3, .315, .34), (.07, .072, .08))]; V = []; T = []; w = -.62
        for i in range(n):
            a, b = i / n * 2 * math.pi, (i + 1) / n * 2 * math.pi; p = lambda x, r, q: (x, math.cos(q) * r, math.sin(q) * r)
            for tri, col in (((p(0, 1, a), p(w, 1, a), p(w, 1, b)), TY), ((p(0, 1, a), p(w, 1, b), p(0, 1, b)), TY), ((p(0, 1, a), p(0, 1, b), p(-.02, .7, b)), TY), ((p(0, 1, a), p(-.02, .7, b), p(-.02, .7, a)), TY), ((p(-.02, .7, a), p(-.02, .7, b), (-.05, 0, 0)), RM if i % 2 == 0 else GP)): V.append(tri); T.append([col] * 3)
        P = np.array(V, np.float32); N = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True); f = N[:, 0] * 0 + np.where(np.arange(len(P)) % 5 < 2, (N * np.concatenate([np.zeros((len(P), 1)), P.mean(1)[:, 1:]], 1)).sum(1), N[:, 0]) < 0; P[f] = P[f][:, ::-1]; N[f] *= -1
        return P, np.repeat(N[:, None], 3, 1).astype(np.float32), np.array(T, np.float32)
    def wheels4(t):
        o = []; dw = disc(max(8, t // 5))
        for nm in 'FR': fx, y, r = info[nm]; o += [shift(dw, (fx, y, r), r), shift(turn(dw), (-fx, y, r), r)]
        return cat(o)
    out = {'hi': hi}; big = c.get('player')
    if big: tl = level(c.get('ttris', 12000), ('cab',)); tl.update({'il': ind['l'], 'ir': ind['r'], 'plate': cat(pl)}); [tl.__setitem__(f'w{nm}_{k}', decimate(v, max(60, int(1100 * tris(v) / sum(tris(x) for x in wh[nm].values()))))) for nm in 'FR' for k, v in wh[nm].items()]; out['tr'] = tl
    for q in ('hi', 'tr'):
        if q in out: out[q].update({'sp_' + k: v for k, v in SP.items()}); out[q]['rest'] = cat([out[q].get('rest'), liner])
    sl = dict(sl, **{k: cat([sl.get(k), v]) for k, v in SP.items()})
    if c.get('shell'): sl = dict(sl, paint=outer(sl['paint'], .05)); glass = sl.get('glass')
    m = level(c.get('mid', 4200), ('cab',)); gl = faceout(m.get('glass')); dark = lambda s: None if s is None else (s[0], s[1], np.tile(np.array(at.swatch((.012, .015, .018)), np.float32), (len(s[0]), 3, 1)))
    dk = (lambda q: dark(q)) if c.get('shell') else (lambda q: q)
    out['mid'] = {'paint': m['paint'], 'rest': cat([liner, dk(m.get('rest')), dk(m.get('chrome')), dark(gl), wheels4(80)]), 'lh': m.get('lh'), 'lt': m.get('lt')}
    for nm, t, wt in (('lo', c.get('lo', 1100), 60), ('lo2', c.get('lo2', 330), 40)):
        f = level(t, ('cab',)); f['paint'] = decimate(sl['paint'], int(t * .55), 60); f['glass'] = by_part(glass, max(40, int(t * .16)), 60)
        out[nm] = {'paint': f['paint'], 'rest': cat([avgcol(cat([f.get('rest'), f.get('chrome')]) or wheels4(wt), at), flat(faceout(f['glass']), (.012, .015, .018)) if f['glass'] is not None else None, avgcol(wheels4(wt), at), avgcol(f['lh'], at) if f.get('lh') is not None else None, avgcol(f['lt'], at) if f.get('lt') is not None else None])}
        if nm == 'lo': out[nm]['lamps'] = cat([flat(f.get('lh'), (1., .95, .85)), flat(f.get('lt'), (.9, .03, .02))])
    a, b = write(os.path.join(OUT, cid + '.car'), M, out, at)
    print('##', cid, 'dims L%.2f W%.2f H%.2f' % (c['L'], W, H), {k: tris(v) for k, v in hi.items() if v is not None}, '| levels', {k: sum(tris(x) for x in v.values() if x is not None) for k, v in out.items()}, '| KB', a // 1024, b // 1024, '|', {k: v for k, v in M.items() if k not in ('parts', 'img')}, flush=True)

if __name__ == '__main__':
    ids = sys.argv[3:] or [k for k in CFG if not k.startswith('_')]
    for cid in ids:
        try: build(cid)
        except Exception:
            import traceback; print('!!', cid); traceback.print_exc()
