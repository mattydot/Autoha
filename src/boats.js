// Boats on the Elbe, the canals and the Alster: harbour ferries, barges, container ships, launches and sailing boats. They
// follow the routes baked into the map (tools/hamburg/boats.py), which stay on real water and clear of quays and low bridges.
// Where a boat is depends only on the clock, so nothing has to be remembered while it is out of sight.
import * as THREE from 'three';
import { canvasTex, rng } from './course.js';

const WHITE = [0.92, 0.93, 0.92], RED = [0.55, 0.09, 0.07], DARK = [0.07, 0.09, 0.11], GLASS = [0.10, 0.15, 0.18], WOOD = [0.42, 0.24, 0.12], GREY = [0.55, 0.57, 0.57], ORANGE = [0.85, 0.32, 0.08], BLUE = [0.10, 0.20, 0.38], BOXC = [[0.62, 0.16, 0.12], [0.12, 0.28, 0.46], [0.80, 0.42, 0.10], [0.16, 0.38, 0.26], [0.72, 0.72, 0.70], [0.42, 0.30, 0.22]];
// kind: metres long and wide, speed in m/s, metres of route per boat, wake width
const KIND = [{ L: 30, W: 8, v: 6.2, gap: 1500 }, { L: 85, W: 9.5, v: 3.4, gap: 2600 }, { L: 210, W: 32, v: 3.2, gap: 5200 }, { L: 15, W: 4, v: 3.6, gap: 700 }, { L: 8.5, W: 2.5, v: 2.2, gap: 330 }];

/** all of one boat as a single coloured mesh; the bow looks along -z; parts with a glow light up at night */
class Hull {
  constructor() { this.p = []; this.c = []; this.g = []; }
  tri(a, b, c, col, glow = 0) { for (const v of [a, b, c]) { this.p.push(...v); this.c.push(...col); this.g.push(glow); } }
  quad(a, b, c, d, col, glow) { this.tri(a, b, c, col, glow); this.tri(a, c, d, col, glow); }
  box(x, y, z, w, h, d, col, glow, tw = 1) { const X = w / 2, Z = d / 2, P = (sx, t, sz) => [x + sx * X * (t ? tw : 1), y + (t ? h : 0), z + sz * Z * (t ? tw : 1)]; const F = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const [a, b] = F[i], [c, e] = F[(i + 1) % 4]; this.quad(P(a, 0, b), P(c, 0, e), P(c, 1, e), P(a, 1, b), col, glow); } this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), col, 0); }
  /** a hull from bow to stern: rows of [z, half width at the waterline, half width at the deck, deck height] */
  loft(rows, side, low, deck, wl = 0.5) { for (let i = 0; i < rows.length - 1; i++) { const [z0, a0, b0, h0] = rows[i], [z1, a1, b1, h1] = rows[i + 1]; for (const s of [-1, 1]) { const mid0 = [s * (a0 + (b0 - a0) * wl / h0), wl, z0], mid1 = [s * (a1 + (b1 - a1) * wl / h1), wl, z1], q = [[[s * a0, -0.6, z0], [s * a1, -0.6, z1], mid1, mid0, low], [mid0, mid1, [s * b1, h1, z1], [s * b0, h0, z0], side]]; for (const [a, b, c, d, col] of q) s > 0 ? this.quad(b, a, d, c, col) : this.quad(a, b, c, d, col); } this.quad([-b0, h0 - 0.05, z0], [-b1, h1 - 0.05, z1], [b1, h1 - 0.05, z1], [b0, h0 - 0.05, z0], deck); }
    const [z, a, b, h] = rows[rows.length - 1]; this.quad([-a, -0.6, z], [a, -0.6, z], [b, h, z], [-b, h, z], side); }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(this.g, 1)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
}
const bowed = (L, W, h0, h1, sharp = 0.28) => [[-L / 2, 0.02, 0.12, h0], [-L / 2 + L * sharp * 0.35, W * 0.2, W * 0.3, h0 - (h0 - h1) * 0.35], [-L / 2 + L * sharp, W * 0.42, W * 0.48, h1], [L * 0.2, W * 0.46, W / 2, h1], [L / 2, W * 0.4, W * 0.46, h1]];
function build(kind, mat, R) {
  const h = new Hull(), { L, W } = KIND[kind];
  if (kind === 0) { h.loft(bowed(L, W, 2.6, 1.7, 0.2), WHITE, ORANGE, GREY); h.box(0, 1.6, 1.5, 7, 2.5, 21, WHITE); h.box(0, 2.3, 1.5, 7.06, 1.25, 20, GLASS, 1); h.box(0, 4.1, 5, 6.6, 0.12, 14, GREY); for (const x of [-3.2, 3.2]) h.box(x, 4.2, 5, 0.06, 1, 13.8, WHITE); h.box(0, 4.1, -5.4, 4.6, 2.1, 4, WHITE); h.box(0, 4.9, -5.5, 4.66, 0.95, 4.05, GLASS, 0.6); h.box(0, 6.2, -5.4, 0.14, 2.4, 0.14, GREY); h.box(1.6, 4.2, 9.5, 1, 1.8, 1.4, ORANGE); for (let i = 0; i < 9; i++) h.box((i % 3) * 1.7 - 1.7, 4.2, 3 + (i / 3 | 0) * 2.4, 0.42, 1.2, 0.3, BOXC[i % 6]); }
  else if (kind === 1) { h.loft(bowed(L, W, 3, 1.7, 0.12), DARK, RED, GREY, 0.7); h.box(0, 1.6, -4, 7.6, 1.1, 60, [0.24, 0.30, 0.32]); for (let i = 0; i < 10; i++) h.box(0, 2.7, -31 + i * 6, 7.9, 0.14, 5.5, i % 2 ? [0.42, 0.46, 0.46] : [0.36, 0.40, 0.41]); h.box(0, 1.6, 34, 7.4, 2.2, 9, WHITE); h.box(0, 2.3, 34, 7.46, 0.8, 8, GLASS, 0.8); h.box(0, 3.8, 32.5, 4.4, 2.3, 3.6, WHITE); h.box(0, 4.6, 32.5, 4.46, 1, 3.66, GLASS, 0.5); h.box(0, 1.6, 40, 0.1, 3, 0.1, WHITE); h.box(0, 3.2, 39.4, 0.04, 0.9, 1.4, RED); }
  else if (kind === 2) { h.loft([[-L / 2, 0.1, 1.5, 15], [-L / 2 + 14, 6, 13, 13], [-L / 2 + 38, 15, 16, 11], [L * 0.3, 16, 16, 11], [L / 2, 11, 15.5, 11]], BLUE, RED, GREY, 2); for (let b = 0; b < 11; b++) { const z = -72 + b * 13.2 + (b > 8 ? 17 : 0); if (z > 92) continue; for (let c = 0; c < 11; c++) { const n = 2 + (R() * 4 | 0); for (let y = 0; y < n; y++) h.box((c - 5) * 2.6, 11.6 + y * 2.6, z, 2.44, 2.56, 12.2, BOXC[R() * 6 | 0]); } } h.box(0, 11, 54, 27, 24, 9, WHITE); for (let i = 0; i < 7; i++) h.box(0, 14 + i * 2.7, 54, 27.1, 0.9, 9.1, GLASS, 0.7); h.box(0, 32, 53, 33, 2.4, 6, WHITE); h.box(0, 32.7, 52.9, 33.1, 1.1, 6.1, GLASS, 0.6); h.box(0, 35, 57, 7, 8, 6, [0.1, 0.22, 0.4]); h.box(0, 11, -98, 0.5, 14, 0.5, WHITE); }
  else if (kind === 3) { h.loft(bowed(L, W, 1.5, 0.95, 0.3), [0.12, 0.26, 0.24], RED, WOOD, 0.3); h.box(0, 0.9, 1, 3.3, 0.7, 9, WHITE); h.box(0, 1.6, 1, 3.2, 0.85, 8.8, GLASS, 1); h.box(0, 2.42, 1, 3.6, 0.13, 9.6, WHITE); h.box(0, 0.9, -4.6, 1.8, 1.9, 1.8, WOOD); h.box(0, 1.8, -4.6, 1.86, 0.7, 1.86, GLASS, 0.4); h.box(0, 1, 6.7, 0.05, 1.8, 0.05, GREY); h.box(0, 2.2, 7.1, 0.03, 0.5, 0.8, RED); }
  else { h.loft(bowed(L, W, 0.95, 0.7, 0.42), WHITE, BLUE, WOOD, 0.22); h.box(0, 0.65, -0.4, 1.5, 0.4, 2.6, WHITE); h.box(0, 0.7, -0.7, 0.1, 10, 0.1, GREY); h.box(0, 1.55, 1.3, 0.09, 0.09, 4, GREY); const S = [0.93, 0.92, 0.87]; const m = [[0, 1.75, -0.6], [0.5, 1.75, 3.2], [0.12, 10.4, -0.6]], j = [[0, 1.2, -4], [0.45, 1.3, -0.8], [0.08, 9.2, -0.75]]; for (const [a, b, c] of [m, j]) { h.tri(a, b, c, S); h.tri(a, c, b, S); } for (const z of [1.4, 2.2]) h.box(0.35, 0.8, z, 0.4, 0.75, 0.35, BOXC[z > 2 ? 1 : 2]); }
  return h.mesh(mat);
}

/** a container ship lying at the quay */
export function moored(boats, k) { return build(2, boats.mat, rng(300 + k * 7)); }
export class Boats {
  constructor(city) {
    this.c = city; this.g = new THREE.Group(); city.group.add(this.g); this.l = []; this.uN = { value: 0 }; const R = rng(77);
    const M = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 }); M.onBeforeCompile = (sh) => { sh.uniforms.uLit = this.uN; sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float aG; varying float vG;\nvoid main() { vG = aG;'); sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uLit; varying float vG;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.78, 0.45) * vG * uLit;'); };
    // the wake: two foaming arms and churned water behind the stern
    const wt = canvasTex(128, 256, (g) => { g.clearRect(0, 0, 128, 256); for (let i = 0; i < 1500; i++) { const y = R() * 256, arm = R() < 0.6, k = y / 256, x = arm ? 64 + (R() < 0.5 ? -1 : 1) * (10 + k * 48 + (R() - 0.5) * 9) : 64 + (R() - 0.5) * (18 + k * 22), a = (1 - k) * (arm ? 0.5 : 0.38) * R(); g.fillStyle = `rgba(225,235,232,${a})`; g.fillRect(x, y, 1.5 + R() * 3, 1.5 + R() * 4); } }, false);
    const wm = new THREE.MeshLambertMaterial({ map: wt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    (city.head.boats || []).forEach(([kind, closed, P], r) => {
      const K = KIND[kind], D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = D[D.length - 1], lap = closed ? len : len * 2, n = Math.max(1, Math.round(lap / K.gap));
      for (let i = 0; i < n; i++) { let m = null; const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), wm); w.scale.set(K.W * 3, 1, K.L * 1.9 + 12); w.renderOrder = 2; w.visible = false; this.g.add(w); this.l.push({ kind, K, P, D, len, lap, closed, off: lap * (i + R() * 0.5) / n, w, m, seed: r * 31 + i, v: K.v * (0.88 + R() * 0.24) }); }
    });
  }
  _at(b, q, out) { const { P, D, len } = b; let d = q % b.lap, sg = 1; if (d < 0) d += b.lap; if (!b.closed && d > len) { d = b.lap - d; sg = -1; } let i = 0, j = P.length - 1; while (j - i > 1) { const k = i + j >> 1; if (D[k] <= d) i = k; else j = k; } const t = (d - D[i]) / (D[i + 1] - D[i] || 1), tx = P[i + 1][0] - P[i][0], ts = P[i + 1][1] - P[i][1], m = Math.hypot(tx, ts) || 1, side = b.closed ? 0 : b.K.W * 0.9; out.x = P[i][0] + tx * t + ts / m * side * sg; out.s = P[i][1] + ts * t - tx / m * side * sg; return out; }
  update(cam, night) {
    const c = this.c, x = cam.position.x, s = -cam.position.z, t = c.clock, A = this._a || (this._a = {}), B = this._b || (this._b = {}); this.uN.value = night * 1.6; let made = false; if ((this.k = ((this.k || 0) + 1) % 30) === 0) this.scan = 0; const reach = c.low ? 700 : 1500;
    for (const b of this.l) {
      const q = b.off + t * b.v; if (b.far > 0 && !(b.far -= 1)) b.far = 0; if (b.far) continue; this._at(b, q, A); const d = Math.hypot(A.x - x, A.s - s) - b.K.L; if (d > reach) { if (b.m) b.m.visible = false; b.w.visible = false; b.far = 60; continue; }
      if (!b.m) { if (made) continue; made = true; b.m = build(b.kind, this.mat, rng(b.seed + 5)); this.g.add(b.m); }
      // the heading is taken from a boat's length ahead and behind, so it swings round bends and turns in a wide arc
      this._at(b, q + b.K.L * 0.55 + 6, B); const hx = B.x, hs = B.s; this._at(b, q - b.K.L * 0.55 - 6, B); const psi = Math.atan2(hx - B.x, hs - B.s), y = c.net.H(A.x, A.s) - 2.2, z = b.seed; A.x = (hx + B.x) / 2; A.s = (hs + B.s) / 2;
      const roll = b.K.L < 40 ? 1 : 0.15; b.m.visible = true; b.m.position.set(A.x, y + 0.05 + Math.sin(t * 0.9 + z) * 0.08 * roll, -A.s); b.m.rotation.set(Math.sin(t * 0.7 + z) * 0.012 * roll, -psi, Math.sin(t * 0.8 + z * 2) * 0.02 * roll + (b.kind === 4 ? 0.13 : 0), 'YXZ'); b.m.castShadow = d < 250;
      b.w.visible = d < 700; const bk = b.K.L * 0.36; b.w.position.set(A.x - Math.sin(psi) * bk, y + 0.06, -(A.s - Math.cos(psi) * bk)); b.w.rotation.y = -psi;
    }
  }
}
