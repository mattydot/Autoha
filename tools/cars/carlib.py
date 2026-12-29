# Shared helpers of the car pipeline (runs inside Blender's Python: pip install bpy).
# Working frame: x to the car's right, y forward (nose at +y), z up, metres, tyres on z = 0.
import bpy, math, re
import numpy as np
from mathutils import Vector, Matrix

def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path)
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and o.parent:
            m = o.matrix_world.copy(); o.parent = None; o.matrix_world = m
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH': bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']

def pts(o):
    n = len(o.data.vertices); a = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', a); a = a.reshape(-1, 3)
    M = np.array(o.matrix_world); return a @ M[:3, :3].T + M[:3, 3]

def bb(o): p = pts(o); return p.min(0), p.max(0)

def bake_world(objs):
    """apply every object's transform and make single-user meshes"""
    for o in objs:
        if o.data.users > 1: o.data = o.data.copy()
        neg = o.matrix_world.determinant() < 0
        o.data.transform(o.matrix_world); o.matrix_world = Matrix()
        if neg: o.data.flip_normals()

def islands(o):
    """connected parts (vertices welded by position): label per vertex"""
    me = o.data; n = len(me.vertices); p = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3)
    ext = max(1e-6, float((p.max(0) - p.min(0)).max())); q = np.round(p / (ext * 2e-5)).astype(np.int64); _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); m = inv.max() + 1
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = inv[e.reshape(-1, 2)]
    lab = np.arange(m)
    while True:
        a = np.minimum(lab[e[:, 0]], lab[e[:, 1]]); nl = lab.copy(); np.minimum.at(nl, e[:, 0], a); np.minimum.at(nl, e[:, 1], a); nl = nl[nl]
        if (nl == lab).all(): break
        lab = nl
    return lab[inv]

def split_islands(o, pred):
    """move the islands for which pred(lo, hi) is true into a new object; returns it (or None)"""
    lab = islands(o); p = pts(o); u, inv = np.unique(lab, return_inverse=True); k = len(u); lo = np.full((k, 3), 1e9); hi = -lo
    np.minimum.at(lo, inv, p); np.maximum.at(hi, inv, p); ok = np.array([pred(lo[i], hi[i]) for i in range(k)])
    if not ok.any(): return None
    if ok.all(): return o
    return split_faces(o, lambda me: ok[inv[face_first(me)]])

def face_first(me):
    ls = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', ls); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); return lv[ls]

def split_faces(o, mask_fn):
    me = o.data; mask = np.asarray(mask_fn(me), bool)
    if not mask.any(): return None
    if mask.all(): return o
    import bmesh
    n = o.copy(); n.data = me.copy(); bpy.context.scene.collection.objects.link(n)
    for ob, kill in ((o, mask), (n, ~mask)):
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(kill)[0]], context='FACES'); bm.to_mesh(ob.data); bm.free()
    return n

def join(objs, name):
    objs = [o for o in objs if o is not None and len(o.data.polygons)]
    if not objs: return None
    if len(objs) > 1:
        uv = 'UVMap'
        for o in objs:
            if o.data.uv_layers: o.data.uv_layers[0].name = uv
            else: o.data.uv_layers.new(name=uv)
        with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs): bpy.ops.object.join()
    objs[0].name = name; return objs[0]

def find_wheels(objs, wheel_re):
    """four wheel groups. By name if wheel_re matches, else round islands standing on the ground."""
    allp = np.concatenate([pts(o) for o in objs]); lo, hi = allp.min(0), allp.max(0); L = (hi - lo)[:2].max()
    W = []
    named = [o for o in objs if wheel_re and re.search(wheel_re, o.name, re.I)]
    def tyre(l, h):
        d = h - l; r = d[2]
        return 0.10 * L < r < 0.21 * L and l[2] - lo[2] < 0.03 * L and max(d[0], d[1]) < r * 1.35 and max(d[0], d[1]) > r * 0.8
    seeds = []
    for o in (named or objs):
        lab = islands(o); p = pts(o); u, inv = np.unique(lab, return_inverse=True); k = len(u); a = np.full((k, 3), 1e9); b = -a
        np.minimum.at(a, inv, p); np.maximum.at(b, inv, p); seeds += [(a[i], b[i]) for i in range(k) if tyre(a[i], b[i])]
    C = []                                                                     # cluster the round islands by centre
    for a, b in sorted(seeds, key=lambda s: -(s[1][2] - s[0][2])):
        c = (a + b) / 2
        for q in C:
            if np.hypot(*(q['c'] - c)[:2]) < 0.08 * L: q['lo'] = np.minimum(q['lo'], a); q['hi'] = np.maximum(q['hi'], b); break
        else: C.append(dict(c=c, lo=a.copy(), hi=b.copy()))
    return C, (lo, hi)
