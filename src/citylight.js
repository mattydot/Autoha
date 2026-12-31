// Light in the night city. Hundreds of lamps, neon signs, shop windows and headlights are too many for real light
// sources, so they are drawn once, seen from above, as soft spots into a small picture that moves along with the camera.
// Walls, window frames and streets read it: how bright and which colour it is where they stand, and from which side the
// light comes (the way the picture gets brighter), so every brick and every bump is lit from the right side.
// A second picture from above holds the height of the roofs: dark window panes use it to find what they mirror.
import * as THREE from 'three';

export const LIGHT_GLSL = /* glsl */`
uniform sampler2D uLM, uHM; uniform vec4 uLMb; uniform float uGy, uWet;
float hl1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec4 lm(vec2 p) { vec2 u = (p - uLMb.xy) * uLMb.z + 0.5, e = smoothstep(vec2(0.0), vec2(0.06), min(u, 1.0 - u)); vec4 c = texture2D(uLM, u) * (e.x * e.y * uLMb.w); return c / (1.0 + 0.55 * max(max(c.r, c.g), c.b + c.a)); }
vec3 lmc(vec4 l) { return l.rgb + l.a * vec3(1.0, 0.71, 0.4); }
// light on a wall at p: N the wall, n the wall with its bumps
vec3 wallLight(vec3 p, vec3 N, vec3 n) {
  vec2 o = p.xz + N.xz * 1.7, T = vec2(N.z, -N.x); vec4 a = lm(o); float l = dot(a, vec4(1.0)); if (l < 0.004) return vec3(0.0);
  float gx = (dot(lm(o + T * 2.2), vec4(1.0)) - dot(lm(o - T * 2.2), vec4(1.0))) / l, gn = (dot(lm(o + N.xz * 3.5), vec4(1.0)) - l) / l, h = p.y - uGy;
  vec3 d = normalize(vec3(T.x, 0.0, T.y) * clamp(gx, -1.6, 1.6) + N * (0.42 + clamp(gn, 0.0, 1.2)) + vec3(0.0, clamp((5.2 - h) * 0.2, -1.3, 0.9), 0.0)); float up = max(0.0, h - 4.2) / 5.6;
  return lmc(a) * pow(max(0.0, dot(n, d)), 1.25) * (exp(-up * up) + 0.035) * 1.6;
}
// light on the ground: the coloured part (lamps have their own pools), and the shine on a wet street drawn out towards the eye
vec3 streetLight(vec3 p, vec3 V, vec3 albedo) {
  vec4 a = lm(p.xz); vec3 c = albedo * a.rgb * 0.85; if (uWet > 0.03) { vec2 d = -V.xz / max(0.12, V.y); float m = min(1.0, 9.0 / max(1.0, length(d) * 1.6)); d *= 1.6 * m; vec4 q = lm(p.xz + d * 0.5) + lm(p.xz + d) * 0.8 + lm(p.xz + d * 1.7) * 0.5; float f = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0); c = c * (1.0 - 0.45 * uWet) + lmc(q) * uWet * (0.012 + 0.15 * f); } return c;
}
// what a pane mirrors: the ray runs over the roofs until it meets a house or the street
vec3 mirrorSee(vec3 p, vec3 N, vec3 L, vec3 sky, float day, float night) {
  float lN = max(0.1, dot(L, N)), g = uGy; vec3 q = p; bool hit = false; vec2 T = vec2(N.z, -N.x);
  #ifdef MARCH
  // straight out from this pane over the street: how far away is the house opposite? One answer for the whole pane, so its picture stays straight
  { vec2 o = p.xz + T * ((floor(dot(p.xz, T) / 3.0) + 0.5) * 3.0 - dot(p.xz, T)); float t = 3.0, dt = STEP0, D = 0.0; for (int i = 0; i < MARCH; i++) { if (texture2D(uHM, (o + N.xz * t - uLMb.xy) * uLMb.z + 0.5).r > g + 3.5) { D = t; break; } t += dt; dt *= GROW; }
    if (D > 0.0) { float a = D - dt / GROW, c = D; for (int i = 0; i < 4; i++) { float m = (a + c) * 0.5; if (texture2D(uHM, (o + N.xz * m - uLMb.xy) * uLMb.z + 0.5).r > g + 3.5) c = m; else a = m; } q = p + L * (c / lN); vec2 v = q.xz + N.xz * 3.5; v += T * ((floor(dot(v, T) / 4.0) + 0.5) * 4.0 - dot(v, T)); float top = texture2D(uHM, (v - uLMb.xy) * uLMb.z + 0.5).r; hit = q.y > g && q.y < top && top > g + 2.0; } }
  #else
  { float D = 15.0 / max(0.25, lN); q = p + L * D; hit = q.y > g && q.y < g + 11.0 + 7.0 * hl1(floor(q.xz / 19.0)); }
  #endif
  if (!hit && L.y < -0.02) { q = p + L * ((g + 0.05 - p.y) / L.y); vec4 a = lm(q.xz); return vec3(0.045, 0.047, 0.05) * (0.15 + 1.4 * day) + lmc(a) * (0.16 + 0.35 * uWet); }
  if (!hit) return sky;
  // the house over there: its wall, its rows of windows, some of them lit, the light of the street on it
  float h = q.y - g, w = dot(q.xz, vec2(N.z, -N.x)); vec2 bl = vec2(floor(w / 17.0), floor(dot(q.xz, N.xz) / 9.0)); vec2 c = vec2(w / 2.7, (h - 0.7) / 3.3), id = floor(c), f = fract(c); float hs = hl1(bl + 3.0), win = step(0.27, f.x) * step(f.x, 0.73) * step(0.24, f.y) * step(f.y, 0.78) * step(0.0, id.y), on = step(0.58, hl1(id + bl * 7.0)) * night;
  vec3 wall = mix(vec3(0.3, 0.17, 0.12), vec3(0.4, 0.38, 0.33), step(0.45, hs)) * (0.7 + 0.5 * hs); vec3 lit = wall * (0.02 + 0.55 * day + lmc(lm(q.xz - L.xz * 2.5)) * 0.9 * exp(-max(0.0, h - 4.0) * 0.16)); return mix(lit, mix(vec3(0.015, 0.018, 0.024) + sky * 0.25, mix(vec3(1.0, 0.68, 0.34), vec3(0.95, 0.88, 0.75), hl1(id + 5.0)) * 0.75, on), win);
}`;

const PAL = [[1, 0.16, 0.42], [0.18, 0.75, 1], [0.62, 0.22, 1], [1, 0.55, 0.12], [0.2, 1, 0.5], [1, 0.2, 0.14]], hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

/** the lights that stand still in one tile: [x, s, radius, r, g, b, lamp] each */
export function tileLights(R, zone) {
  const o = [], L = R.lamps; for (let i = 0; i < L.length; i += 3) { const x = L[i] - Math.sin(L[i + 2]) * -1.5, s = L[i + 1] + Math.cos(L[i + 2]) * 1.5; o.push(x, s, 10.5, 0, 0, 0, 0.85); }
  const f = R.fronts; if (f) for (let i = 0; i < f.length; i += 20) { if ((f[i + 19] & 3) !== 1 || f[i + 8] > 0) continue; const len = f[i + 5] * f[i + 7], n = Math.max(1, Math.round(len / 7)), z = zone(f[i], f[i + 1]); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n * len, x = f[i] + f[i + 2] * u + f[i + 3] * 2.2, s = f[i + 1] + f[i + 3] * u - f[i + 2] * 2.2, h = hash(x, s); if (h < z * 0.55) { const c = PAL[(h * 997 | 0) % PAL.length]; o.push(x, s, 6.5, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, 0.12); } else o.push(x, s, 5.4, 0.42, 0.33, 0.21, 0); } }
  const a = R.ad; if (a) { const p = a.p, nn = a.n, k = nn instanceof Int8Array ? 127 : nn instanceof Int16Array ? 32767 : 1; for (let i = 0; i + 11 < p.length; i += 12) { const x = (p[i] + p[i + 6]) / 2, z = (p[i + 2] + p[i + 8]) / 2, c = PAL[(hash(Math.round(x), Math.round(z)) * 6) | 0]; o.push(x + nn[i] / k * 3.2, -(z + nn[i + 2] / k * 3.2), 9, c[0] * 0.55, c[1] * 0.55, c[2] * 0.55, 0); } }
  return new Float32Array(o);
}

export class CityLight {
  constructor(city, renderer, low) {
    this.c = city; this.r = renderer; this.low = low; const n = low ? 256 : 512, opt = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.size = low ? 230 : 320; this.rt = new THREE.WebGLRenderTarget(n, n, opt); this.ht = new THREE.WebGLRenderTarget(low ? 128 : 512, low ? 128 : 512, { ...opt, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat });
    this.max = low ? 420 : 900; this.dyn = low ? 40 : 110; const U = city.U; U.uLM = { value: this.rt.texture }; U.uHM = { value: this.ht.texture }; U.uLMb = { value: new THREE.Vector4(0, 0, 1 / this.size, 0) }; U.uGy = { value: 0 }; U.uWet = { value: 0 };
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = new THREE.InstancedBufferAttribute(new Float32Array((this.max + this.dyn) * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array((this.max + this.dyn) * 4), 4); for (const a of [this.A, this.B]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.instanceCount = 0; this.geo = g;
    this.mat = new THREE.ShaderMaterial({ uniforms: { b: U.uLMb }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 iA, iB; uniform vec4 b; varying vec2 q; varying vec4 c; void main() { q = position.xy; c = iB; vec2 w = iA.xy + position.xy * iA.z; gl_Position = vec4((w - b.xy) * b.z * 2.0, 0.0, 1.0); }', fragmentShader: 'varying vec2 q; varying vec4 c; void main() { float d = dot(q, q); if (d > 1.0) discard; float f = 1.0 - d; gl_FragColor = c * f * f; }' });
    this.scene = new THREE.Scene(); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene.add(m); this.cam = new THREE.Camera(); this.hcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900); this.hcam.layers.set(5);
    this.hmat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float y; void main() { vec4 w = modelMatrix * vec4(position, 1.0); y = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying float y; void main() { gl_FragColor = vec4(y, 0.0, 0.0, 1.0); }' });
    this.x = this.z = 1e9; this.dirty = true; this.n = 0; this.extra = []; this.t = 0;
  }
  dispose() { this.rt.dispose(); this.ht.dispose(); this.geo.dispose(); this.mat.dispose(); this.hmat.dispose(); }
  /** the still lights around (x, s) */
  _still(x, s) {
    const A = this.A.array, B = this.B.array, R = this.size * 0.5 + 8; let n = 0; const put = (l, i) => { if (n >= this.max || Math.abs(l[i] - x) > R || Math.abs(l[i + 1] - s) > R) return; const o = n * 4; A[o] = l[i]; A[o + 1] = -l[i + 1]; A[o + 2] = l[i + 2]; B[o] = l[i + 3]; B[o + 1] = l[i + 4]; B[o + 2] = l[i + 5]; B[o + 3] = l[i + 6]; n++; };
    for (const e of this.extra) put(e, 0); for (const t of this.c.tiles.values()) { const l = t.lights; if (!l || Math.abs(t.cx - x) > 260 + R || Math.abs(t.cs - s) > 260 + R) continue; for (let i = 0; i < l.length; i += 7) put(l, i); } this.n = n;
  }
  update(cam, night, wet, veh) {
    const U = this.c.U, on = night > 0.05; U.uWet.value = wet; U.uLMb.value.w = on ? night : 0; if (!on || !this.r) return; this.t++; const x = cam.position.x, z = cam.position.z, st = this.size / this.rt.width, far = Math.hypot(x - this.x, z - this.z) > this.size * 0.07; if (!far && !this.dirty && this.low && this.t % 2) return;
    if (far || this.dirty) { this.x = Math.round(x / st) * st; this.z = Math.round(z / st) * st; U.uLMb.value.set(this.x, this.z, 1 / this.size, night); U.uGy.value = this.c.net.H(this.x, -this.z); this._still(this.x, -this.z); }
    let n = this.n; const A = this.A.array, B = this.B.array, max = this.max + this.dyn, put = (px, ps, r, a, b, c, l) => { if (n >= max) return; const o = n++ * 4; A[o] = px; A[o + 1] = -ps; A[o + 2] = r; B[o] = a; B[o + 1] = b; B[o + 2] = c; B[o + 3] = l; };
    const car = (c, own) => { const sn = Math.sin(c.psi), cs = Math.cos(c.psi), L = c.L / 2; put(c.x + sn * (L + 5), c.s + cs * (L + 5), 5.5, 0.55, 0.55, 0.5, 0); put(c.x + sn * (L + 11), c.s + cs * (L + 11), own ? 11 : 8, 0.5, 0.49, 0.44, 0); put(c.x - sn * (L + 1), c.s - cs * (L + 1), 3.2, 0.5, 0.03, 0.02, 0); }; if (veh) car(veh, true);
    const R = this.size * 0.42; for (const c of this.c.cars) if (!c.crashed && Math.abs(c.x - x) < R && Math.abs(c.s + z) < R) car(c, false); const blink = performance.now() / 130 | 0; for (const c of this.c.cops?.l || []) if (Math.abs(c.x - x) < R && Math.abs(c.s + z) < R) { car(c, false); if (blink % 3) put(c.x, c.s, 13, 0.05, 0.2, 1.3, 0); }
    for (const f of this.c.night?.pulse || []) put(f[0], f[1], f[2], f[3], f[4], f[5], 0);
    for (const a of [this.A, this.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.geo.instanceCount = n;
    const r = this.r, old = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.autoUpdate, col = r.getClearColor(this._col || (this._col = new THREE.Color())), al = r.getClearAlpha(); r.autoClear = true; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 0); r.setRenderTarget(this.rt); r.render(this.scene, this.cam);
    if (far || this.dirty) { const s = this.size / 2, c = this.hcam, S = this.c.scene, om = S.overrideMaterial, bg = S.background, fog = S.fog; c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.position.set(this.x, 500, this.z); c.rotation.set(-Math.PI / 2, 0, 0); c.updateProjectionMatrix(); c.projectionMatrix.elements[5] *= -1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld(); S.overrideMaterial = this.hmat; S.background = null; S.fog = null; r.setClearColor(0x000000, 0); r.setRenderTarget(this.ht); const wasAuto = S.matrixWorldAutoUpdate; S.matrixWorldAutoUpdate = false; r.render(S, c); S.matrixWorldAutoUpdate = wasAuto; S.overrideMaterial = om; S.background = bg; S.fog = fog; }
    this.dirty = false; r.setRenderTarget(old); r.autoClear = auto; r.shadowMap.autoUpdate = sh; r.setClearColor(col, al);
  }
}
