// Light from the sky itself: a small picture of the sky, the horizon and the ground, taken again whenever the hour or the
// weather has moved on, used as the light and the reflections of everything that stands outdoors.
import * as THREE from 'three';
export class SkyEnv {
  constructor(renderer, scene) {
    this.scene = scene; this.gen = new THREE.PMREMGenerator(renderer); this.own = new THREE.Scene(); this.key = null; this.rt = null; this.on = false;
    this.u = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, city: { value: 1 } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 zen, hor, gnd, sun, dir; uniform float city; float h(float x) { return fract(sin(x * 91.7) * 4375.5); }
        void main() { vec3 d = normalize(vD); float y = d.y; vec3 c = mix(hor, zen, pow(clamp(y, 0.0, 1.0), 0.55)); float g = max(0.0, dot(d, dir)); c += sun * (pow(g, 6.0) * 0.16 + pow(g, 60.0) * 0.9);
          float a = atan(d.z, d.x) * 9.0, top = 0.05 + 0.16 * h(floor(a)) * city; vec3 wall = gnd * (0.7 + 0.9 * h(floor(a) + 3.0)) + hor * 0.1; c = mix(c, wall, smoothstep(0.02, 0.0, y - top)); c = mix(c, gnd, smoothstep(0.0, -0.06, y)); gl_FragColor = vec4(c, 1.0); }` })); this.own.add(m);
  }
  set(on) { if (on === this.on) return; this.on = on; if (on) { this.was = this.scene.environment; if (this.rt) this.scene.environment = this.rt.texture; } else if (this.was) this.scene.environment = this.was; }
  /** sky: the game's Sky; call every frame, it works only when something has changed */
  update(sky, slow) {
    if (!this.on) return; const c = sky.cur, k = [sky.u.sunDir.value.y * (slow ? 9 : 18), c.cloud * 5, c.rain * 3, c.storm * 3, c.fog * 200, c.snow * 3]; if (this.key && k.every((v, i) => Math.abs(v - this.key[i]) < 1)) return; this.key = k; const u = this.u;
    const calm = (v, k) => { const y = v.r * 0.25 + v.g * 0.6 + v.b * 0.15; return v.lerp(new THREE.Color(y * 1.06, y, y * 0.95), k); }; calm(u.zen.value.copy(sky.u.zen.value), 0.82).multiplyScalar(2.3); calm(u.hor.value.copy(sky.u.hor.value), 0.35).multiplyScalar(1.75); u.dir.value.copy(sky.u.sunDir.value); u.sun.value.copy(sky.sun.color).multiplyScalar(sky.daylight * (1 - c.cloud * 0.85)); u.gnd.value.copy(sky.u.hor.value).multiplyScalar(0.3).lerp(new THREE.Color(0.36, 0.33, 0.28), 0.6 * sky.daylight);
    const rt = this.gen.fromScene(this.own, 0, 0.1, 20); if (this.rt) this.rt.dispose(); this.rt = rt; this.scene.environment = rt.texture;
  }
}
