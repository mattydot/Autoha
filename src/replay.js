// Replay: the last seconds of a run, recorded while driving and played back from the results screen.
// Every frame (at 30 Hz) stores the player's car pose and the pose of each car mesh around it, in the
// mesh's own parent space. The world is frozen while it plays (nothing is simulated), so playback only
// moves meshes; when it ends every mesh is put back the way it was and the game carries on.
// Cameras: chase, trackside TV, helicopter, bumper and a free orbit camera (drag, pinch or scroll).
import * as THREE from 'three';

const HZ = 30, KEEP = 10 * HZ;
export const CAMS = ['CHASE', 'TV', 'HELI', 'BUMPER', 'FREE'];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'XYZ');

export class Replay {
  constructor() { this.frames = []; this.acc = 0; this.on = false; this.cam = 0; this.speed = 1; this.paused = false; this.t = 0; }
  clear() { this.frames.length = 0; this.acc = 0; }
  get length() { return this.frames.length / HZ; }
  /** called every simulation step while driving */
  record(dt, rig, ws, car, meshes) {
    this.acc += dt; if (this.acc < 1 / HZ) return; this.acc %= 1 / HZ;
    const n = meshes.length, o = new Float32Array(n * 7), m = new Array(n);
    for (let i = 0; i < n; i++) { const x = meshes[i], k = i * 7; m[i] = x; o[k] = x.position.x; o[k + 1] = x.position.y; o[k + 2] = x.position.z; o[k + 3] = x.quaternion.x; o[k + 4] = x.quaternion.y; o[k + 5] = x.quaternion.z; o[k + 6] = x.quaternion.w; }
    _q.setFromEuler(rig.rotation);
    this.frames.push({ p: [rig.position.x, rig.position.y, rig.position.z - ws], q: [_q.x, _q.y, _q.z, _q.w], psi: car.psi, u: car.u, steer: car.steer, brake: car.brake, m, o });
    if (this.frames.length > KEEP) this.frames.shift();
  }
  /** start playing: remember how every mesh is now, so it can be put back */
  start(rig, ws) {
    if (this.frames.length < HZ) return false;
    this.saved = new Map(); this.rig = rig; this.ws = ws;
    for (const f of this.frames) for (const x of f.m) if (!this.saved.has(x)) this.saved.set(x, { p: x.position.clone(), q: x.quaternion.clone(), vis: x.visible });
    this.savedRig = { p: rig.position.clone(), r: rig.rotation.clone() };
    this.on = true; this.t = 0; this.paused = false; this.speed = 1; this.tv = null; this.heliA = 0.6; this.camPos = null; this.k = 0;
    return true;
  }
  stop() {
    if (!this.on) return; this.on = false;
    for (const [x, s] of this.saved) { x.position.copy(s.p); x.quaternion.copy(s.q); x.visible = s.vis; }
    this.rig.position.copy(this.savedRig.p); this.rig.rotation.copy(this.savedRig.r); this.saved = null;
  }
  /** advance and pose everything; returns the frame shown (or null when it has finished) */
  step(dt, carMesh) {
    if (!this.paused) this.t += dt * this.speed;
    const F = this.frames, last = F.length - 1, ft = this.t * HZ;
    if (ft >= last) { this.t = last / HZ; this.paused = true; }
    const i = Math.min(last, Math.floor(ft)), j = Math.min(last, i + 1), a = Math.min(1, ft - i), A = F[i], B = F[j];
    this.k = i;
    // the player's car
    const r = this.rig; r.position.set(A.p[0] + (B.p[0] - A.p[0]) * a, A.p[1] + (B.p[1] - A.p[1]) * a, A.p[2] + (B.p[2] - A.p[2]) * a + this.ws);
    _q.set(A.q[0], A.q[1], A.q[2], A.q[3]).slerp(_q2.set(B.q[0], B.q[1], B.q[2], B.q[3]), a); _e.setFromQuaternion(_q, r.rotation.order); r.rotation.copy(_e);
    r.updateMatrixWorld(true);
    const u = carMesh.userData;
    if (u.wheels && !this.paused) { const spin = A.u * dt * this.speed / (u.wheelR || 0.33); for (const w of u.wheels) w.rotation.z -= spin; }
    if (u.front) for (const f of u.front) f.rotation.y = -A.steer * 0.42 * Math.max(0.12, Math.min(1, 1 - A.u / 50));
    // every other car: shown where it was, hidden if it was not there
    const here = new Set();
    for (let n = 0; n < A.m.length; n++) {
      const x = A.m[n]; here.add(x); if (!x.parent) continue;
      let k = n * 7, o = A.o, ob = null, kb = 0;
      const nb = B.m.indexOf(x, Math.max(0, n - 3)); if (nb >= 0) { ob = B.o; kb = nb * 7; }
      if (ob) x.position.set(o[k] + (ob[kb] - o[k]) * a, o[k + 1] + (ob[kb + 1] - o[k + 1]) * a, o[k + 2] + (ob[kb + 2] - o[k + 2]) * a);
      else x.position.set(o[k], o[k + 1], o[k + 2]);
      x.quaternion.set(o[k + 3], o[k + 4], o[k + 5], o[k + 6]); x.visible = true;
    }
    for (const x of this.saved.keys()) if (!here.has(x)) x.visible = false;
    return A;
  }
  /** place the camera for the current replay camera */
  camera(camera, dt, f, carMesh, L, photoCam) {
    const r = this.rig, s = Math.sin(f.psi), c = Math.cos(f.psi), fw = _v.set(s, 0, -c);
    r.getWorldPosition(_w); const tx = _w.x, ty = _w.y, tz = _w.z;
    let fov = 55;
    switch (CAMS[this.cam]) {
      case 'CHASE': {
        // follows the car exactly; only the direction it looks from is smoothed
        if (this.camPos == null) this.camPos = f.psi; else { let d = f.psi - this.camPos; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; this.camPos += d * Math.min(1, dt * 4); }
        const sy = Math.sin(this.camPos), cy = Math.cos(this.camPos), back = L + 4.2;
        camera.position.set(tx - sy * back, ty + 1.8, tz + cy * back); camera.lookAt(tx + sy * 4, ty + 0.6, tz - cy * 4); break;
      }
      case 'TV': {   // a camera on the verge ahead; when the car is well past it, the next one along
        const d = this.tv ? Math.hypot(this.tv.x - tx, this.tv.z - tz) : 1e9, behind = this.tv ? (this.tv.x - tx) * fw.x + (this.tv.z - tz) * fw.z < -45 : true;
        if (!this.tv || behind || d > 140) { const side = Math.random() < 0.5 ? -1 : 1, ahead = 40 + Math.min(60, f.u * 1.2); this.tv = new THREE.Vector3(tx + fw.x * ahead - fw.z * side * 11, ty + 1.2 + Math.random() * 2.5, tz + fw.z * ahead + fw.x * side * 11); }
        camera.position.copy(this.tv); camera.lookAt(tx, ty + 0.3, tz);
        fov = Math.max(9, Math.min(55, 2 * Math.atan(5 / Math.max(1, Math.hypot(this.tv.x - tx, this.tv.z - tz))) * 57.3)); break;
      }
      case 'HELI': {
        this.heliA += dt * 0.25 * (this.paused ? 0.3 : 1);
        camera.position.set(tx + Math.sin(this.heliA) * 34, ty + 24, tz + Math.cos(this.heliA) * 34); camera.lookAt(tx, ty, tz); fov = 42; break;
      }
      case 'BUMPER': {
        carMesh.localToWorld(_v.set(0, 0.55, -L / 2 - 0.05)); camera.position.copy(_v);
        carMesh.localToWorld(_v.set(0, 0.5, -L / 2 - 30)); camera.lookAt(_v); fov = 68; break;
      }
      default: photoCam(); return;
    }
    if (camera.fov !== fov || camera.near !== 0.3) { camera.fov = fov; camera.near = 0.3; camera.updateProjectionMatrix(); }
  }
}
