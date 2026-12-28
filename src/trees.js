// Trees everywhere in the game: two crossed cut-out pictures each, four broad-leaved kinds and a spruce.
import * as THREE from 'three';
import { canvasTex, rng } from './course.js';

const made = new Map();
export function treeTex(px) { let t = made.get(px); if (!t) made.set(px, (t = paint(px))); return t; }
function paint(px) {   // four broad-leaved trees and a pine, cut out
  return canvasTex(px * 5, px, (g, W, H) => { g.scale(px / 256, px / 256); const R = rng(7), fine = px > 256 ? 2.1 : 1, sz = px > 256 ? 0.62 : 1;
    for (let k = 0; k < 5; k++) { const cx = k * 256 + 128; g.fillStyle = '#4b3f33'; g.beginPath(); g.moveTo(cx - 7, 256); g.lineTo(cx - 4, 120); g.lineTo(cx + 4, 120); g.lineTo(cx + 7, 256); g.fill(); g.lineWidth = 4.5; g.strokeStyle = '#4b3f33'; for (const [y, a] of [[190, -60], [180, 52], [160, -34], [150, 40]]) { g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + a, y - 54); g.stroke(); }
      if (k === 4) { for (let y = 0; y < 15; y++) { const w = 10 + y * 6.2, yy = 6 + y * 14.6; for (let i = 0; i < 34 * fine; i++) { const v = R(), dx = (R() * 2 - 1) * w; g.fillStyle = `rgb(${34 + v * 30 | 0},${58 + v * 36 | 0},${40 + v * 20 | 0})`; g.fillRect(cx + dx, yy + Math.abs(dx) * 0.16 + R() * 15, 9 * sz, 5 * sz); } } continue; }
      const hue = [[78, 104, 52], [92, 114, 58], [68, 94, 52], [98, 112, 54]][k], bl = []; for (let i = 0; i < 34; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 80; bl.push([cx + Math.cos(a) * r * [1.1, 1, 1.16, 0.8][k], 100 + Math.sin(a) * r * [0.9, 1.05, 0.86, 1.1][k], 20 + R() * 16]); } bl.sort((a, b) => b[1] - a[1]);
      for (const [x, y, q] of bl) for (let i = 0; i < 80 * fine; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * q, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, l = 0.72 + 0.36 * (1 - (Y - y + q) / (2 * q)) + 0.18 * (1 - Y / 200) + (R() - 0.5) * 0.24; g.fillStyle = `rgb(${hue[0] * l | 0},${hue[1] * l | 0},${hue[2] * l | 0})`; g.beginPath(); g.ellipse(X, Y, 3.4 * sz, 2.4 * sz, a, 0, 7); g.fill(); } } }, false);
}

const crossed = (u0, y0, y1, w) => {   // turned a little, so no picture ever stands edge-on to a straight road
  const p = [], u = [], n = [], ix = []; for (let k = 0; k < 2; k++) { const a = 0.6 + k * Math.PI / 2, c = Math.cos(a) * w, s = Math.sin(a) * w, b = k * 4; p.push(-c, y0, -s, c, y0, s, c, y1, s, -c, y1, -s); u.push(u0, 0, u0 + 1, 0, u0 + 1, 1, u0, 1); for (let i = 0; i < 4; i++) n.push(0, 1, 0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
};
/** stand-ins for a unit sphere (crown at 0.62 of the height, scaled 0.4) and a unit cone (from 0.2 of the height, scaled 0.85) */
export const broadGeo = () => crossed(0, -1.55, 0.98, 1.32), spruceGeo = () => crossed(4, -0.235, 1, 1.75);
/** give a Lambert material the tree pictures; the kind follows from where the tree stands, the instance colour only shades it */
export function treeLook(m) {
  m.map = treeTex(globalThis.matchMedia?.('(pointer: coarse)').matches ? 256 : 512); m.alphaTest = 0.45; m.side = THREE.DoubleSide; m.flatShading = false; const f = m.onBeforeCompile, k = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => { f.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2((uv.x + (uv.x > 3.5 ? 0.0 : floor(fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.11) * 4.0))) / 5.0, uv.y);')
      .replace('#include <color_vertex>', '#include <color_vertex>\n #ifdef USE_INSTANCING_COLOR\n vColor = vec3(0.8 + 0.8 * dot(vColor, vec3(0.333)));\n #endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  m.customProgramCacheKey = () => k() + 'tree'; return m;
}
