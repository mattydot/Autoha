// Trees for Hamburg: seven kinds, grown once at start (trunk, limbs, twigs, sprays of leaves). Near the player the grown
// tree itself is drawn; further away two crossed pictures of that same tree, taken at start, so both always match.
// A tree at size 1 fits a box 7.2 m wide and 8.2 m high.
import * as THREE from 'three';
import { canvasTex, rng } from './course.js';

export const KINDS = 7;   // 0 lime, 1 maple, 2 oak, 3 hornbeam, 4 spruce, 5 birch, 6 pine
const SPEC = [
  { h: 8.0, bole: 0.24, r: 2.9, ry: 3.0, top: 0.6, limbs: 8, cards: 170, size: 1.5, leaf: 0, hue: [[84, 116, 48], [112, 142, 62]], bark: [92, 82, 70], girth: 0.21 },
  { h: 7.7, bole: 0.26, r: 3.3, ry: 2.7, top: 0.62, limbs: 7, cards: 170, size: 1.65, leaf: 0, hue: [[96, 122, 46], [136, 152, 66]], bark: [104, 94, 80], girth: 0.2 },
  { h: 7.4, bole: 0.2, r: 3.5, ry: 2.5, top: 0.6, limbs: 9, cards: 185, size: 1.4, leaf: 0, hue: [[62, 88, 38], [90, 114, 50]], bark: [78, 70, 62], girth: 0.29 },
  { h: 8.1, bole: 0.16, r: 1.75, ry: 3.4, top: 0.57, limbs: 9, cards: 140, size: 1.2, leaf: 0, hue: [[74, 104, 42], [104, 128, 54]], bark: [110, 106, 98], girth: 0.16 },
  { h: 8.1, cone: 1, r: 2.2, cards: 170, size: 1.5, leaf: 2, hue: [[34, 58, 38], [54, 82, 50]], bark: [92, 66, 50], girth: 0.17 },
  { h: 8.0, bole: 0.26, r: 2.1, ry: 3.0, top: 0.61, limbs: 9, cards: 120, size: 1.35, leaf: 1, hue: [[108, 134, 60], [146, 164, 84]], bark: [206, 204, 194], girth: 0.13, droop: 0.5 },
  { h: 8.0, bole: 0.55, r: 2.2, ry: 1.5, top: 0.8, limbs: 6, cards: 95, size: 1.5, leaf: 2, hue: [[52, 80, 48], [76, 102, 62]], bark: [148, 96, 66], girth: 0.17 },
];
const lin = (v) => Math.pow(v / 255, 2.2);

/** leaf sheet: 0 broad leaves, 1 small loose leaves, 2 needles, 3 bark */
let _leaf = null;
function leaves(px) {
  return _leaf || (_leaf = canvasTex(px * 2, px * 2, (g) => { g.scale(px / 256, px / 256); g.clearRect(0, 0, 512, 512); const R = rng(17);
    const spray = (ox, oy, n, len, wd, spread) => { g.save(); g.beginPath(); g.rect(ox, oy, 256, 256); g.clip(); g.lineCap = 'round'; const tw = []; g.strokeStyle = '#5a5044'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.36 + (R() - 0.5) * 0.2, l = 70 + R() * 45; g.lineWidth = 2.4; g.beginPath(); g.moveTo(ox + 128, oy + 226); const x = ox + 128 + Math.cos(a) * l * 1.05, y = oy + 170 + Math.sin(a) * l; g.quadraticCurveTo(ox + 128 + Math.cos(a) * 20, oy + 190, x, y); g.stroke(); tw.push([x, y]); }
      for (let i = 0; i < n; i++) { const t = tw[R() * tw.length | 0], u = R(), q = R() * 6.28, r = Math.sqrt(R()) * spread, x = ox + 128 + (t[0] - ox - 128) * (0.35 + 0.65 * u) + Math.cos(q) * r, y = oy + 200 + (t[1] - oy - 200) * (0.35 + 0.65 * u) + Math.sin(q) * r * 0.9, v = 150 + R() * 105 | 0; if (Math.hypot(x - ox - 128, y - oy - 128) > 118) continue; g.fillStyle = `rgb(${v},${v},${v * 0.92 | 0})`; g.save(); g.translate(x, y); g.rotate(R() * 6.28); g.beginPath(); g.moveTo(-len, 0); g.quadraticCurveTo(0, -wd, len, 0); g.quadraticCurveTo(0, wd, -len, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-len, 0); g.lineTo(len, 0); g.stroke(); g.restore(); } g.restore(); };
    spray(0, 0, 330, 13, 10, 34); spray(256, 0, 210, 9, 7, 36);
    { const ox = 0, oy = 256; g.lineCap = 'round'; for (let b = 0; b < 11; b++) { const a = -Math.PI / 2 + (b - 5) * 0.3, l = 80 + R() * 34, x1 = ox + 128 + Math.cos(a) * l, y1 = oy + 190 + Math.sin(a) * l * 1.2; g.strokeStyle = '#6b5a48'; g.lineWidth = 2; g.beginPath(); g.moveTo(ox + 128, oy + 236); g.lineTo(x1, y1); g.stroke(); for (let i = 0; i < 80; i++) { const u = 0.15 + R() * 0.9, x = ox + 128 + (x1 - ox - 128) * u, y = oy + 236 + (y1 - oy - 236) * u, d = a + (R() < 0.5 ? 1 : -1) * (0.5 + R() * 0.5), v = 140 + R() * 110 | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(d) * 13, y + Math.sin(d) * 13); g.stroke(); } } }
    g.fillStyle = '#b8b8b8'; g.fillRect(256, 256, 256, 256); for (let i = 0; i < 900; i++) { const v = 110 + R() * 130 | 0; g.fillStyle = `rgba(${v},${v},${v},0.6)`; g.fillRect(256 + R() * 254, 256 + R() * 240, 2 + R() * 3, 8 + R() * 22); } }, false));
}
/** grow one tree; few: fewer leaves, for phones */
function grow(k, few) {
  const S = SPEC[k], R = rng(k * 31 + 5), p = [], n = [], u = [], c = [], ix = []; const bark = S.bark.map(lin);
  const put = (x, y, z, nx, ny, nz, uu, vv, col) => { p.push(x, y, z); n.push(nx, ny, nz); u.push(uu, vv); c.push(...col); return p.length / 3 - 1; };
  const limb = (a, b, r0, r1, m) => { const d = b.clone().sub(a), L = d.length(); d.normalize(); const s = new THREE.Vector3(1, 0, 0); if (Math.abs(d.x) > 0.8) s.set(0, 0, 1); const v = d.clone().cross(s).normalize(), w = d.clone().cross(v); for (let i = 0; i <= m; i++) { const t = i / m * 6.2832, nx = v.x * Math.cos(t) + w.x * Math.sin(t), ny = v.y * Math.cos(t) + w.y * Math.sin(t), nz = v.z * Math.cos(t) + w.z * Math.sin(t); put(a.x + nx * r0, a.y + ny * r0, a.z + nz * r0, nx, ny, nz, 0.52 + 0.46 * i / m, 0.02, bark); put(b.x + nx * r1, b.y + ny * r1, b.z + nz * r1, nx, ny, nz, 0.52 + 0.46 * i / m, 0.02 + Math.min(0.46, L * 0.12), bark); if (i) { const q = p.length / 3; ix.push(q - 4, q - 3, q - 2, q - 3, q - 1, q - 2); } } };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), C = V(0, S.cone ? S.h * 0.5 : S.h * S.top, 0), ty = S.leaf === 0 ? [0, 0.5] : S.leaf === 1 ? [0.5, 0.5] : [0, 0];
  const card = (at, size, up, shade) => { const a = R() * 6.28, sx = V(Math.cos(a), 0, Math.sin(a)), dir = up.clone().normalize(); sx.addScaledVector(dir, -sx.dot(dir)).normalize(); const h = R(), col = [0, 1, 2].map((i) => lin(S.hue[0][i] + (S.hue[1][i] - S.hue[0][i]) * h) * shade), N = at.clone().sub(C); N.y = N.y * 0.8 + S.h * 0.12; N.normalize(); const q = p.length / 3; for (const [x, y] of [[-0.5, -0.2], [0.5, -0.2], [0.5, 0.8], [-0.5, 0.8]]) put(at.x + sx.x * x * size + dir.x * y * size, at.y + sx.y * x * size + dir.y * y * size, at.z + sx.z * x * size + dir.z * y * size, N.x, N.y, N.z, ty[0] + (x + 0.5) * 0.496 + 0.002, ty[1] + (y + 0.2) * 0.496 + 0.002, col); ix.push(q, q + 1, q + 2, q, q + 2, q + 3); };
  const N = Math.round(S.cards * (few ? 0.55 : 1)), z = few ? 1.3 : 1;
  if (S.cone) { limb(V(0, -0.3, 0), V(0, S.h * 0.94, 0), S.girth, 0.02, 6); for (let i = 0; i < N; i++) { const t = Math.pow((i + 0.5) / N, 0.8), y = S.h * (0.1 + 0.86 * t), r = S.r * (1 - t) * (0.55 + 0.5 * R()) + 0.05, a = i * 2.39996; card(V(Math.cos(a) * r * 0.55, y, Math.sin(a) * r * 0.55), Math.max(0.55, S.size * z * (1.15 - 0.75 * t)), V(Math.cos(a), t > 0.94 ? 3 : -0.28, Math.sin(a)), 0.62 + 0.5 * r / S.r + 0.2 * t); } }
  else { const top = V((R() - 0.5) * 0.3, S.h * S.bole * 1.35, (R() - 0.5) * 0.3); limb(V(0, -0.3, 0), top, S.girth * 1.12, S.girth * 0.78, 7); const crown = V(C.x, S.h * (S.top + 0.18), C.z); limb(top, crown, S.girth * 0.78, S.girth * 0.22, 5); const ends = [];
    for (let i = 0; i < S.limbs; i++) { const a = i * 2.4 + R() * 0.5, f = i / S.limbs, base = top.clone().lerp(crown, f * 0.8 - 0.05), e = V(Math.cos(a) * S.r * (0.72 - 0.3 * f), C.y + S.ry * (f * 1.25 - 0.5), Math.sin(a) * S.r * (0.72 - 0.3 * f)), mid = base.clone().lerp(e, 0.5); mid.y -= 0.15; limb(base, mid, S.girth * 0.42, S.girth * 0.26, few ? 3 : 4); limb(mid, e, S.girth * 0.26, 0.03, 3); ends.push(e); if (!few) for (const sg of [-1, 1]) { const t = mid.clone().add(V(Math.cos(a + sg) * S.r * 0.4, 0.5 + R() * 0.6, Math.sin(a + sg) * S.r * 0.4)); limb(mid, t, S.girth * 0.17, 0.02, 3); ends.push(t); } }
    // the crown: sprays in clumps round the ends of the limbs, so there are gaps to see the sky through
    const cl = []; for (let i = 0; i < 26; i++) { const a = i * 2.39996, y = 1 - 2 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y), q = 0.72 + 0.2 * R(); cl.push(V(C.x + Math.cos(a) * r * S.r * q, C.y + y * S.ry * q, C.z + Math.sin(a) * r * S.r * q)); } for (const e of ends) cl.push(e);
    for (let i = 0; i < N; i++) { const o = cl[i % cl.length], q = V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(S.r * 0.62), at = o.clone().add(q), out = at.clone().sub(C); const m = Math.hypot(out.x / S.r, out.y / S.ry, out.z / S.r); if (m > 0.98) at.copy(C).add(out.multiplyScalar(0.96 / m)); if (at.y < S.h * S.bole) at.y = S.h * S.bole + R() * 0.5; out.normalize(); out.y += 0.35 - (S.droop || 0) * 1.6; card(at, S.size * z * (0.8 + 0.4 * R()), out, (0.55 + 0.45 * Math.min(1, m) * (0.8 + 0.3 * (at.y - C.y) / S.ry)) * (0.86 + 0.28 * R())); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}

export class CityTrees {
  constructor(renderer, U, low) {
    this.U = U; this.low = low; this.cap = low ? 14 : 40; this.R = low ? 34 : 85; this.group = new THREE.Group(); U.uTree = U.uTree || { value: new THREE.Vector4(0, 0, 0, 0) };
    const map = leaves(low ? 128 : 256); map.generateMipmaps = true; const geos = SPEC.map((_, k) => grow(k, low)); this.atlas = this._shoot(renderer, geos, map, low ? 128 : 256);
    const mat = this.mat = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide }); mat.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.uTime; sh.uniforms.uDay = U.uDay;
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float uTime;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n { float w = smoothstep(2.0, 8.0, position.y) * 0.07, t = uTime * 1.3 + instanceMatrix[3].x; transformed.x += sin(t + position.y * 0.9 + position.z) * w; transformed.z += cos(t * 0.8 + position.x) * w; }');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uDay;\nvoid main() {').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', 'if (vMapUv.x < 0.5 || vMapUv.y > 0.5) outgoingLight = outgoingLight * 1.25 + diffuseColor.rgb * uDay * vec3(0.5, 0.52, 0.3); \n#include <opaque_fragment>'); };
    this.im = geos.map((g) => { const m = new THREE.InstancedMesh(g, mat, this.cap); m.count = 0; m.frustumCulled = false; m.castShadow = !low; m.receiveShadow = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); this.group.add(m); return m; }); this.x = 1e9;
  }
  /** a picture of every kind, side by side */
  _shoot(renderer, geos, map, px) {
    const W = px * KINDS, rt = new THREE.WebGLRenderTarget(W, px), sc = new THREE.Scene(), m = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide, toneMapped: false, fog: false }), cam = new THREE.OrthographicCamera(-3.6, 3.6, 8.2, 0, 0.1, 40); cam.position.set(0, 0, 20);
    const keep = { t: renderer.getRenderTarget(), c: renderer.getClearColor(new THREE.Color()), a: renderer.getClearAlpha(), au: renderer.autoClear, sh: renderer.shadowMap.enabled }, buf = new Uint8Array(W * px * 4); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.shadowMap.enabled = false; renderer.clear();
    geos.forEach((g, k) => { const o = new THREE.Mesh(g, m); sc.add(o); rt.viewport.set(k * px, 0, px, px); rt.scissor.set(k * px, 0, px, px); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(sc, cam); sc.remove(o); }); renderer.readRenderTargetPixels(rt, 0, 0, W, px, buf);
    renderer.setRenderTarget(keep.t); renderer.setClearColor(keep.c, keep.a); renderer.autoClear = keep.au; renderer.shadowMap.enabled = keep.sh; rt.dispose(); m.dispose();
    // stored as linear values: put them into sRGB for precision, and let the leaf colour run on under the gaps
    for (let k = 0; k < KINDS; k++) { let r = 0, g = 0, b = 0, q = 0; for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const i = (y * W + k * px + x) * 4; if (buf[i + 3] > 127) { r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; q++; } } for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const i = (y * W + k * px + x) * 4, on = buf[i + 3] > 127; for (const [j, a] of [[0, r], [1, g], [2, b]]) buf[i + j] = Math.pow((on ? buf[i + j] : a / Math.max(1, q)) / 255, 1 / 2.2) * 255; buf[i + 3] = on ? 255 : 0; } }
    const t = new THREE.DataTexture(buf, W, px); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  /** tiles: with .trees (x, s, size, kind) */
  update(x, z, tiles, H) {
    if (Math.hypot(x - this.x, z - this.z) < 7) return; this.x = x; this.z = z; const s0 = -z, L = []; for (const t of tiles) { const l = t.trees; if (!l || Math.abs(t.cx - x) > 250 + this.R || Math.abs(t.cs - s0) > 250 + this.R) continue; for (let i = 0; i < l.length; i += 4) { const d = Math.hypot(l[i] - x, l[i + 1] - s0); if (d < this.R) L.push([d, l, i]); } }
    L.sort((a, b) => a[0] - b[0]); const n = new Array(KINDS).fill(0); let r = this.R; const m = this._m || (this._m = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), up = this._u || (this._u = new THREE.Vector3(0, 1, 0)), v = this._v || (this._v = new THREE.Vector3()), sc = this._s || (this._s = new THREE.Vector3()), col = this._c || (this._c = new THREE.Color());
    for (const [d, l, i] of L) { const k = l[i + 3]; if (n[k] >= this.cap) { r = d - 0.01; break; } const a = this.im[k], e = l[i + 2], j = n[k]++; m.compose(v.set(l[i], H(l[i], l[i + 1]) - 0.05, -l[i + 1]), q.setFromAxisAngle(up, l[i] * 1.7 + l[i + 1]), sc.set(e, e * (0.94 + 0.16 * Math.abs(Math.sin(l[i]))), e)); a.setMatrixAt(j, m); a.setColorAt(j, col.setScalar(0.86 + 0.28 * Math.abs(Math.sin(l[i + 1] * 3.1)))); }
    this.im.forEach((a, k) => { a.count = n[k]; a.instanceMatrix.needsUpdate = true; a.instanceColor.needsUpdate = true; }); this.U.uTree.value.set(x, 0, z, r); this.n = n.reduce((a, b) => a + b, 0);
  }
}
