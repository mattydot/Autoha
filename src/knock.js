// What stands beside Hamburg's streets gives way when a car hits it: lamp posts, traffic lights, signs, bins, benches
// and marker posts break off and fall over without harming the car, trees come down with a dent and a jolt. Whoever is
// too slow does not fell a tree: it stands there like a wall. What has fallen stays down until its tile is unloaded.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0), LAMP = 0, POST = 1, TREE = 2, PROP = 3, FELL = 6;   // m/s it takes to fell a tree
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Knock {
  constructor(city) { this.c = city; this.l = []; this.m = new THREE.Matrix4(); this.z = new THREE.Matrix4().makeScale(0, 0, 0); this.down = new Map(); this.q = new THREE.Quaternion(); this.ax = new THREE.Vector3(); }
  /** everything in a tile that can be hit, by 20 m squares */
  index(t) {
    const g = t.kn = new Map(), put = (k, i, x, s) => { const c = this.c._ck(x, s); let l = g.get(c); if (!l) g.set(c, (l = [])); l.push(k, i); };
    for (let i = 0; i < t.lamps.length; i += 3) put(LAMP, i, t.lamps[i], t.lamps[i + 1]); for (let i = 0; i < t.posts.length; i += 2) put(POST, i, t.posts[i], t.posts[i + 1]);
    for (let i = 0; i < t.trees.length; i += 4) put(TREE, i, t.trees[i], t.trees[i + 1]); for (let i = 0; i < t.props.length; i += 7) put(PROP, i, t.props[i], t.props[i + 1]);
  }
  _near(x, s, f) {
    const C = this.c, seen = this._sn || (this._sn = []); seen.length = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const X = x + i * 20, S = s + j * 20, k = C._ck(X, S); if (seen.includes(k)) continue; seen.push(k); for (const t of new Set([C._tileAt(X, S), C._tileAt(x, s)])) { const l = t?.kn?.get(k); if (l) for (let q = 0; q < l.length; q += 2) if (l[q] >= 0) f(t, l, q); } }
  }
  /** trees are solid for whoever is slow; hit: the wall test of Hamburg.walls */
  solid(veh, hit) { const R = veh.L / 2 + 1.2; this._near(veh.x, veh.s, (t, l, q) => { if (l[q] !== TREE) return; const x = t.trees[l[q + 1]], s = t.trees[l[q + 1] + 1]; if (Math.abs(x - veh.x) < R && Math.abs(s - veh.s) < R) hit(x - 0.2, s, x + 0.2, s, 0.4); }); }
  /** once a frame: what does the car run over? Returns what fell: { kind, x, s, v } */
  update(dt, veh) {
    this._fall(dt); const out = this._o || (this._o = []); out.length = 0; const C = this.c, v = Math.hypot(veh.vx, veh.vs); if (C.y > 1.2 && !C.loc?.e) return out; if (v < 0.8) return out;
    const sn = Math.sin(veh.psi), cs = Math.cos(veh.psi), over = (x, s, r) => { const dx = x - veh.x, ds = s - veh.s; return Math.abs(dx * sn + ds * cs) < veh.L / 2 + r + v * dt * 0.5 && Math.abs(dx * cs - ds * sn) < veh.W / 2 + r; }, dir = (x, s) => { const a = Math.atan2(veh.vx, veh.vs) + clamp(((x - veh.x) * cs - (s - veh.s) * sn) * 0.35, -0.5, 0.5); return [Math.sin(a), Math.cos(a)]; };
    if (C.y < 1.2) this._near(veh.x, veh.s, (t, l, q) => {
      const k = l[q], i = l[q + 1], A = k === LAMP ? t.lamps : k === POST ? t.posts : k === TREE ? t.trees : t.props, x = A[i], s = A[i + 1]; if (!over(x, s, k === LAMP ? 0.08 : k === POST ? 0.06 : k === TREE ? 0.22 : A[i + 2])) return; if (k === TREE && (v < FELL || A[i + 2] <= 0)) return;
      l[q] = -1; const d = dir(x, s), o = k === LAMP ? this._lamp(t, i) : k === POST ? this._post(t, i) : k === TREE ? this._tree(t, i) : this._prop(t, i); if (!o) return; t.g.add(o); this._start(o, x, s, d, v, k === TREE ? 0.55 : k === PROP ? 0.6 : 0.4, k === LAMP || k === TREE ? 7 : 2); out.push({ kind: k === TREE ? 'tree' : k === LAMP ? 'lamp' : k === POST ? 'post' : 'sign', x, s, v });
    });
    // traffic lights and the big direction signs are not part of a tile
    for (const g of C.sigAt || []) if (Math.abs(g.h - C.y - C.net.H(g.x, g.s)) < 2 && over(g.x, g.s, 0.1) && !this.down.has(g.key)) { this.down.set(g.key, performance.now() + 90000); const o = new THREE.Group(); for (const im of [C.sP, C.sB]) { const m = new THREE.Mesh(im.geometry, im.material); m.userData.shared = true; o.add(m); } o.rotation.y = -g.a; C.group.add(o); this._start(o, g.x, g.s, dir(g.x, g.s), v, 0.4, 3.4, g.h); o.userData.till = performance.now() + 89000; C._lt = 0; out.push({ kind: 'signal', x: g.x, s: g.s, v }); }
    for (const g of C.signs.on.values()) { if (!g || g.userData.hit) continue; const x = g.position.x, s = -g.position.z; if (Math.hypot(x - veh.x, s - veh.s) > 9 || Math.abs(g.position.y - C.y - C.net.H(x, s)) > 2) continue; const w = g.userData.half || 0, a = g.rotation.y, px = Math.cos(a) * w, ps = Math.sin(a) * w; if (![-1, 1].some((k) => over(x + px * k, s + ps * k, 0.12))) continue; g.userData.hit = true; this._start(g, x, s, dir(x, s), v, 0.35, 4, g.position.y); out.push({ kind: w ? 'board' : 'sign', x, s, v }); }
    return out;
  }
  _start(o, x, s, [dx, ds], v, slip, len, y = this.c.net.H(x, s)) { o.position.set(x, y, -s); o.updateMatrix(); this.l.push({ o, q: o.quaternion.clone(), ax: new THREE.Vector3(-ds, 0, -dx), a: 0.02, w: clamp(v * 0.9 / len, 0.7, 6), vx: dx * v * slip, vs: ds * v * slip, len, y: 0 }); if (this.l.length > 60) this.l.shift(); }
  _fall(dt) {
    const now = performance.now(); for (const [k, t] of this.down) if (t < now) this.down.delete(k);
    for (let i = this.l.length - 1; i >= 0; i--) { const f = this.l[i]; if (f.done) { if (f.o.userData.till) { if (f.o.userData.till < now) { f.o.parent?.remove(f.o); this.l.splice(i, 1); } } else this.l.splice(i, 1); continue; }
      f.w += Math.sin(f.a) * 14 / f.len * dt; f.a += f.w * dt; const end = Math.PI / 2 - 0.03; if (f.a > end) { f.a = end; f.w = f.w > 0.9 ? -f.w * 0.22 : 0; }
      const sp = Math.hypot(f.vx, f.vs), k = Math.max(0, 1 - 9 * dt / Math.max(sp, 0.01)); f.vx *= k; f.vs *= k; f.o.position.x += f.vx * dt; f.o.position.z -= f.vs * dt; f.o.position.y += (this.c.net.H(f.o.position.x, -f.o.position.z) + (f.o.userData.lift || 0.05) * Math.sin(f.a) - f.o.position.y) * (this.c.y > 1.2 ? 0 : 1); f.o.quaternion.copy(this.q.setFromAxisAngle(f.ax, f.a)).multiply(f.q); if (sp < 0.05 && f.w === 0) f.done = true; }
  }
  _hide(im, i) { if (!im) return; im.setMatrixAt(i, this.z); im.instanceMatrix.needsUpdate = true; }
  _lamp(t, i) { const C = this.c, o = new THREE.Group(), n = i / 3; for (const im of t.im.lamps) this._hide(im, n); for (const [g, m] of [[C.geoLamp, C.M.pole], [C.geoHead, C.M.post]]) { const q = new THREE.Mesh(g, m); q.userData.shared = true; o.add(q); } o.rotation.y = -t.lamps[i + 2]; o.userData.lift = 0.1; return o; }
  _post(t, i) { this._hide(t.im.posts, i / 2); const o = new THREE.Mesh(this.c.geoPost, this.c.M.post); o.userData.shared = true; return o; }
  _tree(t, i) {
    const W = this.c.wood, l = t.trees, k = l[i + 3], e = l[i + 2], x = l[i], s = l[i + 1]; l[i + 2] = 0; this._hide(t.im.trees, i / 4); W.x = 1e9; const im = new THREE.InstancedMesh(W.im[k].geometry, W.im[k].material, 1), o = new THREE.Group(); im.setMatrixAt(0, this.m.compose(new THREE.Vector3(), new THREE.Quaternion().setFromAxisAngle(UP, x * 1.7 + s), new THREE.Vector3(e, e * (0.94 + 0.16 * Math.abs(Math.sin(x))), e))); im.setColorAt(0, new THREE.Color().setScalar(0.86 + 0.28 * Math.abs(Math.sin(s * 3.1)))); im.userData.shared = true; im.frustumCulled = false; im.castShadow = W.im[k].castShadow; o.add(im); o.userData.lift = 0.5; return o;
  }
  /** a piece of the tile's own street furniture: cut out of the merged geometry */
  _prop(t, i) {
    const P = t.props, x = P[i], s = P[i + 1], y = this.c.net.H(x, s), o = new THREE.Group();
    for (const [mesh, a, b] of [[t.stuff, P[i + 3], P[i + 4]], [t.sign, P[i + 5], P[i + 6]]]) { if (!mesh || b <= a) continue; const G = mesh.geometry, I = G.index.array, ix = []; for (let q = 0; q < I.length; q += 3) if (I[q] >= a && I[q] < b) ix.push(I[q] - a, I[q + 1] - a, I[q + 2] - a); if (!ix.length) continue;
      const g = new THREE.BufferGeometry(); for (const k in G.attributes) { const A = G.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(A.array.slice(a * A.itemSize, b * A.itemSize), A.itemSize, A.normalized)); } g.setIndex(ix); g.translate(-x, -y, s); const m = new THREE.Mesh(g, mesh.material); m.castShadow = mesh.castShadow; o.add(m);
      const A = G.attributes.position.array; for (let q = a; q < b; q++) { A[q * 3] = x; A[q * 3 + 1] = y - 40; A[q * 3 + 2] = -s; } G.attributes.position.needsUpdate = true; }
    return o.children.length ? o : null;
  }
}
