// New Year's Eve: fireworks over the horizon after dark, from the evening of the
// 31st of December to the early hours of the 1st of January (the device's date).
// One pooled Points cloud with additive blending; shells rise, burst and fall.
import * as THREE from 'three';

const N = 1400;          // particles in the pool
const COLS = [0xff4040, 0xffd24a, 0x4ad0ff, 0x7dff6a, 0xff7ae0, 0xffffff, 0xffa030, 0xb38cff];
const _c = new THREE.Color();
// a soft round spark, so the points are not squares
function spark() { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }

/** true from 18:00 on the 31st of December until 03:00 on the 1st of January */
export function newYearNow(d = new Date()) {
  const m = d.getMonth(), day = d.getDate(), h = d.getHours();
  return (m === 11 && day === 31 && h >= 18) || (m === 0 && day === 1 && h < 3);
}

export class Fireworks {
  constructor(scene) {
    this.on = false; this.t = 0; this.next = 0; this.shells = []; this.free = [];
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N); this.base = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3 + 1] = -9999; this.free.push(i); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: spark(), size: 5.5, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true }));
    this.pts.frustumCulled = false; this.pts.visible = false; this.pts.renderOrder = 2; scene.add(this.pts);
    this.scene = scene; this.light = null;   // made on the first burst: a light in the scene costs every material all year
    this.bangs = [];   // {at, dist} for the audio, read by the caller
  }
  _take() { return this.free.length ? this.free.pop() : -1; }
  _put(i) { this.life[i] = 0; this.pts.geometry.attributes.position.array[i * 3 + 1] = -9999; this.free.push(i); }
  /** one shell, launched from somewhere ahead of the camera and off to a side */
  _launch(cam) {
    const i = this._take(); if (i < 0) return;
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x), d = 220 + Math.random() * 380, o = (Math.random() - 0.5) * 2 * d * 0.7;
    const p = this.pts.geometry.attributes.position.array, x = cam.position.x + fwd.x * d + side.x * o, z = cam.position.z + fwd.z * d + side.z * o;
    p[i * 3] = x; p[i * 3 + 1] = 0; p[i * 3 + 2] = z;
    this.vel[i * 3] = (Math.random() - 0.5) * 4; this.vel[i * 3 + 1] = 55 + Math.random() * 30; this.vel[i * 3 + 2] = (Math.random() - 0.5) * 4;
    this.life[i] = this.max[i] = 1.5 + Math.random() * 0.8;
    this.base[i * 3] = 1; this.base[i * 3 + 1] = 0.75; this.base[i * 3 + 2] = 0.45;
    this.shells.push({ i, dist: Math.hypot(x - cam.position.x, z - cam.position.z) });
  }
  _burst(x, y, z, dist) {
    const kind = Math.random(), n = 70 + Math.floor(Math.random() * 60), sp = 22 + Math.random() * 16;
    const c1 = COLS[Math.floor(Math.random() * COLS.length)], c2 = kind > 0.6 ? COLS[Math.floor(Math.random() * COLS.length)] : c1;
    const p = this.pts.geometry.attributes.position.array;
    for (let k = 0; k < n; k++) {
      const i = this._take(); if (i < 0) break;
      // a sphere of sparks; a third of the shells are rings
      let vx, vy, vz; if (kind < 0.33) { const a = k / n * Math.PI * 2; vx = Math.cos(a); vy = Math.sin(a) * 0.35; vz = Math.sin(a); }
      else { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u); vx = r * Math.cos(a); vy = u; vz = r * Math.sin(a); }
      const s = sp * (0.85 + Math.random() * 0.3);
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; this.vel[i * 3] = vx * s; this.vel[i * 3 + 1] = vy * s; this.vel[i * 3 + 2] = vz * s;
      this.life[i] = this.max[i] = 1.6 + Math.random() * 1.2; _c.setHex(k % 2 ? c1 : c2);
      this.base[i * 3] = _c.r; this.base[i * 3 + 1] = _c.g; this.base[i * 3 + 2] = _c.b;
    }
    if (!this.light) { this.light = new THREE.PointLight(0xffffff, 0, 900, 1.2); this.scene.add(this.light); }
    _c.setHex(c1); this.light.color.copy(_c); this.light.position.set(x, y, z); this.light.intensity = 450;
    this.bangs.push({ delay: dist / 343, dist, crackle: kind > 0.6 });   // sound arrives later than the light
  }
  /** night: 0..1 from the sky; on: whether it is New Year's Eve and the setting allows it */
  update(dt, cam, night, on) {
    const show = on && night > 0.5; if (!show && !this.pts.visible) return;
    this.t += dt; if (show && this.t > this.next) { this.next = this.t + 0.35 + Math.random() * (Math.random() < 0.3 ? 0.4 : 2.2); this._launch(cam); }
    const p = this.pts.geometry.attributes.position.array, c = this.pts.geometry.attributes.color.array; let alive = 0;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue; alive++;
      this.life[i] -= dt; const shell = this.shells.find((s) => s.i === i);
      if (shell) {   // rising: a dim trail; bursts at the top of its arc
        if (this.vel[i * 3 + 1] < 8 || this.life[i] <= 0) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; this.shells.splice(this.shells.indexOf(shell), 1); this._put(i); this._burst(x, y, z, shell.dist); continue; }
      } else if (this.life[i] <= 0) { this._put(i); continue; }
      this.vel[i * 3 + 1] -= 9.8 * dt * (shell ? 1 : 0.45); const drag = shell ? 1 : Math.exp(-1.3 * dt);
      for (let a = 0; a < 3; a++) { if (a !== 1) this.vel[i * 3 + a] *= drag; p[i * 3 + a] += this.vel[i * 3 + a] * dt; }
      if (!shell) this.vel[i * 3 + 1] *= drag;
      const f = this.life[i] / this.max[i], tw = shell ? 0.5 : Math.min(1, f * 1.8) * (0.75 + 0.25 * Math.sin(this.t * 40 + i));
      for (let a = 0; a < 3; a++) c[i * 3 + a] = this.base[i * 3 + a] * tw;
    }
    this.pts.visible = alive > 0 || show;
    if (this.light) this.light.intensity *= Math.exp(-6 * dt);
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
  }
  /** hand the waiting bangs to the audio, each when its sound has travelled */
  sounds(dt, audio) {
    for (const b of this.bangs) b.delay -= dt;
    for (const b of this.bangs.filter((q) => q.delay <= 0)) { this.bangs.splice(this.bangs.indexOf(b), 1); const loud = Math.max(0.12, Math.min(1, 160 / b.dist));
      audio._burst?.({ dur: 1.1, f0: 900, f1: 60, gain: 0.55 * loud, pan: (Math.random() - 0.5) * 0.8, attack: 0.003 });
      if (b.crackle) for (let k = 0; k < 8; k++) audio._burst?.({ dur: 0.05, type: 'highpass', f0: 3000 + Math.random() * 3000, f1: 4000, gain: 0.12 * loud, delay: 0.5 + k * 0.07 + Math.random() * 0.05, pan: Math.random() - 0.5 }); }
  }
  clear() { for (let i = 0; i < N; i++) if (this.life[i] > 0) this._put(i); this.shells.length = 0; this.bangs.length = 0; this.pts.visible = false; if (this.light) this.light.intensity = 0; }
}
