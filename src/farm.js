// Life on Hamburg's farms and meadows: cows, sheep and horses that graze and wander, tractors parked in the yards and
// others at work in the fields. Where they are comes from the map (tools/hamburg/extras.py); barns and silos are built with the tiles.
import * as THREE from 'three';
import { clamp } from './course.js';

const h2 = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
function beast(kind) {   // a grazing animal from a few rounded blocks; the head points along -z like a car's nose
  const p = [], n = [], c = [], ix = [], put = (g, col) => { const b = p.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); const k = typeof col === 'function' ? col(P.getX(i), P.getY(i), P.getZ(i)) : col; c.push(...k); } for (const i of g.index.array) ix.push(b + i); };
  const cap = (r, l, x, y, z, rx = 0, sx = 1, seg = 8, hs = 1) => new THREE.CapsuleGeometry(r, l, 4, seg, hs).scale(sx, 1, 1).rotateX(rx).translate(x, y, z), W = [0.93, 0.91, 0.86], K = [0.09, 0.08, 0.08], H = Math.PI / 2;
  if (kind === 0) { const pat = (x, y, z) => (Math.sin(z * 4.3 + x * 3) + Math.sin(y * 7 - z * 2.6 + x * 5) > 0.15 ? K : W); put(cap(0.37, 1.15, 0, 1.0, 0, H, 0.88, 14, 9), pat); put(cap(0.16, 0.5, 0, 0.86, -1.02, 0.75), K); put(cap(0.14, 0.24, 0, 0.42, -1.3, 0.4), W); for (const x of [-0.24, 0.24]) for (const z of [-0.6, 0.62]) put(cap(0.065, 0.62, x, 0.36, z, 0, 1, 5), W); put(cap(0.03, 0.6, 0, 0.8, 0.98, 0.1, 1, 4), K); put(cap(0.14, 0.08, 0, 0.62, 0.45), [0.86, 0.66, 0.62]); }
  else if (kind === 1) { put(cap(0.27, 0.5, 0, 0.62, 0, H, 1.05, 9), [0.88, 0.85, 0.76]); put(cap(0.1, 0.2, 0, 0.42, -0.62, 0.6), [0.16, 0.14, 0.13]); for (const x of [-0.14, 0.14]) for (const z of [-0.26, 0.28]) put(cap(0.04, 0.34, x, 0.2, z, 0, 1, 5), [0.16, 0.14, 0.13]); }
  else { const B = [0.36, 0.2, 0.11]; put(cap(0.32, 1.05, 0, 1.15, 0, H, 0.85, 10), B); put(cap(0.15, 0.72, 0, 0.98, -1.0, 0.72), B); put(cap(0.1, 0.34, 0, 0.48, -1.36, 0.3), B); for (const x of [-0.2, 0.2]) for (const z of [-0.56, 0.56]) put(cap(0.06, 0.82, x, 0.46, z, 0, 1, 5), (_, y) => (y < 0.25 ? W : B)); put(cap(0.06, 0.62, 0, 0.85, 0.98, 0.14, 1, 5), K); put(cap(0.05, 0.6, 0, 1.18, -0.92, 0.72, 1, 4), K); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
export class Farms {
  constructor(city) {
    this.c = city; this.t = 0; this.herd = []; this.work = []; const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.im = [0, 1, 2].map((k) => { const i = new THREE.InstancedMesh(beast(k), m, 70); i.count = 0; i.frustumCulled = false; i.castShadow = !city.low; city.group.add(i); return i; });
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.U = new THREE.Vector3(0, 1, 0); this.V = new THREE.Vector3(); this.S = new THREE.Vector3();
  }
  clear() { this.herd.length = 0; for (const w of this.work) this._off(w); this.work.length = 0; for (const i of this.im) i.count = 0; this.t = 0; }
  _off(w) { this.c.group.remove(w.mesh); const c = this.c; (c.pool.tractor || (c.pool.tractor = [])).push(w.mesh); }
  _scan(veh) {   // which herds and tractors are close enough to see
    const R = this.c.low ? 210 : 330, ids = new Set(); for (const T of this.c.tiles.values()) { if (!T.farm || Math.max(Math.abs(T.cx - veh.x), Math.abs(T.cs - veh.s)) > 250 + R) continue; const f = T.farm;
      for (let i = 0; i < f.length; i += 4) { const x = f[i + 1], s = f[i + 2], d = Math.hypot(x - veh.x, s - veh.s); if (d > R) continue; const id = x * 1e4 + s; ids.add(id);
        if (f[i] === 24) { if (this.herd.some((h) => h.id === id)) continue; const z = h2(x, s), kind = z < 0.6 ? 0 : z < 0.82 ? 1 : 2, n = kind === 2 ? 2 + (z * 97 % 3 | 0) : 5 + (z * 97 % 6 | 0), l = []; for (let k = 0; k < n; k++) { const a = h2(k, x) * 6.28, r = Math.sqrt(h2(s, k)) * 11.5; l.push({ x: x + Math.cos(a) * r, s: s + Math.sin(a) * r, psi: h2(k, s) * 6.28, go: h2(k * 3, x + s) * 20 - 14, z: h2(k, 7) }); } this.herd.push({ id, x, s, kind, l }); }
        else { if (this.work.some((w) => w.id === id) || this.work.length >= (this.c.low ? 3 : 6)) continue; const mesh = this.c._get('tractor'); this.work.push({ id, x, s, a: f[i + 3], mesh, field: f[i] === 27, d: h2(x, s) * 200, psi: f[i + 3], L: mesh.userData.L, W: mesh.userData.W }); } } }
    this.herd = this.herd.filter((h) => ids.has(h.id)); this.work = this.work.filter((w) => ids.has(w.id) || (this._off(w), false));
  }
  update(dt, veh) {
    if ((this.t -= dt) <= 0) { this.t = 0.7; this._scan(veh); } const N = this.c.net, n = [0, 0, 0];
    for (const h of this.herd) for (const b of h.l) { b.go += dt; if (b.go > 6 + b.z * 9) { b.go = -4 - b.z * 16; } if (b.go > 0) { const back = Math.atan2(h.x - b.x, h.s - b.s), far = Math.hypot(h.x - b.x, h.s - b.s) > 10; let t = far ? back : b.psi + Math.sin(b.go * 0.7 + b.z * 9) * 0.5; t -= b.psi; t -= Math.round(t / 6.28318) * 6.28318; b.psi += clamp(t, -dt * 0.9, dt * 0.9); b.x += Math.sin(b.psi) * 0.55 * dt; b.s += Math.cos(b.psi) * 0.55 * dt; }
      const k = h.kind; if (n[k] >= 70) continue; const z = 0.92 + b.z * 0.16; this.im[k].setMatrixAt(n[k]++, this.M.compose(this.V.set(b.x, N.H(b.x, b.s), -b.s), this.Q.setFromAxisAngle(this.U, -b.psi), this.S.set(z, z, z))); }
    this.im.forEach((i, k) => { i.count = n[k]; if (n[k]) i.instanceMatrix.needsUpdate = true; });
    for (const w of this.work) { let x = w.x, s = w.s, psi = w.a; if (w.field) {   // up and down the field, one furrow further each time
        const L = 56, R = 5.5, P = 2 * L + 2 * Math.PI * R; w.d = (w.d + 2.6 * dt) % P; const q = w.d; let u, v, a; if (q < L) { u = -L / 2 + q; v = R; a = 0; } else if (q < L + Math.PI * R) { const t = (q - L) / R; u = L / 2 + Math.sin(t) * R; v = Math.cos(t) * R; a = -t; } else if (q < 2 * L + Math.PI * R) { u = L / 2 - (q - L - Math.PI * R); v = -R; a = Math.PI; } else { const t = (q - 2 * L - Math.PI * R) / R; u = -L / 2 - Math.sin(t) * R; v = -Math.cos(t) * R; a = Math.PI - t; }
        const sn = Math.sin(w.a), cs = Math.cos(w.a); x = w.x + sn * u + cs * v; s = w.s + cs * u - sn * v; psi = w.a - a; for (const o of w.mesh.userData.wheels) o.rotation.z -= 2.6 * dt / w.mesh.userData.wheelR; }
      w.px = x; w.ps = s; w.psi = psi; w.mesh.position.set(x, N.H(x, s) + 0.02, -s); w.mesh.rotation.set(0, -psi, 0); }
  }
}
