// The High graphics extras. Each one is cheap on its own and only switched on where the level allows:
// - soft sun shadows from the cars onto the road (a small shadow map that follows the player)
// - procedural normal maps: asphalt grain for the road, a faint orange-peel ripple in the clear coat
// - a post pass for the atmosphere: light shafts from the sun through haze and fog, and on a wet road the
//   lamps (tail lights, headlights) reflected as long streaks on the tarmac: flat glowing strips on the road
//   behind and ahead of every car, so the car body hides them where it should
import * as THREE from 'three';

/* ----------------------------- procedural noise ----------------------------- */
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, p) {   // tileable value noise with period p
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a, b) => hash(((a % p) + p) % p, ((b % p) + p) % p);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}
/** a normal map from a height function h(x, y) on an n x n tile (wraps) */
function normalTex(n, height, strength) {
  const hgt = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) hgt[y * n + x] = height(x, y);
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const at = (a, b) => hgt[((b + n) % n) * n + ((a + n) % n)];
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let _asphalt, _peel;
/** asphalt: stone chippings (fine, sharp grain) on a gently uneven surface */
export function asphaltNormal() {
  return _asphalt || (_asphalt = normalTex(256, (x, y) => {
    const grain = hash(x, y), chips = vnoise(x / 2.2, y / 2.2, 256 / 2.2 | 0) ** 3, ripple = vnoise(x / 32, y / 32, 8);
    return grain * 0.35 + chips * 0.9 + ripple * 1.6;
  }, 2.2));
}
/** orange peel: the faint ripple in a real clear coat, seen in reflections */
export function peelNormal() {
  return _peel || (_peel = normalTex(128, (x, y) => vnoise(x / 6, y / 6, 128 / 6 | 0) + vnoise(x / 2.5, y / 2.5, 128 / 2.5 | 0) * 0.3, 0.7));
}

/* ----------------------------- shadows ----------------------------- */
const SH = 45;   // half the size of the shadowed square around the player, metres
/** turn sun shadows on or off; casters are the cars, receivers the road and the ground */
export function setShadows(renderer, sun, on, size) {
  renderer.shadowMap.enabled = on; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true;
  sun.castShadow = on;
  if (on) {
    const c = sun.shadow.camera; c.left = c.bottom = -SH; c.right = c.top = SH; c.near = 1; c.far = 260; c.updateProjectionMatrix();
    if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  }
}
/** centre the shadow box on the car (the sun itself is placed by the sky, relative to the camera) */
const _d = new THREE.Vector3();
export function followShadow(sun, at) {
  if (!sun.castShadow) return;
  _d.copy(sun.position).sub(sun.target.position).normalize();
  sun.target.position.copy(at); sun.position.copy(at).addScaledVector(_d, 120); sun.target.updateMatrixWorld();
}
export function castShadows(obj) { obj.traverse((o) => { if (o.isMesh && !o.material?.transparent) o.castShadow = true; }); }

/* ----------------------------- atmosphere pass ----------------------------- */
export const AtmosShader = {
  uniforms: { tDiffuse: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.8) }, sunOn: { value: 0 }, sunCol: { value: new THREE.Color(1, 0.9, 0.75) },
    aspect: { value: 1.7 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 sun; uniform float sunOn, aspect; uniform vec3 sunCol; varying vec2 vUv;
    float bright(vec3 c, float t) { return max(max(c.r, c.g), c.b) - t; }
    void main() {
      vec4 base = texture2D(tDiffuse, vUv); vec3 add = vec3(0.0);
      // light shafts: march towards the sun, gathering the bright sky between the shapes in the way
      if (sunOn > 0.0) {
        vec2 d = (sun - vUv) / 20.0; vec2 p = vUv; float w = 1.0, acc = 0.0;
        for (int i = 0; i < 20; i++) { p += d; vec3 s = texture2D(tDiffuse, clamp(p, 0.001, 0.999)).rgb; acc += max(0.0, bright(s, 1.0)) * w; w *= 0.93; }
        vec2 q = (vUv - sun) * vec2(aspect, 1.0);
        add += sunCol * acc / 20.0 * sunOn * (0.45 + 0.55 / (1.0 + dot(q, q) * 6.0));
      }
      gl_FragColor = vec4(base.rgb + add, base.a);
    }`,
};
const _v = new THREE.Vector3();
/** the pass's per-frame inputs: where the sun is on screen, how hazy, how wet */
export function updateAtmos(pass, camera, sky, enabled) {
  const u = pass.uniforms;
  _v.copy(sky.u.sunDir.value).multiplyScalar(1000).add(camera.position).project(camera);
  const onScreen = _v.z < 1 && Math.abs(_v.x) < 1.4 && Math.abs(_v.y) < 1.4;
  const haze = Math.min(1, 0.35 + (sky.cur.fog || 0) * 30 + (sky.cur.cloud || 0) * 0.3);
  const day = 1 - (sky.night || 0);
  u.sun.value.set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5);
  u.sunOn.value = enabled && onScreen ? haze * day * Math.max(0, 1 - Math.max(Math.abs(_v.x), Math.abs(_v.y)) / 1.4) * 0.9 : 0;
  u.sunCol.value.copy(sky.sun.color);
  u.aspect.value = camera.aspect;
  pass.enabled = u.sunOn.value > 0.01;
}

/* ----------------------------- wet road reflections ----------------------------- */
let _streakTex;
function streakTex() {
  if (_streakTex) return _streakTex;
  const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d');
  const d = g.createImageData(32, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) {
    const v = y / 127, u = (x - 15.5) / 15.5, a = Math.exp(-u * u * 2.6) * Math.pow(1 - v, 2.2) * Math.min(1, v * 8 + 0.3) * (0.85 + 0.15 * Math.sin(v * 31 + x * 0.7));   // bright at the lamp, fading away, a little rippled
    const i = (y * 32 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = Math.max(0, Math.min(255, a * 255));
  }
  g.putImageData(d, 0, 0); _streakTex = new THREE.CanvasTexture(c); _streakTex.colorSpace = THREE.SRGBColorSpace; return _streakTex;
}
const streakMat = (col) => new THREE.MeshBasicMaterial({ color: col, map: streakTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, visible: false, polygonOffset: true, polygonOffsetFactor: -2 });
export const WET = { tail: streakMat(0xff4a30), head: streakMat(0xfff1d6) };
let _streakGeo;
/** two tail-light streaks behind the car and two headlight streaks ahead of it, flat on the road */
export function addWetStreaks(group, L, W) {
  if (!_streakGeo) { _streakGeo = new THREE.PlaneGeometry(0.8, 6); _streakGeo.rotateX(-Math.PI / 2); _streakGeo.translate(0, 0.03, 2.6); }   // starts at the lamp, runs 7 m along +z
  for (const side of [-1, 1]) {
    const t = new THREE.Mesh(_streakGeo, WET.tail); t.position.set(side * (W / 2 - 0.3), 0, L / 2); t.renderOrder = 2; group.add(t);
    const h = new THREE.Mesh(_streakGeo, WET.head); h.position.set(side * (W / 2 - 0.35), 0, -L / 2); h.rotation.y = Math.PI; h.renderOrder = 2; group.add(h);
    for (const m of [t, h]) { m.castShadow = false; m.userData.wet = true; m.frustumCulled = false; }
  }
}
/** how strong the reflections are: needs a wet road; tail lights glow most at night, headlights only at night */
export function setWet(wet, night, on) {
  const k = on ? Math.max(0, wet - 0.05) : 0;
  WET.tail.opacity = k * (0.1 + night * 0.32); WET.head.opacity = k * night * 0.3;
  WET.tail.visible = WET.tail.opacity > 0.01; WET.head.visible = WET.head.opacity > 0.01;
}
