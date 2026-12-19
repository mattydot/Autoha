// Crash and tyre effects: skid marks, flying debris, tyre smoke, sparks.
// Everything lives in road coordinates (inside world.frame): x, y, z = -s.
import * as THREE from 'three';
import { PACE } from './world.js';

// smoke and sparks are camera-facing quads drawn in one instanced call. (They used to be point sprites:
// some phone GPUs draw a big point sprite as a solid black square, so points are not used at all.)
const quadVert = /* glsl */`
attribute vec3 center; attribute float size; attribute float alpha; attribute vec3 tint;
varying float vA; varying vec3 vC; varying vec2 vUv;
void main(){ vec4 mv = modelViewMatrix * vec4(center, 1.0); float z = -mv.z; vA = alpha * clamp((z - 1.2) / 2.5, 0.0, 1.0); vC = tint; vUv = position.xy;
  mv.xy += position.xy * size * 0.7; gl_Position = projectionMatrix * mv; }`;
const quadFrag = /* glsl */`
varying float vA; varying vec3 vC; varying vec2 vUv;
void main(){ float r = dot(vUv, vUv) * 4.0; if (r > 1.0 || vA <= 0.002) discard; gl_FragColor = vec4(vC, vA * (1.0 - r)); }`;

// kept for main.js, which still reports the renderer's limits; quads have none
export const POINT_MAX = { value: 256 };
export function setPointLimit() {}
class Points {
  constructor(n, additive) {
    this.n = n; this.i = 0; this.p = [];
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);   // corners at ±0.5
    g.setAttribute('position', q.attributes.position); g.setIndex(q.index); g.instanceCount = n;
    for (const [k, s] of [['center', 3], ['size', 1], ['alpha', 1], ['tint', 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: quadFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
    for (let i = 0; i < n; i++) this.p.push({ life: 0 });
  }
  emit(o) { const p = this.p[this.i]; this.i = (this.i + 1) % this.n; Object.assign(p, o, { age: 0 }); }
  update(dt, step) {
    const a = this.mesh.geometry.attributes;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.life > 0 && p.age < p.life) { p.age += dt; step(p, dt); a.center.setXYZ(i, p.x, p.y, -p.s); a.size.setX(i, p.size); a.alpha.setX(i, p.a * Math.max(0, 1 - p.age / p.life)); a.tint.setXYZ(i, p.r, p.g, p.b); }
      else { a.alpha.setX(i, 0); a.size.setX(i, 0); }
    }
    for (const k of ['center', 'size', 'alpha', 'tint']) a[k].needsUpdate = true;
  }
}

export class Fx {
  constructor(world) {
    this.frame = world.frame;
    // skid marks: a ring buffer of flat dark quads
    this.nSkid = 1400; this.iSkid = 0;
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    this.skids = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), this.nSkid);
    this.skids.frustumCulled = false; this.skids.renderOrder = 3; this.frame.add(this.skids);
    const Z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.nSkid; i++) this.skids.setMatrixAt(i, Z);
    this.last = {};
    // debris chunks
    this.nDeb = 160; this.iDeb = 0; this.deb = [];
    this.debMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.3 }), this.nDeb);
    this.debMesh.frustumCulled = false; this.frame.add(this.debMesh);
    for (let i = 0; i < this.nDeb; i++) { this.deb.push({ life: 0 }); this.debMesh.setMatrixAt(i, Z); this.debMesh.setColorAt(i, new THREE.Color(0x222222)); }
    this.smoke = new Points(260, false); this.frame.add(this.smoke.mesh);
    this.sparks = new Points(200, true); this.frame.add(this.sparks.mesh);
    for (const o of [this.skids, this.debMesh, this.smoke.mesh, this.sparks.mesh]) o.userData.keep = true;
    this.ground = null;   // (x, s) -> height of the ground, on hilly courses
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._sc = new THREE.Vector3(); this._c = new THREE.Color();
  }

  reset() {
    const Z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.nSkid; i++) this.skids.setMatrixAt(i, Z); this.skids.instanceMatrix.needsUpdate = true;
    for (const d of this.deb) d.life = 0; for (const p of this.smoke.p) p.life = 0; for (const p of this.sparks.p) p.life = 0; this.last = {};
  }

  /** leave a skid mark for one wheel (key) at road position (x, s); intensity 0..1 */
  skid(key, x, s, k) {
    const l = this.last[key];
    if (k < 0.08) { this.last[key] = null; return; }
    if (!l) { this.last[key] = { x, s }; return; }
    const dx = x - l.x, ds = s - l.s, len = Math.hypot(dx, ds);
    if (len < 0.35) return;
    this._q.setFromEuler(this._e.set(0, Math.atan2(dx, ds), 0));
    this._m.compose(this._v.set((x + l.x) / 2, 0.013 + (this.ground ? this.ground((x + l.x) / 2, (s + l.s) / 2) : 0), -(s + l.s) / 2), this._q, this._sc.set(0.22 * (0.5 + k * 0.5), 1, len + 0.05));
    this.skids.setMatrixAt(this.iSkid, this._m); this.iSkid = (this.iSkid + 1) % this.nSkid; this.skids.instanceMatrix.needsUpdate = true;
    this.last[key] = { x, s };
  }

  debris(x, y, s, vx, vs, n, color) {
    const gy = this.ground ? this.ground(x, s) : 0; y += gy;
    for (let k = 0; k < n; k++) {
      const d = this.deb[this.iDeb], i = this.iDeb; this.iDeb = (this.iDeb + 1) % this.nDeb;
      Object.assign(d, { x, y, s, vx: vx * 0.6 + (Math.random() - 0.5) * 9, vy: 2 + Math.random() * 6, vs: vs * 0.85 + (Math.random() - 0.5) * 9, rx: Math.random() * 6, ry: Math.random() * 6, w: Math.random() * 12 - 6,
        size: 0.06 + Math.random() * 0.22, life: 4 + Math.random() * 4, age: 0, gy });
      const c = Math.random(); this.debMesh.setColorAt(i, this._c.setHex(c < 0.45 ? color : c < 0.75 ? 0x16171a : c < 0.9 ? 0xa9c3d6 : 0xb0b4ba));
    }
    this.debMesh.instanceColor.needsUpdate = true;
  }
  puff(x, y, s, vx, vs, n, dark, size = 1.4) {
    if (this.ground) y += this.ground(x, s);
    for (let k = 0; k < n; k++) { const gr = dark ? 0.12 + Math.random() * 0.1 : 0.62 + Math.random() * 0.2;
      this.smoke.emit({ x: x + (Math.random() - 0.5) * 0.5, y, s, vx: vx * 0.3 + (Math.random() - 0.5) * 1.5, vy: 0.4 + Math.random() * 1.2, vs: vs * 0.3 + (Math.random() - 0.5) * 1.5,
        size: size * (0.6 + Math.random() * 0.8), grow: 1.6, life: 1.6 + Math.random() * 1.6, a: dark ? 0.6 : 0.42, r: gr, g: gr, b: gr * 1.02 }); }
  }
  spark(x, y, s, vx, vs, n) {
    const gy = this.ground ? this.ground(x, s) : 0; y += gy;
    for (let k = 0; k < n; k++) this.sparks.emit({ x, y, s, vx: vx * 0.8 + (Math.random() - 0.5) * 5, vy: 0.5 + Math.random() * 3, vs: vs * 0.8 + (Math.random() - 0.5) * 5, size: 0.06 + Math.random() * 0.06, life: 0.25 + Math.random() * 0.4, gy, a: 1, r: 1, g: 0.55 + Math.random() * 0.3, b: 0.15 });
  }

  // exhaust flame on overrun: a short orange burst with a blue core
  flame(x, y, s, vx, vs) {
    if (this.ground) y += this.ground(x, s);
    for (let k = 0; k < 6; k++) { const hot = k < 2; this.sparks.emit({ x: x + vx * 0.01, y, s, vx: vx * 0.9 + (Math.random() - 0.5) * 1.5, vy: (Math.random() - 0.3) * 1.2, vs: vs - 4 - Math.random() * 6,
      size: hot ? 0.16 : 0.22 + Math.random() * 0.2, life: 0.06 + Math.random() * 0.1, a: 1, r: hot ? 0.5 : 1, g: hot ? 0.6 : 0.45 + Math.random() * 0.25, b: hot ? 1 : 0.08 }); }
  }

  // nitrous: a long blue cone out of the exhaust
  nos(x, y, s, vx, vs) {
    if (this.ground) y += this.ground(x, s);
    for (let k = 0; k < 3; k++) this.sparks.emit({ x, y, s, vx: vx * 0.95 + (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.4, vs: vs - 6 - Math.random() * 7,
      size: 0.14 + Math.random() * 0.12, life: 0.05 + Math.random() * 0.08, a: 1, r: 0.35 + Math.random() * 0.2, g: 0.55 + Math.random() * 0.2, b: 1 });
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.nDeb; i++) {
      const d = this.deb[i]; if (d.life <= 0) continue;
      d.age += dt; if (d.age > d.life) { d.life = 0; this.debMesh.setMatrixAt(i, this._m.makeScale(0, 0, 0)); any = true; continue; }
      d.vy -= 9.81 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.s += d.vs * dt * PACE;
      if (d.y < d.size / 2 + (d.gy || 0)) { d.y = d.size / 2 + (d.gy || 0); d.vy = Math.abs(d.vy) * 0.25; d.vx *= 0.6; d.vs *= 0.6; d.w *= 0.5; if (Math.abs(d.vy) < 0.5) { d.vy = 0; d.vx *= 0.9; d.vs *= 0.9; } }
      d.rx += d.w * dt; d.ry += d.w * 0.7 * dt;
      this._q.setFromEuler(this._e.set(d.rx, d.ry, 0));
      this.debMesh.setMatrixAt(i, this._m.compose(this._v.set(d.x, d.y, -d.s), this._q, this._sc.set(d.size, d.size * 0.35, d.size * 1.4))); any = true;
    }
    if (any) this.debMesh.instanceMatrix.needsUpdate = true;
    this.smoke.update(dt, (p, t) => { p.x += p.vx * t; p.y += p.vy * t; p.s += p.vs * t * PACE; p.vx *= 0.97; p.vs *= 0.97; p.size += p.grow * t; });
    this.sparks.update(dt, (p, t) => { p.vy -= 9.81 * t; p.x += p.vx * t; p.y = Math.max(0.02 + (p.gy || 0), p.y + p.vy * t); p.s += p.vs * t * PACE; });
  }
}
