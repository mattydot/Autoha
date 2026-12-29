// The container terminal in Altenwerder and the cranes along the Elbe: ship-to-shore cranes that really load and unload,
// ships at the quay, driverless carriers, a yard crane over the stacks, and containers with goods inside that open when
// a car stops in front of them. Ground, lamps and staff belong to the tile builder (hamburg-build.js, PORT).
// Inside the group: x along the quay (u), z away from the water (v).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, rng } from './course.js';
import { PORT, yardAt, inPort } from './hamburg-build.js';
import { craneParts, BOXES } from './landmarks.js';
import { moored } from './boats.js';

const LINES = ['NORDSTERN', 'HANSA BLUE', 'KORALL', 'ELBLINE'];
/** one picture for all containers: four shipping lines (rows); long side 0..0.8, doors 0.8..1 */
let _box = null;
// floodlight: after dark the terminal's own colours glow a little, as they do under high masts
const FLOOD = { value: 0 };
const flood = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uFlood = FLOOD; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlood;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.68) * uFlood;'); }; m.customProgramCacheKey = () => 'flood'; return m; };
export function boxMaterial() {
  if (_box) return _box;
  const t = canvasTex(1024, 1024, (g) => {
    for (let r = 0; r < 4; r++) { const y = r * 256; g.fillStyle = '#d8d8d8'; g.fillRect(0, y, 1024, 256);
      for (let x = 0; x < 819; x += 14) { g.fillStyle = 'rgba(0,0,0,0.26)'; g.fillRect(x, y + 12, 4, 232); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 6, y + 12, 4, 232); }
      g.fillStyle = 'rgba(0,0,0,0.3)'; for (const b of [0, 244]) g.fillRect(0, y + b, 1024, 12); g.fillRect(812, y, 9, 256);
      g.save(); g.fillStyle = 'rgba(255,255,255,0.95)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 96px "Barlow Condensed", system-ui, sans-serif'; g.fillText(LINES[r], 400, y + 118, 640); g.font = '600 24px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText(`${LINES[r].slice(0, 3)}U ${418207 + r * 73119} ${r + 3}`, 790, y + 34); g.restore();
      g.fillStyle = '#c4c4c4'; g.fillRect(824, y + 14, 196, 228); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(920, y + 12, 4, 232); for (const x of [858, 892, 950, 986]) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 1, y + 14, 8, 228); g.fillStyle = '#efefef'; g.fillRect(x, y + 14, 4, 228); g.fillStyle = '#777'; g.fillRect(x - 6, y + 140, 18, 6); } }
    const R = rng(5); for (let i = 0; i < 260; i++) { const x = R() * 1024, y = R() * 1024; g.fillStyle = `rgba(${90 + R() * 40 | 0},${50 + R() * 20 | 0},26,${0.08 + R() * 0.2})`; g.fillRect(x, y, 2 + R() * 5, 6 + R() * 30); } }, false);
  t.anisotropy = 4; const m = _box = flood(new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.25 }));
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_INSTANCING\n vMapUv.y = vMapUv.y * 0.25 + 0.25 * floor(fract(sin(floor(instanceMatrix[3].x) * 12.9 + floor(instanceMatrix[3].z) * 78.2 + floor(instanceMatrix[3].y)) * 437.5) * 4.0);\n#else\n vMapUv.y = vMapUv.y * 0.25;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'vec3 raw = diffuseColor.rgb;\n#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, raw, smoothstep(0.86, 0.95, raw.g));'); };
  return m;
}
/** a 40-foot container, long along z, standing on y = 0 */
export function boxGeometry() {
  const g = new THREE.BoxGeometry(2.44, 2.59, 12.2).translate(0, 1.3, 0), u = g.attributes.uv;   // faces: +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) { const x = u.getX(i), y = u.getY(i); if (f < 2) u.setXY(i, x * 0.8, 0.01 + y * 0.98); else if (f < 4) u.setXY(i, y * 0.79, 0.07 + x * 0.05); else u.setXY(i, 0.803 + x * 0.195, 0.01 + y * 0.98); } return g;
}

/** many small coloured solids in one mesh; `lit` ones glow */
class Parts {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, col, x = 0, y = 0, z = 0) { const G = g.index ? g.toNonIndexed() : g, P = G.attributes.position, N = G.attributes.normal, c = new THREE.Color(col); for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(c.r, c.g, c.b); } return this; }
  box(w, h, d, col, x, y, z, ry = 0) { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return this.add(g, col, x, y + h / 2, z); }
  rod(r, h, col, x, y, z, seg = 8, ax = '') { const g = new THREE.CylinderGeometry(r, r, h, seg); if (ax === 'x') g.rotateZ(Math.PI / 2); else if (ax === 'z') g.rotateX(Math.PI / 2); else g.translate(0, h / 2, 0); return this.add(g, col, x, y, z); }
  ball(r, col, x, y, z, sy = 1, q = 8) { return this.add(new THREE.SphereGeometry(r, q, Math.max(5, q - 2)).scale(1, sy, 1), col, x, y, z); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
}

/** what can be inside: name, what it brings, how it looks (stacked from the door, z = 0, inwards to z = 11) */
export const GOODS = [
  { id: 'coffee', name: 'Coffee from Brazil', pay: 180, make: (P, R) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 4 - (i < 2 ? 1 + j % 2 : 0); k++) P.add(new THREE.CapsuleGeometry(0.24, 0.34, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.72, 1.25), [0xa88458, 0x9a7648, 0xb8955f][R() * 3 | 0], (j - 1) * 0.74, 0.32 + k * 0.33, 1.1 + i * 0.68); } },
  { id: 'banana', name: 'Bananas from Ecuador', pay: 140, make: (P, R) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 5 - (i ? 0 : 2); k++) { const x = (j - 1.5) * 0.53, z = 1 + i * 0.6, y = 0.16 + k * 0.32; P.box(0.5, 0.29, 0.55, R() < 0.5 ? 0xe9ddb8 : 0xf2d13c, x, y, z); P.box(0.36, 0.11, 0.02, 0x2f7d3c, x, y + 0.08, z - 0.28); } for (let i = 0; i < 3; i++) P.add(new THREE.TorusGeometry(0.16, 0.045, 6, 8, 2).rotateY(1.5), 0xf4cf2a, -0.6 + i * 0.55, 1.2, 1); } },
  { id: 'tv', name: 'Televisions', pay: 420, make: (P) => { for (let i = 0; i < 6; i++) for (const x of [-0.56, 0.56]) { P.box(1.04, 1.02, 0.17, 0xb78d5d, x, 0.16, 1.15 + i * 0.24); P.box(1.04, 1.02, 0.17, 0xc79c6a, x, 1.2, 1.35 + i * 0.24); } P.box(1.5, 0.86, 0.05, 0x101216, 0, 0.5, 0.9); P.box(1.42, 0.78, 0.02, 0x2a6fd0, 0, 0.54, 0.865); P.box(1.42, 0.3, 0.02, 0xf08a3c, 0, 0.54, 0.86); } },
  { id: 'bike', name: 'Bicycles', pay: 260, make: (P) => { for (let i = 0; i < 6; i++) { const x = -0.95 + i * 0.38, c = [0xd8322c, 0x1f6fc4, 0xf2f2f0, 0x26a269, 0xf0a020, 0x202226][i]; for (const z of [0.95, 2.02]) P.add(new THREE.TorusGeometry(0.33, 0.025, 5, 16).rotateY(Math.PI / 2), 0x17181a, x, 0.52, z); P.box(0.04, 0.04, 0.72, c, x, 0.92, 1.5); P.add(new THREE.BoxGeometry(0.04, 0.6, 0.04).rotateX(0.5), c, x, 0.72, 1.3); P.add(new THREE.BoxGeometry(0.04, 0.55, 0.04).rotateX(-0.4), c, x, 0.75, 1.88); P.box(0.4, 0.03, 0.03, 0x222222, x, 1.12, 1.08); P.box(0.12, 0.05, 0.24, 0x1b1b1b, x, 1.04, 1.86); } } },
  { id: 'teddy', name: 'Teddy bears', pay: 220, make: (P, R) => { for (let i = 0; i < 26; i++) { const x = -0.9 + (i % 5) * 0.45, y = 0.36 + (i / 5 | 0) % 4 * 0.46, z = 1 + (i / 20 | 0) * 0.5 + R() * 0.15 + (y * 0.25), c = [0x9a6536, 0xc08a52, 0x6d4526, 0xe6d2ac, 0xe88aa8][R() * 5 | 0]; P.ball(0.19, c, x, y, z, 1.05); P.ball(0.14, c, x, y + 0.27, z - 0.03); for (const s of [-1, 1]) { P.ball(0.055, c, x + s * 0.11, y + 0.39, z, 1, 6); P.ball(0.07, c, x + s * 0.18, y + 0.02, z - 0.1, 1, 6); } P.ball(0.05, 0xf0dcc0, x, y + 0.24, z - 0.15, 1, 6); } } },
  { id: 'wine', name: 'Wine from Portugal', pay: 340, make: (P) => { for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) for (let j = 0; j < 3 - k; j++) { const x = (j - 1 + k * 0.5) * 0.76, y = 0.52 + k * 0.64, z = 1.4 + i * 1.05; P.rod(0.36, 0.95, 0x7c4a26, x, y, z, 14, 'z'); for (const q of [-0.3, 0, 0.3]) P.rod(0.375, 0.06, 0x3a3d40, x, y, z + q, 14, 'z'); P.rod(0.3, 0.02, 0x9a6638, x, y, z - 0.48, 14, 'z'); } } },
  { id: 'fish', name: 'Fish from Norway', pay: 200, make: (P, R) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 4 - (i ? 0 : 1); k++) { const x = (j - 1) * 0.76, y = 0.16 + k * 0.42, z = 1 + i * 0.6; P.box(0.72, 0.38, 0.55, 0xd9e7ee, x, y, z); P.box(0.66, 0.06, 0.5, 0xbcd8e4, x, y + 0.36, z); if (k === 2 && !i) for (let f = 0; f < 3; f++) P.add(new THREE.SphereGeometry(0.1, 8, 6).scale(0.5, 0.45, 2.1), R() < 0.5 ? 0x8fa3ad : 0xd98a74, x - 0.2 + f * 0.2, y + 0.45, z); } } },
  { id: 'shoes', name: 'Sneakers', pay: 480, make: (P, R) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) for (let k = 0; k < 9 - (i ? 0 : 3); k++) P.box(0.34, 0.19, 0.5, [0xe4572e, 0x20232a, 0xf4f1ea, 0x2f9e8f, 0xffc93c][R() * 5 | 0], (j - 2.5) * 0.37, 0.16 + k * 0.2, 1 + i * 0.54); } },
  { id: 'piano', name: 'A concert piano', pay: 700, make: (P) => { P.box(1.5, 0.28, 2, 0x0c0c0e, 0, 0.9, 2.2); P.box(1.46, 0.03, 0.3, 0xf3f0e6, 0, 1.0, 1.08); P.box(1.5, 0.12, 0.32, 0x0c0c0e, 0, 0.86, 1.1); for (const [x, z] of [[-0.6, 1.4], [0.6, 1.4], [0, 3]]) P.rod(0.06, 0.8, 0x0c0c0e, x, 0.12, z); P.add(new THREE.BoxGeometry(1.5, 0.04, 1.9).rotateZ(0.7), 0x141416, 0.25, 1.62, 2.25); for (let i = 0; i < 10; i++) P.box(0.05, 0.03, 0.2, 0x101010, -0.6 + i * 0.13, 1.03, 1.16); P.box(0.8, 0.45, 0.35, 0x3a1d14, 0, 0.12, 0.7); } },
  { id: 'gold', name: 'Gold bars', pay: 2000, rare: 1, make: (P) => { P.box(1.9, 0.16, 1.3, 0x7a5a38, 0, 0.12, 1.6); for (let k = 0; k < 4; k++) for (let i = 0; i < 6 - k; i++) for (let j = 0; j < 3; j++) P.add(new THREE.CylinderGeometry(0.1, 0.15, 0.14, 4).rotateY(Math.PI / 4).scale(1, 1, 1.9), 0xffc62e, (i - (5 - k) / 2) * 0.28, 0.36 + k * 0.15, 1.2 + j * 0.42); } },
];

const DOOR = -5.9;   // half a container: where the doors hang
class Box {   // a container that can be opened: the doors look along -z (towards the quay)
  constructor(port, u, v, no, col) {
    this.P = port; this.u = u; this.v = v; this.no = no; this.open = 0; this.g = new THREE.Group(); this.g.position.set(u, 0.06, v); const m = port.skin(col), q = port.shell; for (const [geo, mat] of [[q.body, m], [q.inner, port.wood]]) { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; this.g.add(o); }
    this.doors = [-1, 1].map((s) => { const p = new THREE.Group(), d = new THREE.Mesh(q.door[s > 0 ? 1 : 0], m); p.position.set(s * 1.2, 0, DOOR - 0.16); p.add(d); this.g.add(p); return p; });
    this.lamp = new THREE.Mesh(q.lamp, port.beacon); this.lamp.position.set(0, 2.72, DOOR + 0.2); this.g.add(this.lamp); this.goods = null; this.kind = -1; this.at = yardAt(u, v + DOOR - 5.5, PORT); this.fill(); port.g.add(this.g);
  }
  fill() { const R = Math.random; let k; do k = R() * GOODS.length | 0; while (k === this.kind || (GOODS[k].rare && R() > 0.25)); this.kind = k; if (this.goods) this.g.remove(this.goods); this.goods = this.P.stock(k); this.goods.visible = false; this.goods.position.z = DOOR - 0.3; this.g.add(this.goods); this.full = true; this.wait = 0; this.lamp.visible = true; }
  goodsName() { return GOODS[this.kind].name; }
  set(a) { this.open = a; const e = a * a * (3 - 2 * a) * 2.05; this.doors[0].rotation.y = e; this.doors[1].rotation.y = -e; this.goods.visible = a > 0.01; }
}

export class Port {
  constructor(city) {
    this.c = city; this.low = city.low; this.t = 0; this.sec = []; this.segs = []; this.found = []; const N = city.net, D = PORT, g = this.g = new THREE.Group(); g.position.set(D.x, N.H(D.x, D.s), -D.s); g.rotation.y = Math.PI / 2 - D.psi; city.group.add(g);
    this.paint = flood(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.15 })); this.wood = new THREE.MeshStandardMaterial({ color: 0x8a6c4a, roughness: 0.9 }); this.beacon = new THREE.MeshBasicMaterial({ color: 0xffa51e }); this.skins = new Map(); this.goodsG = [];
    { const s = new Parts(), I = new Parts(), W = 0xffffff; s.box(0.05, 2.5, 11.9, W, -1.2, 0.05, 0).box(0.05, 2.5, 11.9, W, 1.2, 0.05, 0).box(2.44, 0.05, 11.9, W, 0, 2.54, 0).box(2.44, 2.5, 0.06, W, 0, 0.05, 5.95).box(2.44, 0.12, 11.9, W, 0, 0, 0); for (const x of [-1.17, 1.17]) s.box(0.14, 2.6, 0.14, W, x, 0, DOOR - 0.02); s.box(2.44, 0.14, 0.14, W, 0, 2.46, DOOR - 0.02); if (!this.low) for (let i = 0; i < 26; i++) for (const x of [-1.235, 1.235]) s.box(0.05, 2.3, 0.2, W, x, 0.14, -5.6 + i * 0.45); I.box(2.34, 0.02, 11.7, W, 0, 0.12, 0);
      const door = [-1, 1].map((q) => { const p = new Parts(); p.box(1.19, 2.42, 0.06, W, -q * 0.6, 0.1, 0); for (const x of [0.35, 0.85]) p.rod(0.025, 2.4, 0xb8bcc0, -q * x, 0.1, -0.06, 6); for (const y of [0.4, 1.2, 2]) p.box(1.1, 0.05, 0.03, 0xe0e0e0, -q * 0.6, y, -0.035); return p.geo(); });
      this.shell = { body: s.geo(), inner: I.geo(), door, lamp: new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10) }; }
    this._yard(); this._cranes(); this._ships(); this._carriers();
    { const cols = [0xb8402c, 0x2f5f94, 0x3f7a56, 0xc98a2a, 0x6c3a58, 0x8d9599]; this.boxes = []; for (let i = 0; i < 12; i++) { const u = -52 + i * 9.4; this.boxes.push(new Box(this, u, 62, i + 1, cols[i % 6])); this._wall(u - 1.25, 56, u - 1.25, 68.2); this._wall(u + 1.25, 56, u + 1.25, 68.2); this._wall(u - 1.25, 56.3, u + 1.25, 56.3); } }
    { const c = canvasTex(1024, 64, (q) => { q.fillStyle = '#1b1d20'; q.fillRect(0, 0, 1024, 64); q.fillStyle = '#ffd60a'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '800 46px system-ui, sans-serif'; for (let i = 0; i < 12; i++) q.fillText(String(i + 1), 42.7 + i * 85.33, 34); }, false), m = new THREE.MeshBasicMaterial({ map: c }), p = []; for (let i = 0; i < 12; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44).rotateY(Math.PI), m), U = q.geometry.attributes.uv; for (let j = 0; j < 4; j++) U.setX(j, (i + 0.25 + U.getX(j) * 0.5) / 12); q.position.set(-52 + i * 9.4 + 0.75, 2.9, 55.95); p.push(q); g.add(q); } this.signs = p; }
    this.near = false; g.traverse((o) => { if (o.isMesh) o.matrixAutoUpdate = true; });
  }
  skin(c) { let m = this.skins.get(c); if (!m) { m = flood(new THREE.MeshStandardMaterial({ color: c, vertexColors: true, roughness: 0.6, metalness: 0.25 })); this.skins.set(c, m); } return m; }
  stock(k) { const g = this.goodsG[k] || (this.goodsG[k] = (() => { const P = new Parts(); GOODS[k].make(P, rng(k * 7 + 3)); return P.geo(); })()); const o = new THREE.Mesh(g, this.paint); o.castShadow = !this.low; return o; }
  _wall(u0, v0, u1, v1, t = 0) { this.segs.push(...yardAt(u0, v0, PORT), ...yardAt(u1, v1, PORT), t); }
  _block(u, v, a, b) { this._wall(u - a, v - b, u + a, v - b); this._wall(u + a, v - b, u + a, v + b); this._wall(u + a, v + b, u - a, v + b); this._wall(u - a, v + b, u - a, v - b); }
  /** everything in the yard that never moves */
  _yard() {
    const P = new Parts(), g = this.g, WHITE = 0xe8e8e4, RED = 0xc8321f, YEL = 0xf0b81a, DARK = 0x33383c, R = rng(23), U0 = -PORT.u, U1 = PORT.u1, V1 = PORT.v1;
    // the fence, with a gate at the road
    for (const [a, b, c, d] of [[U0, -8, U0, V1], [U1, -8, U1, V1], [U0 + 18, V1, U1, V1], [U0, V1, U0 + 4, V1]]) { this._wall(a, b, c, d); const L = Math.hypot(c - a, d - b), n = Math.round(L / 3.2), al = Math.abs(c - a) > 1; for (let i = 0; i <= n; i++) P.box(0.08, 2.3, 0.08, 0x59625f, a + (c - a) * i / n, 0, b + (d - b) * i / n); for (const y of [0.2, 0.7, 1.2, 1.7, 2.15]) P.box(al ? L : 0.03, 0.035, al ? 0.03 : L, 0x8a9491, (a + c) / 2, y, (b + d) / 2); }
    // gatehouse and barriers (up), the sign over the gate
    P.box(2.4, 2.7, 4, WHITE, U0 + 11, 0, V1 + 1).box(2.46, 1.1, 3.4, 0x26343c, U0 + 11, 1.1, V1 + 1).box(3, 0.2, 5, RED, U0 + 11, 2.7, V1 + 1); this._block(U0 + 11, V1 + 1, 1.3, 2.1); for (const q of [-1, 1]) { P.box(0.4, 1.1, 0.4, YEL, U0 + 11 + q * 1.9, 0, V1 - 1.6); for (let i = 0; i < 8; i++) P.add(new THREE.BoxGeometry(0.1, 0.6, 0.1).translate(0, 0.3 + i * 0.6, 0).rotateZ(-q * 0.28), i % 2 ? WHITE : RED, U0 + 11 + q * 1.9, 0.9, V1 - 1.6); }
    for (const u of [U0 + 3.6, U0 + 18.4]) { P.rod(0.2, 6.4, DARK, u, 0, V1 + 0.3); this._block(u, V1 + 0.3, 0.25, 0.25); }
    { const t = canvasTex(1024, 128, (q) => { q.fillStyle = '#0d3a5c'; q.fillRect(0, 0, 1024, 128); q.fillStyle = '#ffffff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '800 78px "Barlow Condensed", system-ui, sans-serif'; q.fillText('HAFEN · TERMINAL ALTENWERDER', 512, 68, 980); }, false), m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.6 }), o = new THREE.Mesh(new THREE.BoxGeometry(15, 1.7, 0.25), m); o.position.set(U0 + 11, 5.9, V1 + 0.3); g.add(o); }
    // office
    P.box(16, 7, 9, 0xdfe3e4, U0 + 36, 0, 63).box(16.1, 1.5, 9.1, 0x2b3f4b, U0 + 36, 1.3, 63).box(16.1, 1.5, 9.1, 0x2b3f4b, U0 + 36, 4.5, 63).box(16.6, 0.4, 9.6, 0x0d3a5c, U0 + 36, 7, 63).box(1.4, 2.3, 0.2, RED, U0 + 36, 0, 58.4); this._block(U0 + 36, 63, 8.1, 4.6);
    // the open shed with pallets
    const su = U1 - 14; for (const u of [su - 11, su, su + 11]) for (const v of [36, 53]) { P.box(0.5, 7, 0.5, 0x8d9599, u, 0, v); this._block(u, v, 0.3, 0.3); } P.box(24, 0.5, 19, 0xb9bfc0, su, 7, 44.5).box(24, 1.4, 0.2, 0x0d3a5c, su, 6, 35.2); P.box(24, 6, 0.2, 0xaab2b4, su, 1, 53.4); this._wall(su - 12, 53.4, su + 12, 53.4);
    for (let i = 0; i < 18; i++) { const u = su - 9 + (i % 6) * 3.6, v = 45 + (i / 6 | 0) * 2.8, h = 0.8 + R() * 1.3; P.box(1.2, 0.14, 1.2, 0xa07a4a, u, 0, v).box(1.1, h, 1.1, [0xb8905e, 0xd8d5cc, 0x4d7ea8, 0xc7a36c][R() * 4 | 0], u, 0.14, v); } this._block(su, 48, 10, 3.8);
    // the light on the ground: wide overlapping pools
    { const Q = []; for (const v of [4, 34, 62]) for (let u = -90; u <= 90; u += 36) { const q = new THREE.PlaneGeometry(74, 60); q.rotateX(-Math.PI / 2); q.translate(u, 0.07, v); Q.push(q); } this.glow = this.c.M.pool.clone(); this.glow.color.setHex(0xffe9cc); const m = new THREE.Mesh(mergeGeometries(Q), this.glow); m.renderOrder = 2; g.add(m); }
    // floodlight masts, bollards on the quay, tyres against it, wheel stops
    this.floods = []; for (const [u, v] of [[U0 + 2, 32], [-28, 30], [U1 - 2, 30], [-28, 54.5], [46, 30]]) { P.rod(0.28, 24, 0x9aa2a4, u, 0, v, 8); this._block(u, v, 0.35, 0.35); P.box(4, 0.3, 0.5, DARK, u, 24, v); for (let k = -2; k < 3; k++) P.box(0.6, 0.45, 0.3, 0xfff3d0, u + k * 0.8, 23.5, v - 0.35); }
    for (let u = U0 + 6; u < U1; u += 14) { P.rod(0.3, 0.55, 0x22262a, u, 0, -12.6, 10); P.rod(0.42, 0.14, 0x22262a, u, 0.55, -12.6, 10); } for (const x of [-9, 9]) void x;
    // crane rails
    for (const v of [-11, 11]) P.box(U1 - U0, 0.06, 0.16, 0x6d7274, (U0 + U1) / 2, 0.02, v);
    const m = this.solid = new THREE.Mesh(P.geo(), this.paint); m.castShadow = m.receiveShadow = true; g.add(m);
    // the stacks: two blocks, four rows, boxes lying along the quay
    const L = []; for (const b of [-64, 6]) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const n = 1 + (R() * 4 | 0); for (let y = 0; y < n; y++) L.push([b + 6.4 + i * 12.7, y * 2.6, 34 + j * 2.75, Math.PI / 2, R() * BOXES.length | 0]); } this._block(b + 25.4, 38.1, 25.8, 7.6); }
    const im = new THREE.InstancedMesh(boxGeometry(), boxMaterial(), L.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color(); L.forEach(([x, y, z, r, c], i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(x, y + 0.06, z), Q.setFromAxisAngle(Y, r), new THREE.Vector3(1, 1, 1))); im.setColorAt(i, C.setHex(BOXES[c])); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im);
    // the yard crane that rolls over them
    const K = new Parts(); for (const x of [-5, 5]) for (const z of [-7, 7]) { K.box(0.7, 15, 0.9, YEL, x, 0.9, z); K.box(1.9, 0.8, 0.8, DARK, x, 0.2, z); K.rod(0.5, 0.5, 0x111111, x - 0.7, 0.5, z, 10, 'z').rod(0.5, 0.5, 0x111111, x + 0.7, 0.5, z, 10, 'z'); } for (const x of [-5, 5]) K.box(1, 1.3, 16, YEL, x, 15.6, 0); for (const z of [-7, 7]) K.box(10, 0.7, 0.7, YEL, 0, 3.2, z); this.rtg = new THREE.Mesh(K.geo(), this.paint); this.rtg.castShadow = true; this.rtg.position.z = 38.1; g.add(this.rtg); const T = new Parts(); T.box(9.2, 1.2, 2.6, RED, 0, 16.9, 0).box(1.8, 2, 1.8, WHITE, 3.2, 14.4, 0).box(1.86, 1, 1.86, 0x26343c, 3.2, 14.9, 0); this.rtgT = new THREE.Mesh(T.geo(), this.paint); this.rtg.add(this.rtgT); this.rtgB = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.59, 2.44).translate(0, 1.3, 0), this.skin(0x2f5f94)); this.rtgB.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(72).fill(1), 3)); this.rtg.add(this.rtgB);
  }
  /** all cranes of the harbour: the steel stands still, trolley, ropes, grab and box of the nearest ones move */
  _cranes() {
    const all = this.all = (this.c.head.cranes || []).map((c) => [...c]), extra = [-85, 85].map((u) => { const [x, s] = yardAt(u, 0, PORT); return [x, s, PORT.psi - Math.PI / 2]; }); all.push(...extra); this.extra = extra; const n = this.nc = this.low ? 4 : 9, P = new Parts(), S = new Parts(); P.box(7.4, 1, 5, 0xc8321f, 0, 40.6, 0).box(2.2, 2.4, 2.4, 0xe8e8e4, 4.6, 37.6, 0).box(2.26, 1.1, 2.46, 0x26343c, 4.6, 38.2, 0); S.box(2.3, 0.35, 12, 0xf0b81a, 0, 0, 0).box(1.4, 0.7, 2.4, 0x33383c, 0, 0.35, 0);
    const mk = (g, m) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; i.count = 0; i.castShadow = false; this.c.group.add(i); return i; }, ropes = new Parts(); for (const x of [-0.6, 0.6]) for (const z of [-1, 1]) ropes.box(0.07, 1, 0.07, 0x1c1f22, x, 0, z);
    this.iT = mk(P.geo(), this.paint); this.iR = mk(ropes.geo(), this.paint); this.iS = mk(S.geo(), this.paint); this.iB = mk(boxGeometry(), boxMaterial()); const C = new THREE.Color(); for (let i = 0; i < n; i++) this.iB.setColorAt(i, C.setHex(BOXES[i % BOXES.length])); this.sel = []; this.pick = 0;
    for (const [x, s, r] of all) { const a = Math.cos(r), b = Math.sin(r); for (const i of [-9, 9]) for (const j of [-11, 11]) { const X = x + a * i - b * j, Z = s - b * i - a * j; for (const [p, q, e, f] of [[-0.8, -0.9, 0.8, -0.9], [0.8, -0.9, 0.8, 0.9], [0.8, 0.9, -0.8, 0.9], [-0.8, 0.9, -0.8, -0.9]]) this.segs.push(X + p, Z + q, X + e, Z + f, 0); } }
    for (const [geo, mat] of craneParts()) { const im = new THREE.InstancedMesh(geo, mat, extra.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); extra.forEach(([x, s, r], i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(x, this.c.net.H(x, s), -s), Q.setFromAxisAngle(Y, -r), new THREE.Vector3(1, 1, 1)))); im.computeBoundingSphere(); this.c.group.add(im); }
  }
  /** container ships at the quays: one under every third crane, where there is water enough and no ferry route */
  _ships() {
    const N = this.c.net, l = []; for (const [x, s, r] of [...this.all].sort((a, b) => Math.hypot(a[0] - PORT.x, a[1] - PORT.s) - Math.hypot(b[0] - PORT.x, b[1] - PORT.s))) { const f = [Math.sin(r), Math.cos(r)], q = [Math.cos(r), -Math.sin(r)], c = [x + f[0] * 37, s + f[1] * 37]; if (l.some((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) < 330)) continue; let ok = true; for (let u = -108; u <= 108 && ok; u += 18) for (const v of [22, 37, 53]) { const X = x + f[0] * v + q[0] * u, S = s + f[1] * v + q[1] * u; if (!(N.wet(X, S) > 0) || N.near(X, S).some((k) => N.proj(N.edges[k], X, S).dist < 14)) { ok = false; break; } } if (!ok) continue; if ((this.c.head.boats || []).some(([, , P]) => P.some(([a, b], i) => { if (!i) return false; const [p, w] = P[i - 1], L = Math.hypot(a - p, b - w), n = Math.ceil(L / 25); for (let k = 0; k <= n; k++) if (Math.hypot(p + (a - p) * k / n - c[0], w + (b - w) * k / n - c[1]) < 125) { const dx = p + (a - p) * k / n - c[0], ds = w + (b - w) * k / n - c[1]; if (Math.abs(dx * f[0] + ds * f[1]) < 30) return true; } return false; }))) continue; l.push([c[0], c[1], r + Math.PI / 2, N.H(c[0], c[1])]); }
    this.ships = l; this.ship = []; for (const [i, [x, s, psi, h]] of l.entries()) { const m = moored(this.c.boats, i % 3); m.position.set(x, h - 2.15, -s); m.rotation.y = -psi; m.visible = false; this.c.group.add(m); this.ship.push(m); }
  }
  /** driverless carriers going round between the cranes and the stacks */
  _carriers() {
    const P = new Parts(); P.box(3, 0.5, 14.4, 0xf0f0ea, 0, 0.95, 0).box(3.04, 0.2, 14.44, 0xc8321f, 0, 0.95, 0); for (const z of [-5.4, -3.6, 3.6, 5.4]) for (const x of [-1.25, 1.25]) P.rod(0.58, 0.5, 0x141516, x, 0.58, z, 12, 'x'); for (const z of [-7, 7]) P.box(2.6, 0.5, 0.5, 0x33383c, 0, 0.5, z); const g = P.geo(), bg = boxGeometry(); this.agv = []; const n = this.low ? 3 : 5; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(g, this.paint), b = new THREE.InstancedMesh(bg, boxMaterial(), 1); b.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 1.46, 0)); b.setColorAt(0, new THREE.Color(BOXES[(i * 3 + 1) % BOXES.length])); b.computeBoundingSphere(); m.add(b); m.castShadow = b.castShadow = true; this.g.add(m); this.agv.push({ m, b, d: i / n, v: 4, s: { kind: 'tram', x: 0, s: 0, psi: 0, h: 0, L: 14.4, W: 3, m: 30000, I: 4e5, vx: 0, vs: 0, r: 0, v: 0, t: {}, mesh: m } }); }
  }
  static loop(d, o) { const a = -84, b = 84, r = 4.6, v0 = 16.2, L = b - a, A = Math.PI * r, T = 2 * L + 2 * A; d = ((d % T) + T) % T; if (d < L) { o.u = a + d; o.v = v0; o.h = Math.PI / 2; } else if (d < L + A) { const t = (d - L) / r; o.u = b + Math.sin(t) * r; o.v = v0 + r - Math.cos(t) * r; o.h = Math.PI / 2 - t; } else if (d < 2 * L + A) { o.u = b - (d - L - A); o.v = v0 + 2 * r; o.h = -Math.PI / 2; } else { const t = (d - 2 * L - A) / r; o.u = a - Math.sin(t) * r; o.v = v0 + r + Math.cos(t) * r; o.h = -Math.PI / 2 - t; } o.T = T; return o; }
  /** a free place in front of container n, for the jobs */
  dock(n) { const b = this.boxes[n % this.boxes.length], [x, s] = b.at; return { x, s, h: 0, name: 'Terminal Altenwerder', psi: PORT.psi, box: b }; }
  /** returns what was found, once per container */
  update(dt, veh, cam, night) {
    FLOOD.value = night * 0.6; this.glow.opacity = night * 0.15; const t = this.t += dt, x = cam.position.x, z = cam.position.z; let got = null;
    // the ships and the moving cranes, all along the river
    if ((this.pick -= dt) <= 0) { this.pick = 1; const R = this.low ? 650 : 1100; this.sel = this.all.map((c, i) => [Math.hypot(c[0] - x, -c[1] - z), i]).filter((c) => c[0] < R).sort((a, b) => a[0] - b[0]).slice(0, this.nc).map((c) => c[1]); this.ships.forEach((q, i) => { this.ship[i].visible = Math.hypot(q[0] - x, -q[1] - z) < R + 250; }); }
    const M = this._m || (this._m = { a: new THREE.Matrix4(), b: new THREE.Matrix4(), q: new THREE.Quaternion(), y: new THREE.Vector3(0, 1, 0), v: new THREE.Vector3(), o: new THREE.Vector3(1, 1, 1), s: new THREE.Vector3(1, 1, 1) }), F = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }; let n = 0, nb = 0;
    for (const i of this.sel) { const [cx, cs, r] = this.all[i], T = (t + i * 17.3) % 56; M.a.compose(M.v.set(cx, this.c.net.H(cx, cs), -cs), M.q.setFromAxisAngle(M.y, -r), M.o); const out = -40 - (i * 7 % 4) * 2.6, to = 16.2; let tz, y; if (T < 9) { tz = out; y = 34 - 12 * F(T / 8); } else if (T < 18) { tz = out; y = 22 + 12 * F((T - 10) / 8); } else if (T < 28) { tz = out + (to - out) * F((T - 18) / 10); y = 34; } else if (T < 38) { tz = to; y = 34 - 29 * F((T - 28) / 9); } else if (T < 47) { tz = to; y = 5 + 29 * F((T - 38.5) / 8); } else { tz = to + (out - to) * F((T - 47) / 9); y = 34; }
      const put = (im, k, yy, sy = 1) => im.setMatrixAt(k, M.b.compose(M.v.set(0, yy, tz), M.q.identity(), M.s.set(1, sy, 1)).premultiply(M.a)); put(this.iT, n, 0); put(this.iS, n, y); put(this.iR, n, y + 1, 40.6 - y - 1); if (T > 9 && T < 38.2) { im4(this.iB, nb++, M, tz, y - 2.6); } n++; }
    this.iT.count = this.iR.count = this.iS.count = n; this.iB.count = nb; for (const i of [this.iT, this.iR, this.iS, this.iB]) i.instanceMatrix.needsUpdate = true;
    const [px, ps] = yardAt(0, 30, PORT), far = Math.hypot(px - veh.x, ps - veh.s); this.g.visible = Math.hypot(px - x, ps + z) < (this.low ? 700 : 1500); this.sec.length = 0; if (far > 420) { this.near = false; return null; } this.near = true;
    // carriers: they stop for whatever is in their way
    const O = this._o || (this._o = {}), Q = this._q2 || (this._q2 = {}), dx = veh.x - PORT.x, ds = veh.s - PORT.s, sn = Math.sin(PORT.psi), cs = Math.cos(PORT.psi), vu = dx * sn + ds * cs, vv = dx * cs - ds * sn;
    this.agv.forEach((a, i) => { const T = Port.loop(0, O).T; if (a.d < 1) a.d *= T; const nx = this.agv[(i + 1) % this.agv.length]; let gap = ((nx.d < 1 ? nx.d * T : nx.d) - a.d) % T; if (gap < 0) gap += T; let stop = this.agv.length > 1 && gap < 19; for (const l of [4, 8, 12, 16]) { Port.loop(a.d + 3 + l, Q); if (Math.hypot(Q.u - vu, Q.v - vv) < 3.4) stop = true; } if (a.s.t.hold > 0) { a.s.t.hold -= dt; stop = true; } a.v += Math.max(-6 * dt, Math.min(1.2 * dt, (stop ? 0 : 4.6) - a.v)); a.v = Math.max(0, a.v); a.d = (a.d + a.v * dt) % T || 1; Port.loop(a.d, O); a.m.position.set(O.u, 0.04, O.v); a.m.rotation.y = O.h; const w = Math.sin(O.h), k = Math.cos(O.h), S = a.s, [X, Z] = yardAt(O.u, O.v, PORT); S.x = X; S.s = Z; S.psi = PORT.psi - O.h + Math.PI / 2; S.h = this.c.net.H(X, Z); S.v = a.v; S.vx = Math.sin(S.psi) * a.v; S.vs = Math.cos(S.psi) * a.v; void w; void k; this.sec.push(S); });
    // the yard crane
    { const T = (t * 0.02) % 1, u = 3 + Math.sin(t * 0.045) * 58, lift = 0.5 + 0.5 * Math.sin(t * 0.21); this.rtg.position.x = u; this.rtgT.position.z = Math.sin(t * 0.13) * 4; this.rtgB.position.set(0, 11.2 + lift * 1.6, this.rtgT.position.z); void T; }
    // the containers: stop in front of one and it opens
    const slow = veh.speed < 5; let k = 0; this.beacon.color.setHex(Math.sin(t * 6) > 0 ? 0xffb42a : 0x7a4300); for (const b of this.boxes) { const d = Math.hypot(b.at[0] - veh.x, b.at[1] - veh.s), want = d < 7.5 && (slow || b.open > 0.05); if (want && b.open < 1) { b.set(Math.min(1, b.open + dt / 1.3)); if (b.open >= 1 && b.full) { b.full = false; b.lamp.visible = false; got = { ...GOODS[b.kind], box: b }; } } else if (d > 16 && b.open > 0) b.set(Math.max(0, b.open - dt / 1.6)); if (!b.full && b.open === 0 && (b.wait += dt) > 150 && d > 45) b.fill(); k++; } void k; return got;
  }
}
function im4(im, k, M, z, y) { im.setMatrixAt(k, M.b.compose(M.v.set(0, y, z), M.q.identity(), M.s.set(1, 1, 1)).premultiply(M.a)); }
export { inPort };
