// Villages (Dörfer) along the Landstraße: plastered and half-timbered houses
// with tiled gable roofs, a church, street lamps and hedges. Facades are drawn
// on canvases (windows with frames and shutters, doors, timber framing) so a
// house is a handful of merged meshes, not hundreds of little boxes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const FONT = '"DIN Alternate","Bahnschrift","DIN Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function plaster(g, w, h, col) {
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)'; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  const gr = g.createLinearGradient(0, h * 0.85, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,35,30,0.35)'); g.fillStyle = gr; g.fillRect(0, h * 0.85, w, h * 0.15);   // splash zone
}
// one window with frame, cross bars, sill and optional shutters; px per metre = k
function window_(g, x, y, ww, wh, shutter, frame = '#f4f2ec') {
  if (shutter) { g.fillStyle = shutter; g.fillRect(x - ww * 0.48, y, ww * 0.45, wh); g.fillRect(x + ww * 1.03, y, ww * 0.45, wh);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(x - ww * 0.48, y + wh * k / 6); g.lineTo(x - ww * 0.03, y + wh * k / 6); g.moveTo(x + ww * 1.03, y + wh * k / 6); g.lineTo(x + ww * 1.48, y + wh * k / 6); g.stroke(); } }
  g.fillStyle = frame; g.fillRect(x - 2, y - 2, ww + 4, wh + 4);
  const gr = g.createLinearGradient(x, y, x + ww, y + wh); gr.addColorStop(0, '#3a4a5a'); gr.addColorStop(0.5, '#1c2530'); gr.addColorStop(1, '#2c3a48'); g.fillStyle = gr; g.fillRect(x, y, ww, wh);
  g.fillStyle = frame; g.fillRect(x + ww / 2 - 1, y, 2, wh); g.fillRect(x, y + wh * 0.38 - 1, ww, 2);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 3, y + 3, ww * 0.18, wh * 0.3);
  g.fillStyle = '#d8d2c4'; g.fillRect(x - 4, y + wh + 1, ww + 8, 4);   // sill
}
// a facade: `floors` rows of windows, optionally a door, optionally timber framing (Fachwerk)
function facade(wallCol, wM, hM, floors, opts = {}) {
  const k = 30, W = Math.round(wM * k), H = Math.round(hM * k);   // 30 px per metre: sharp enough, light on phone memory
  return canvasTex(W, H, (g) => {
    plaster(g, W, H, wallCol);
    if (opts.fachwerk) { g.fillStyle = opts.timber || '#4a2e1c'; const bw = 0.22 * k;
      for (let f = 0; f <= floors; f++) g.fillRect(0, H - (f * hM / floors) * k - (f ? bw / 2 : bw), W, bw);   // sills and plates
      const n = Math.max(2, Math.round(wM / 1.6)); for (let i = 0; i <= n; i++) g.fillRect(i * W / n - bw / 2, 0, bw, H);   // posts
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) if ((i + f) % 2 === 0) { const x0 = i * W / n, x1 = (i + 1) * W / n, y0 = H - (f + 1) * H / floors, y1 = H - f * H / floors;
        g.save(); g.lineWidth = bw * 0.8; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y0); if (Math.random() < 0.5) { g.moveTo(x1, y1); g.lineTo(x0, y0); } g.stroke(); g.restore(); } }
    const cols = Math.max(1, Math.round(wM / 2.6)), ww = 0.95 * k, wh = 1.25 * k;
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
      const cx = (i + 0.5) * W / cols, y = H - (f + 1) * H / floors + (H / floors - wh) * 0.45;
      if (opts.door && f === 0 && i === opts.door) {   // door with a little canopy
        const dw = 1.0 * k, dh = 2.1 * k; g.fillStyle = '#5a3a24'; g.fillRect(cx - dw / 2, H - dh, dw, dh); g.fillStyle = '#3a2416'; g.fillRect(cx - dw / 2 + 6, H - dh + 6, dw - 12, dh - 12);
        g.fillStyle = '#c9a24a'; g.fillRect(cx + dw * 0.28, H - dh * 0.5, 6, 6); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(cx - dw * 0.7, H - dh - 12, dw * 1.4, 10); continue; }
      window_(g, cx - ww / 2, y, ww, wh, opts.shutter, opts.frame);
      if (opts.flowers && f === 0) { g.fillStyle = '#6a3a22'; g.fillRect(cx - ww / 2 - 4, y + wh + 6, ww + 8, 10); for (let q = 0; q < 8; q++) { g.fillStyle = pick(['#e0303a', '#f05a8a', '#ffd23a', '#e8e8e8']); g.beginPath(); g.arc(cx - ww / 2 + q * ww / 7, y + wh + 4, 4, 0, 7); g.fill(); } }
    }
  });
}
function roofTex(col) {
  return canvasTex(256, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, y + 13, w, 3); for (let x = (y / 16) % 2 ? 0 : 10; x < w; x += 20) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, y, 2, 14); g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(x + 2, y, 18, 13); } } });
}


// town house front: a shop on the ground floor (big windows, sign band, door), rows of windows above
const SHOPS = [['BÄCKEREI', '#7a4a1e'], ['METZGEREI', '#9a1e1e'], ['APOTHEKE', '#1e7a3a'], ['CAFÉ', '#3a2a1e'], ['EISCAFÉ', '#1e5a8a'], ['BUCHHANDLUNG', '#2a3a5a'], ['BLUMEN', '#3a7a2a'], ['FRISEUR', '#222'], ['GASTHAUS ZUR LINDE', '#4a2a14'], ['OPTIK', '#333a44'], ['SCHUHE', '#5a2a4a'], ['GETRÄNKE', '#1e4a7a'], ['ZEITSCHRIFTEN', '#7a1e1e'], ['BANK', '#1e3a6a'], ['MODE', '#111'], ['KONDITOREI', '#8a3a5a']];
function townFront(wall, wM, gH, uH, floors, shop, o = {}) {
  const k = 30, W = Math.round(wM * k), H = Math.round((gH + uH * floors) * k), G = gH * k;
  return canvasTex(W, H, (g) => {
    plaster(g, W, H, wall);
    if (o.fachwerk) { g.fillStyle = o.timber || '#4a2e1c'; const bw = 0.22 * k, n = Math.max(2, Math.round(wM / 1.6));
      for (let f = 0; f <= floors; f++) g.fillRect(0, H - G - f * uH * k - bw / 2, W, bw);
      for (let i = 0; i <= n; i++) g.fillRect(i * W / n - bw / 2, 0, bw, H - G);
      g.lineWidth = bw * 0.8; g.strokeStyle = g.fillStyle; for (let f = 0; f < floors; f++) for (let i = 0; i < n; i += 2) { const y1 = H - G - f * uH * k, y0 = y1 - uH * k; g.beginPath(); g.moveTo(i * W / n, y1); g.lineTo((i + 1) * W / n, y0); g.stroke(); } }
    else { g.fillStyle = 'rgba(0,0,0,0.07)'; for (let f = 1; f <= floors; f++) g.fillRect(0, H - G - f * uH * k + 2, W, 6); }   // cornice lines
    const cols = Math.max(2, Math.round(wM / 2.4)), ww = 0.9 * k, wh = 1.35 * k;
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) { const cx = (i + 0.5) * W / cols, y = H - G - (f + 1) * uH * k + (uH * k - wh) * 0.5; window_(g, cx - ww / 2, y, ww, wh, o.shutter, o.frame);
      if (o.flowers && f === 0) { for (let q = 0; q < 7; q++) { g.fillStyle = pick(['#e0303a', '#f05a8a', '#ffd23a', '#e8e8e8']); g.beginPath(); g.arc(cx - ww / 2 + q * ww / 6, y + wh + 3, 4, 0, 7); g.fill(); } } }
    // ground floor
    g.fillStyle = o.base || '#d8d0c0'; g.fillRect(0, H - G, W, G);
    if (shop) {
      g.fillStyle = shop[1]; g.fillRect(6, H - G + 6, W - 12, 0.62 * k);                 // sign band
      g.fillStyle = '#fff'; g.font = `bold ${0.42 * k}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shop[0], W / 2, H - G + 6 + 0.31 * k, W - 30);
      if (shop[0] === 'APOTHEKE') { g.fillStyle = '#2ea44a'; g.fillRect(14, H - G + 10, 0.5 * k, 0.5 * k); g.fillStyle = '#fff'; g.fillRect(14 + 0.19 * k, H - G + 13, 0.12 * k, 0.44 * k); g.fillRect(17, H - G + 10 + 0.19 * k, 0.44 * k, 0.12 * k); }
      const top = H - G + 0.85 * k, dw = 1.1 * k, door = W * (o.doorL ? 0.18 : 0.82);
      g.fillStyle = '#3a3a3a'; g.fillRect(10, top, W - 20, H - top - 6);                   // shop window frames
      const gr = g.createLinearGradient(0, top, 0, H); gr.addColorStop(0, '#4a5a68'); gr.addColorStop(0.6, '#26303a'); gr.addColorStop(1, '#3a4652'); g.fillStyle = gr;
      const segs = Math.max(2, Math.round(wM / 2.2)); for (let i = 0; i < segs; i++) { const x0 = 14 + i * (W - 28) / segs, x1 = 14 + (i + 1) * (W - 28) / segs - 4; if (door > x0 && door < x1 + 4) continue; g.fillRect(x0, top + 4, x1 - x0, H - top - 0.45 * k); }
      g.fillStyle = 'rgba(255,240,200,0.18)'; g.fillRect(14, top + 4, W - 28, (H - top) * 0.25);                               // lit interior
      for (let q = 0; q < 10; q++) { g.fillStyle = pick(['#c9a24a', '#e0d0b0', '#a0603a', '#e85a5a', '#5a8ac8', '#f2f2f2']); g.fillRect(16 + Math.random() * (W - 40), H - 0.75 * k + Math.random() * 10, 8 + Math.random() * 14, 6 + Math.random() * 10); }   // goods on display
      g.fillStyle = '#5a3a24'; g.fillRect(door - dw / 2, H - 2.2 * k, dw, 2.2 * k - 6); g.fillStyle = 'rgba(160,200,230,0.35)'; g.fillRect(door - dw / 2 + 6, H - 2.1 * k, dw - 12, 1.2 * k);
    } else {
      const cols0 = Math.max(2, Math.round(wM / 2.6)); for (let i = 0; i < cols0; i++) { const cx = (i + 0.5) * W / cols0; if (i === 1) { g.fillStyle = '#5a3a24'; g.fillRect(cx - 0.5 * k, H - 2.2 * k, 1.0 * k, 2.2 * k); continue; } window_(g, cx - ww / 2, H - G + (G - wh) * 0.45, ww, wh, null, o.frame); }
    }
  });
}
function awningTex(a, b) { return canvasTex(128, 64, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? a : b; g.fillRect(x, 0, 16, h); } g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, h - 10, w, 10); }); }
const AWNINGS = [['#b0242a', '#f2eee4'], ['#1e5a3a', '#f2eee4'], ['#24407a', '#e8e4da'], ['#c87a1e', '#f4ead0'], ['#5a2a4a', '#efe4e8']];
const TOWN_WALLS = ['#e8d6b0', '#d9c2a0', '#f0e6d2', '#c9d6dc', '#e6c4b0', '#f2dca8', '#d8dcc0', '#ead2c8', '#c8b49a', '#f4f0e6'];


const WALLS = ['#f2ead8', '#efe3c4', '#f6f1e6', '#e9d9b8', '#dfe6e8', '#f0dcc8', '#e8e0d0', '#f3e7b8'];
const ROOFS = ['#8c3a24', '#7a2e1c', '#a24a2a', '#4a4c52', '#5a2a1e'];
const SHUTTERS = [null, null, '#3e5a3a', '#6a4a2a', '#3a4a6a', '#7a2a24'];


// relief on a flat facade, so a house is not just a painted box: sills under the windows, a lintel over
// them, ledges between floors, corner stones and a cornice under the roof. `wins` lists window centres
// (x, bottom y) in metres on the front face (local z = +d/2); everything is baked with the house.
const RELIEF = {};
function trimMat(col) { const k = col; return RELIEF[k] || (RELIEF[k] = new THREE.MeshStandardMaterial({ color: new THREE.Color(col), roughness: 0.85 })); }
function relief(g, { w, d, y0, h, wins, ww = 0.95, wh = 1.3, floorsY = [], trim = '#e8e2d4', corners = true, cornice = true, sides = false }) {
  const m = trimMat(trim), z = d / 2, add = (bw, bh, bd, x, y, zz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); o.position.set(x, y, zz); g.add(o); };
  for (const [x, yb] of wins) { add(ww + 0.24, 0.09, 0.22, x, y0 + yb - 0.05, z + 0.1); add(ww + 0.16, 0.14, 0.1, x, y0 + yb + wh + 0.09, z + 0.05); }
  for (const y of floorsY) add(w + 0.06, 0.16, 0.16, 0, y0 + y, z + 0.07);
  if (corners) for (const sx of [-1, 1]) { for (let y = 0.4; y < h - 0.3; y += 0.7) add(0.36 + (Math.round(y / 0.7) % 2) * 0.18, 0.32, 0.08, sx * (w / 2 - 0.15), y0 + y, z + 0.03);   // quoins, alternating long and short
    if (sides) for (let y = 0.4; y < h - 0.3; y += 0.7) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.36 + (Math.round(y / 0.7) % 2) * 0.18), m); o.position.set(sx * (w / 2 + 0.03), y0 + y, z - 0.15); g.add(o); } }
  if (cornice) { add(w + 0.3, 0.22, 0.34, 0, y0 + h - 0.12, z + 0.12); add(w + 0.16, 0.14, 0.2, 0, y0 + h - 0.32, z + 0.06); }
}
// night: a second texture with only the window glass, some of it lit warm (found from the glass colours of
// the painted facade, in blocks the size of a window so whole windows switch on and off together)
const NIGHT = { mats: [], neon: [], lamps: [] };
function litTex(tex) {
  const src = tex.image, W = src.width, H = src.height, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), a = src.getContext('2d').getImageData(0, 0, W, H), d = a.data, o = g.createImageData(W, H), q = o.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y * W + x) * 4, r = d[k], gg = d[k + 1], b = d[k + 2];
    if (b > r + 6 && b < 130 && gg < 120 && b - gg < 24) {   // glass (not the blue shutters)
      const cell = (((x / 26) | 0) * 73856093) ^ (((y / 36) | 0) * 19349663), on = ((cell >>> 3) % 100) < 58, warm = ((cell >>> 9) % 3);
      if (on) { q[k] = 255; q[k + 1] = warm === 0 ? 214 : warm === 1 ? 190 : 232; q[k + 2] = warm === 0 ? 140 : warm === 1 ? 110 : 200; }
    }
    q[k + 3] = 255;
  }
  g.putImageData(o, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function nightify(mat) { if (!mat.map) return mat; mat.emissiveMap = litTex(mat.map); mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 0; NIGHT.mats.push(mat); NIGHT.n = undefined; return mat; }
/** called every frame with the sky's night factor (0 by day, 1 at night) */
export function setNight(n) {
  if (NIGHT.n !== undefined && Math.abs(NIGHT.n - n) < 0.01) return; NIGHT.n = n;
  for (const m of NIGHT.mats) m.emissiveIntensity = n * 1.15;
  for (const m of NIGHT.lamps) m.emissiveIntensity = 0.3 + n * 3.2;
}
// lets the light catch the painted windows and frames as if they were set into the wall
function bumpy(mat, k = 0.035) { if (mat.map) { mat.bumpMap = mat.map; mat.bumpScale = k; } return nightify(mat); }

// roof: a gable prism with an overhang; caps (gable walls) get the wall material, slopes the tiles
function gableRoof(w, d, h, wallMat, roofMat, over = 0.5) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - over, -0.05); sh.lineTo(w / 2 + over, -0.05); sh.lineTo(0, h); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d + over * 2, bevelEnabled: false }); geo.translate(0, 0, -(d + over * 2) / 2);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.25, uv.getY(i) * 0.25);
  return new THREE.Mesh(geo, [wallMat, roofMat]);
}
// merge a group's meshes by material (handles multi-material meshes)
export function bake(group) {
  group.updateMatrixWorld(true); const by = new Map();
  group.traverse((o) => { if (!o.isMesh || o.userData.far) return; const mats = Array.isArray(o.material) ? o.material : [o.material];
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (mats.length === 1 || !g.groups.length) { const m = mats[0]; if (!by.has(m)) by.set(m, []); by.get(m).push(g); return; }
    for (const gr of g.groups) { const m = mats[gr.materialIndex]; const part = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; part.setAttribute(k, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize)); }
      if (!by.has(m)) by.set(m, []); by.get(m).push(part); } });
  const out = new THREE.Group(); for (const [m, list] of by) out.add(new THREE.Mesh(mergeGeometries(list, false), m)); return out;
}

// Far versions: a baked building is several meshes (one per material). Past FAR.d metres it is drawn as one
// mesh with one material: its painted faces are packed into a small texture atlas (one per building
// template, shared by every copy), plain faces get a colour swatch, and the lit windows get the same
// layout in a night atlas. It looks the same from afar and costs one draw call instead of eight.
export const FAR = { d: 220 };
const avgCache = new WeakMap();
function avgOf(img) {
  if (!img) return null; if (avgCache.has(img)) return avgCache.get(img);
  const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); let out = null;
  try { g.drawImage(img, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0;
    for (let k = 0; k < d.length; k += 4) { r += d[k]; gg += d[k + 1]; b += d[k + 2]; }
    const n = d.length / 4 * 255; out = new THREE.Color().setRGB(r / n, gg / n, b / n, THREE.SRGBColorSpace); } catch (e) { out = null; }
  avgCache.set(img, out); return out;
}
let snowU = null;
function snowUniform(snowy) {   // borrow the scene's snow uniform from the snowy() helper
  if (snowU) return snowU;
  const probe = snowy(new THREE.MeshStandardMaterial(), 1), sh = { uniforms: {}, fragmentShader: 'void main() {#include <color_fragment>', vertexShader: '' };
  try { probe.onBeforeCompile(sh); } catch (e) { /* no snow */ }
  return (snowU = sh.uniforms.uSnow || { value: 0 });
}
class FarLOD extends THREE.LOD {
  update(camera) { if (this.levels.length > 1) this.levels[1].distance = FAR.d * (this.userData.big ? 1.6 : 1); super.update(camera); }
}
/** wrap a baked building (from bake()) so it is drawn as one mesh when far away */
export function farLOD(baked, snowy, big = false) {
  const parts = [], keep = [];
  for (const o of baked.children) { if (!o.isMesh) continue; const m = o.material;
    if (m.transparent || NIGHT.lamps.includes(m) || NIGHT.neon.includes(m)) { keep.push(o); continue; }
    const uv = o.geometry.attributes.uv; let inside = !!(m.map && uv);
    if (inside) for (let k = 0; k < uv.count * 2; k++) { const v = uv.array[k]; if (v < -0.002 || v > 1.002) { inside = false; break; } }
    parts.push({ o, m, tex: inside ? m.map.image : null }); }
  if (!parts.length) return baked;
  // atlas layout: one square cell per painted material, the last cell holds the colour swatches
  const imgs = [...new Set(parts.filter((p) => p.tex).map((p) => p.tex))], A = 512, cols = Math.ceil(Math.sqrt(imgs.length + 1)), cell = Math.floor(A / cols), pad = 3;
  const day = document.createElement('canvas'), night = document.createElement('canvas'); day.width = day.height = night.width = night.height = A;
  const gd = day.getContext('2d'), gn = night.getContext('2d'); gn.fillStyle = '#000'; gn.fillRect(0, 0, A, A);
  const slot = new Map(); imgs.forEach((img, k) => { const x = (k % cols) * cell, y = Math.floor(k / cols) * cell; slot.set(img, [x, y]);
    gd.drawImage(img, x, y, cell, cell);
    const lit = parts.find((p) => p.tex === img && p.m.emissiveMap)?.m.emissiveMap.image; if (lit) gn.drawImage(lit, x, y, cell, cell); });
  const sk = imgs.length, sx0 = (sk % cols) * cell, sy0 = Math.floor(sk / cols) * cell, SW = 8, sPer = Math.floor(cell / SW); let sw = 0;
  const geos = [];
  for (const { o, m, tex } of parts) {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    const n = g.attributes.position.count; let uv = g.attributes.uv; if (!uv) { uv = new THREE.BufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('uv', uv); }
    if (tex) { const [x, y] = slot.get(tex); for (let k = 0; k < n; k++) uv.setXY(k, (x + pad + uv.getX(k) * (cell - 2 * pad)) / A, 1 - (y + pad + (1 - uv.getY(k)) * (cell - 2 * pad)) / A); }
    else { const c = (m.color ? m.color.clone() : new THREE.Color(1, 1, 1)), a = m.map ? avgOf(m.map.image) : null; if (a) c.multiply(a);
      const x = sx0 + (sw % sPer) * SW, y = sy0 + Math.floor(sw / sPer) * SW; sw++;
      gd.fillStyle = '#' + c.getHexString(THREE.SRGBColorSpace); gd.fillRect(x, y, SW, SW);
      for (let k = 0; k < n; k++) uv.setXY(k, (x + SW / 2) / A, 1 - (y + SW / 2) / A); }
    const key = m.customProgramCacheKey ? String(m.customProgramCacheKey()) : '', sn = key.startsWith('snow') ? parseFloat(key.slice(4)) || 0 : 0;
    g.setAttribute('snowk', new THREE.BufferAttribute(new Float32Array(n).fill(sn), 1)); geos.push(g); }
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const fm = new THREE.MeshStandardMaterial({ map: tex(day), emissiveMap: tex(night), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.88 });
  NIGHT.mats.push(fm); NIGHT.n = undefined;
  const uSnow = snowUniform(snowy);
  fm.onBeforeCompile = (sh) => { sh.uniforms.uSnow = uSnow;
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float snowk;\nvarying float vSnowK;\nvoid main() {\n\tvSnowK = snowk;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uSnow;\nvarying float vSnowK;\nvoid main() {')
      .replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), uSnow * vSnowK);'); };
  fm.customProgramCacheKey = () => 'farhouse';
  const far = new THREE.Group(), mesh = new THREE.Mesh(mergeGeometries(geos, false), fm); geos.forEach((g) => g.dispose());
  mesh.userData.far = true; far.add(mesh);
  for (const o of keep) { const k = new THREE.Mesh(o.geometry, o.material); k.userData.far = true; far.add(k); }
  const lod = new FarLOD(); lod.userData = { ...baked.userData, big }; lod.addLevel(baked, 0); lod.addLevel(far, FAR.d, 0.08);
  return lod;
}

export class Village {
  constructor(snowy) {
    this.snowy = snowy;
    this.roofMats = ROOFS.map((c) => snowy(new THREE.MeshStandardMaterial({ map: roofTex(c), roughness: 0.8 }), 0.95));
    this.templates = []; for (let i = 0; i < 10; i++) this.templates.push(farLOD(this._house(i), snowy));
    this.church = farLOD(this._church(), snowy, true);
    this.F = this._furniture();
  }

  _house(i) {
    const g = new THREE.Group(), fach = i % 4 === 1, floors = i % 5 === 3 ? 1 : 2, w = fach ? rand(9, 12) : rand(9, 13), d = rand(8, 10.5), h = floors * 2.9 + 0.3;
    const wall = fach ? '#f4efe4' : WALLS[i % WALLS.length], shutter = fach ? null : SHUTTERS[i % SHUTTERS.length];
    const front = new THREE.MeshStandardMaterial({ map: facade(wall, w, h, floors, { door: Math.min(1, Math.round(w / 2.6) - 1), shutter, fachwerk: fach, flowers: i % 3 === 0 }), roughness: 0.9 });
    const back = new THREE.MeshStandardMaterial({ map: facade(wall, w, h, floors, { shutter, fachwerk: fach }), roughness: 0.9 });
    const side = new THREE.MeshStandardMaterial({ map: facade(wall, d, h, floors, { shutter, fachwerk: fach }), roughness: 0.9 });
    const gableWall = new THREE.MeshStandardMaterial({ color: fach ? 0xf0ebe0 : new THREE.Color(wall), roughness: 0.9 });
    const roof = this.roofMats[i % this.roofMats.length], base = new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.95 });
    bumpy(front); bumpy(back); bumpy(side);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, base, base, front, back]); body.position.y = h / 2 + 0.25; g.add(body);
    if (!fach) { const cols = Math.max(1, Math.round(w / 2.6)), fh = h / floors, wins = [], door = Math.min(1, Math.round(w / 2.6) - 1);
      for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) if (!(f === 0 && c === door)) wins.push([(c + 0.5) * w / cols - w / 2, (f + 1) * fh - (fh - 1.25) * 0.45 - 1.25]);
      relief(g, { w, d, y0: 0.25, h, wins, wh: 1.25, floorsY: floors > 1 ? [fh] : [], trim: i % 2 ? '#ebe5d8' : '#d8cfbe', cornice: false }); }
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 2.35, d + 0.1), base); plinth.position.y = -0.83; g.add(plinth);
    const rh = fach ? rand(4.5, 5.5) : rand(3.6, 5), r = gableRoof(d, w, rh, gableWall, roof, 0.55); r.rotation.y = Math.PI / 2; r.position.y = h + 0.25; g.add(r);
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6), new THREE.MeshStandardMaterial({ color: 0x9a4a32, roughness: 0.9 })); chim.position.set(w * 0.22, h + rh * 0.7, d * 0.12); g.add(chim);
    if (i % 3 === 0) { const dorm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.4), front); dorm.position.set(-w * 0.15, h + rh * 0.35, d / 2 - 0.9); g.add(dorm);
      const dr = gableRoof(1.6, 1.4, 0.8, gableWall, roof, 0.2); dr.position.set(-w * 0.15, h + rh * 0.35 + 0.65, d / 2 - 0.9); g.add(dr); }
    if (i % 2 === 0) {   // garage beside it
      const gm = new THREE.MeshStandardMaterial({ map: canvasTex(144, 120, (q, W2, H2) => { plaster(q, W2, H2, wall); q.fillStyle = '#c8c4bc'; q.fillRect(14, 30, W2 - 28, H2 - 30); q.strokeStyle = 'rgba(0,0,0,0.25)'; for (let y = 38; y < H2; y += 10) { q.beginPath(); q.moveTo(14, y); q.lineTo(W2 - 14, y); q.stroke(); } }), roughness: 0.9 });
      const gb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 6), [gableWall, gableWall, base, base, gm, gableWall]); gb.position.set(w / 2 + 2.2, 1.3, 0.8); g.add(gb);
      const gr2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.18, 6.3), base); gr2.position.set(w / 2 + 2.2, 2.68, 0.8); g.add(gr2); }
    const b = bake(g); b.userData.w = w + (i % 2 === 0 ? 4 : 0); b.userData.d = d; b.userData.dx = i % 2 === 0 ? 2 : 0; return b;
  }

  _church() {
    const g = new THREE.Group(), wall = '#f3ede0', wm = new THREE.MeshStandardMaterial({ color: 0xf3ede0, roughness: 0.9 });
    const side = new THREE.MeshStandardMaterial({ map: canvasTex(720, 360, (q, W, H) => { plaster(q, W, H, wall); for (let i = 0; i < 5; i++) { const x = 60 + i * 140; q.fillStyle = '#e2dccd'; q.fillRect(x - 6, 80, 64, 200); q.fillStyle = '#2a3440'; q.beginPath(); q.moveTo(x, 270); q.lineTo(x, 130); q.arc(x + 26, 130, 26, Math.PI, 0); q.lineTo(x + 52, 270); q.fill(); } }), roughness: 0.9 });
    const front = new THREE.MeshStandardMaterial({ map: canvasTex(400, 360, (q, W, H) => { plaster(q, W, H, wall); q.fillStyle = '#5a3a24'; q.beginPath(); q.moveTo(160, H); q.lineTo(160, 220); q.arc(200, 220, 40, Math.PI, 0); q.lineTo(240, H); q.fill(); q.fillStyle = '#2a3440'; q.beginPath(); q.arc(200, 110, 44, 0, 7); q.fill(); }), roughness: 0.9 });
    const roof = this.roofMats[0], base = new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.95 });
    const nave = new THREE.Mesh(new THREE.BoxGeometry(11, 8, 22), [side, side, base, base, front, front]); nave.position.y = 4; g.add(nave);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.2, 3, 22.2), base); plinth.position.y = -1.4; g.add(plinth); const tp = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3, 5.2), base); tp.position.set(0, -1.4, 13); g.add(tp);
    const nr = gableRoof(11, 22, 6, wm, roof, 0.5); nr.position.y = 8; g.add(nr);
    // tower with a clock and an onion dome, Bavarian style
    const tw = new THREE.MeshStandardMaterial({ map: canvasTex(240, 720, (q, W, H) => { plaster(q, W, H, wall); q.fillStyle = '#fff'; q.beginPath(); q.arc(W / 2, 120, 60, 0, 7); q.fill(); q.strokeStyle = '#222'; q.lineWidth = 6; q.stroke();
      q.lineWidth = 8; q.beginPath(); q.moveTo(W / 2, 120); q.lineTo(W / 2, 78); q.moveTo(W / 2, 120); q.lineTo(W / 2 + 32, 132); q.stroke(); q.fillStyle = '#2a3440'; q.fillRect(W / 2 - 26, 230, 52, 90); q.fillRect(W / 2 - 18, 420, 36, 60); }), roughness: 0.9 });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(5, 22, 5), tw); tower.position.set(0, 11, 13); g.add(tower);
    const copper = this.snowy(new THREE.MeshStandardMaterial({ color: 0x3f8a6a, roughness: 0.55, metalness: 0.35 }), 0.8);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 1.2, 8), copper); neck.position.set(0, 22.6, 13); g.add(neck);
    const onion = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 10), copper); onion.scale.y = 1.15; onion.position.set(0, 25.2, 13); g.add(onion);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.5, 10), copper); spire.position.set(0, 29.2, 13); g.add(spire);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.6, 0.15), new THREE.MeshStandardMaterial({ color: 0xd4a830, metalness: 0.9, roughness: 0.3 })); cross.position.set(0, 32.2, 13); g.add(cross);
    const arm = cross.clone(); arm.scale.set(5, 0.12, 1); arm.position.y = 32.5; g.add(arm);
    return bake(g);
  }


  // narrow 3-4 storey town houses, gable or eaves to the street, shops below; front at local +z
  _townHouse(i) {
    const g = new THREE.Group(), floors = 2 + (i % 3 === 0 ? 2 : 1), w = rand(7.5, 10.5), d = 11, gH = 3.7, uH = 2.95, h = gH + uH * floors;
    const wall = TOWN_WALLS[i % TOWN_WALLS.length], fach = i % 5 === 2, gableFront = i % 2 === 0, shop = i % 7 === 6 ? null : SHOPS[i % SHOPS.length];
    const front = new THREE.MeshStandardMaterial({ map: townFront(fach ? '#f4efe4' : wall, w, gH, uH, floors, shop, { fachwerk: fach, shutter: fach ? null : SHUTTERS[(i + 2) % SHUTTERS.length], flowers: i % 3 === 1, doorL: i % 2, base: fach ? '#c8bca8' : pick(['#d8d0c0', '#b8b0a4', '#c4a88a', '#9a948a']) }), roughness: 0.9 });
    const wm = new THREE.MeshStandardMaterial({ color: new THREE.Color(fach ? '#f0ebe0' : wall), roughness: 0.92 });
    const backM = new THREE.MeshStandardMaterial({ map: facade(fach ? '#f4efe4' : wall, w, h, floors + 1, { fachwerk: fach }), roughness: 0.9 });
    const base = new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.95 }), roof = this.roofMats[(i + 1) % this.roofMats.length];
    bumpy(front); bumpy(backM);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [wm, wm, base, base, front, backM]); body.position.y = h / 2 + 0.15; g.add(body);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 2.3, d + 0.05), base); plinth.position.y = -0.98; g.add(plinth);
    { const cols = Math.max(2, Math.round(w / 2.4)), wins = [], erker = i % 4 === 3 && floors >= 2; for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) wins.push([(c + 0.5) * w / cols - w / 2, gH + f * uH + (uH - 1.35) * 0.5]);
      if (!fach) relief(g, { w, d, y0: 0.15, h, wins: erker ? wins.filter(([x]) => Math.abs(x) > 1.4) : wins, ww: 0.9, wh: 1.35, floorsY: [gH, ...Array.from({ length: floors - 1 }, (_, f) => gH + (f + 1) * uH)], trim: i % 3 ? '#efe9dc' : '#cfc4ae', cornice: !gableFront });
      if (erker) {   // an oriel: a bay window over two floors, with its own little roof
        const ew = 2.6, eh = uH * 2 - 0.3, ey = gH + 0.4 + eh / 2 + 0.15, em = new THREE.MeshStandardMaterial({ map: canvasTex(80, 120, (q, W, H) => { plaster(q, W, H, fach ? '#f4efe4' : wall); window_(q, 14, 14, W - 28, H * 0.36, null); window_(q, 14, H * 0.55, W - 28, H * 0.36, null); }), roughness: 0.85 });
        const ek = new THREE.Mesh(new THREE.BoxGeometry(ew, eh, 0.9), [em, em, base, base, em, em]); ek.position.set(0, ey, d / 2 + 0.45); g.add(ek);
        const er = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1.0, 0.7, 4, 1), roof); er.rotation.y = Math.PI / 4; er.scale.set(ew / 1.4, 1, 0.9 / 1.4); er.position.set(0, ey + eh / 2 + 0.35, d / 2 + 0.45); g.add(er);
        const eb = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.05, 0.6, 4, 1), base); eb.rotation.y = Math.PI / 4; eb.scale.set(ew / 1.4, 1, 0.9 / 1.4); eb.position.set(0, ey - eh / 2 - 0.3, d / 2 + 0.45); g.add(eb); } }
    if (gableFront) {   // Giebelhaus: the gable faces the street, with an attic window
      const rh = w * rand(0.55, 0.75), r = gableRoof(w, d, rh, wm, roof, 0.35); r.position.y = h + 0.15; g.add(r);
      const aw = new THREE.MeshStandardMaterial({ map: canvasTex(60, 80, (q, W, H) => { window_(q, 8, 8, W - 16, H - 20, null); }), roughness: 0.6 });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.35), aw); win.position.set(0, h + 0.15 + rh * 0.32, d / 2 + 0.36); g.add(win);
      if (i % 4 === 0) { const st = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.25, 0.3), base); st.position.set(0, h + 0.15, d / 2 + 0.1); g.add(st); }
    } else {
      const rh = rand(3.4, 4.6), r = gableRoof(d, w, rh, wm, roof, 0.45); r.rotation.y = Math.PI / 2; r.position.y = h + 0.15; g.add(r);
      for (const dx of w > 9 ? [-w * 0.25, w * 0.25] : [0]) { const dorm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.4), wm); dorm.position.set(dx, h + rh * 0.3, d / 2 - 0.9); g.add(dorm);
        const dw = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x26303a, roughness: 0.3 })); dw.position.set(dx, h + rh * 0.3, d / 2 - 0.19); g.add(dw);
        const dr = gableRoof(1.5, 1.4, 0.75, wm, roof, 0.2); dr.position.set(dx, h + rh * 0.3 + 0.65, d / 2 - 0.9); g.add(dr); }
    }
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 0.6), new THREE.MeshStandardMaterial({ color: 0x8a4a32, roughness: 0.9 })); chim.position.set(w * 0.25, h + 2.2, -d * 0.2); g.add(chim);
    if (shop && i % 3 !== 2) {   // a striped awning over the shop window
      const [a, b] = AWNINGS[i % AWNINGS.length], am = new THREE.MeshStandardMaterial({ map: awningTex(a, b), roughness: 0.85, side: THREE.DoubleSide });
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.8, 1.7), am); aw.rotation.x = -Math.PI / 2 + 0.55; aw.position.set(0, gH - 0.35, d / 2 + 0.72); g.add(aw);
      const val = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.8, 0.3), am); val.position.set(0, gH - 1.18, d / 2 + 1.45); g.add(val); }
    const b = bake(g); b.userData.w = w; b.userData.d = d; return b;
  }
  // street furniture, built once and cloned
  _furniture() {
    const F = {}, metal = new THREE.MeshStandardMaterial({ color: 0x3a3f44, metalness: 0.6, roughness: 0.45 });
    const lampM = new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffd890, emissiveIntensity: 0.6, roughness: 0.4 }); NIGHT.lamps.push(lampM); NIGHT.n = undefined;
    { const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.2, 8), metal); pole.position.y = 2.6; g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.3), metal); arm.position.set(0, 5.1, 0.6); g.add(arm);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.35, 8), metal); head.position.set(0, 5.0, 1.2); g.add(head);
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 8), lampM); glow.position.set(0, 4.8, 1.2); g.add(glow); F.lamp = bake(g); }
    { const stone = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.85 }), water = new THREE.MeshStandardMaterial({ color: 0x4a7a9a, roughness: 0.1, metalness: 0.3 });
      const g = new THREE.Group(), basin = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.7, 16), stone); basin.position.y = 0.35; g.add(basin);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.1, 16), water); w.position.y = 0.62; g.add(w);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.6, 10), stone); col.position.y = 1.6; g.add(col);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.4, 0.5, 12), stone); bowl.position.y = 2.6; g.add(bowl);
      const fig = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5a8a6a, metalness: 0.5, roughness: 0.4 })); fig.scale.y = 1.8; fig.position.y = 3.4; g.add(fig); F.fountain = bake(g); }
    { const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 }), blue = new THREE.MeshStandardMaterial({ color: 0x2a5ab0, roughness: 0.6 }), green = new THREE.MeshStandardMaterial({ color: 0x2e5a22, roughness: 0.9 });
      for (let k = 0; k < 10; k++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.2, 8), k % 2 ? blue : white); seg.position.y = 1.1 + k * 2.2; g.add(seg); }
      const wreath = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.18, 6, 16), green); wreath.rotation.x = Math.PI / 2; wreath.position.y = 20; g.add(wreath);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3, 8), green); top.position.y = 23.5; g.add(top);
      for (let k = 0; k < 4; k++) { const sh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.05), white); const a = k * Math.PI / 2; sh.position.set(Math.sin(a) * 0.5, 9 + k * 2.6, Math.cos(a) * 0.5); sh.rotation.y = a; g.add(sh); }   // guild signs
      F.maypole = bake(g); }
    { const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.85 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.45), wood); seat.position.y = 0.45; g.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 0.06), wood); back.position.set(0, 0.75, -0.22); g.add(back);
      for (const x of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), metal); l.position.set(x, 0.22, 0); g.add(l); } F.bench = bake(g); }
    { const g = new THREE.Group(), p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x5a5e62, metalness: 0.5, roughness: 0.5 })); p.position.y = 0.45; g.add(p);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0xf2f2f2 })); band.position.y = 0.75; g.add(band); F.bollard = bake(g); }
    { const g = new THREE.Group(), trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.6, 7), new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.9 })); trunk.position.y = 1.3; g.add(trunk);
      const leaf = this.snowy(new THREE.MeshStandardMaterial({ color: 0x3e6a2a, roughness: 0.9 }), 0.7); for (const [x, y, z, r] of [[0, 3.6, 0, 1.7], [0.7, 3.1, 0.3, 1.1], [-0.6, 3.2, -0.3, 1.2], [0, 4.5, 0, 1.1]]) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf); s.position.set(x, y, z); g.add(s); }
      const grate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 1.4), metal); grate.position.y = 0.02; g.add(grate); F.streetTree = bake(g); }
    { const g = new THREE.Group(), hedge = this.snowy(new THREE.MeshStandardMaterial({ color: 0x2f5a24, roughness: 0.95 }), 0.8); const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1.0, 0.6), hedge); m.position.y = 0.5; g.add(m); F.hedge = bake(g); }
    { const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.8 });
      for (const y of [0.35, 0.75]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.04), wood); r.position.y = y; g.add(r); }
      for (const x of [-0.375, -0.125, 0.125, 0.375]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0, 0.03), wood); p.position.set(x, 0.5, 0.03); g.add(p); } F.fence = bake(g); }
    { const g = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0x9ab8c8, transparent: true, opacity: 0.35, roughness: 0.1 });   // bus shelter with an H sign
      const roofM = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.6), metal); roofM.position.y = 2.4; g.add(roofM);
      for (const x of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.08), metal); p.position.set(x, 1.2, -0.7); g.add(p); }
      const back = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), glass); back.position.set(0, 1.3, -0.72); g.add(back);
      const sign = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (q) => { q.fillStyle = '#f2c400'; q.beginPath(); q.arc(32, 32, 31, 0, 7); q.fill(); q.fillStyle = '#1a6a2a'; q.beginPath(); q.arc(32, 32, 25, 0, 7); q.fill(); q.fillStyle = '#f2c400'; q.font = `bold 34px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('H', 32, 34); }) }));
      sign.position.set(2.0, 2.6, 0.5); g.add(sign); const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), metal); sp.position.set(2.0, 1.3, 0.5); g.add(sp); F.busStop = bake(g); }
    return F;
  }

  // people standing on the pavement, café tables with umbrellas, market stalls and bunting over the street
  _streetBits() {
    const F = this.F, skin = [0xf1c7a3, 0xd9a47c, 0xa8724e, 0x6e4a32].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
    const cloth = [0xd93b3b, 0x2f7fd9, 0x3bb36a, 0xf2c84a, 0x8a4ad9, 0xf28a3b, 0x222222, 0xeeeeee, 0x1f9aa8, 0xe85a9a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
    const jeans = new THREE.MeshStandardMaterial({ color: 0x2a3a5a, roughness: 0.9 });
    F.peds = []; for (let k = 0; k < 8; k++) { const g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
      const legs = k % 3 === 0 ? cloth[(k + 4) % cloth.length] : jeans; for (const x of [-0.1, 0.1]) add(new THREE.BoxGeometry(0.14, 0.85, 0.16), legs, x, 0.43, 0);
      add(new THREE.BoxGeometry(0.42, 0.62, 0.24), cloth[k % cloth.length], 0, 1.16, 0); add(new THREE.SphereGeometry(0.13, 8, 6), skin[k % 4], 0, 1.6, 0);
      for (const x of [-0.27, 0.27]) add(new THREE.BoxGeometry(0.1, 0.55, 0.12), k % 2 ? cloth[k % cloth.length] : skin[k % 4], x, 1.12, 0);
      if (k % 4 === 1) add(new THREE.BoxGeometry(0.3, 0.35, 0.12), cloth[(k + 2) % cloth.length], 0.3, 0.8, 0);   // a shopping bag
      F.peds.push(bake(g)); }
    { const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.5, roughness: 0.5 }), wood = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.8 });
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 12), wood); top.position.y = 0.75; g.add(top); const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6), metal); leg.position.y = 0.37; g.add(leg);
      for (const a of [0, 2.1, 4.2]) { const ch = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.4), metal); ch.position.set(Math.sin(a) * 0.75, 0.22, Math.cos(a) * 0.75); g.add(ch); }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), metal); pole.position.y = 1.2; g.add(pole);
      for (let k = 0; k < 2; k++) { const um = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.5, 8, 1, true), new THREE.MeshStandardMaterial({ color: k ? 0xf2eee4 : 0xc8242a, roughness: 0.8, side: THREE.DoubleSide })); um.position.y = 2.45; um.rotation.y = k * Math.PI / 8; um.scale.set(1 - k * 0.02, 1, 1 - k * 0.02); if (k) break; g.add(um); }
      F.cafe = bake(g); }
    F.stalls = AWNINGS.map(([a, b]) => { const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 0.85 }), am = new THREE.MeshStandardMaterial({ map: awningTex(a, b), roughness: 0.85, side: THREE.DoubleSide });
      const table = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 1.2), wood); table.position.y = 0.45; g.add(table);
      for (let q = 0; q < 6; q++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.35), new THREE.MeshStandardMaterial({ color: pick([0xe8402a, 0xf2a32a, 0x5ab83a, 0xf2e04a, 0x8a3ab8]), roughness: 0.7 })); f.position.set(-1.2 + q * 0.48, 1.0, 0.1); g.add(f); }
      for (const x of [-1.45, 1.45]) for (const z of [-0.55, 0.55]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.08), wood); p.position.set(x, 1.2, z); g.add(p); }
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.8), am); roof.rotation.x = -Math.PI / 2 + 0.25; roof.position.y = 2.45; g.add(roof); return bake(g); });
    // bunting: a line across the street with little coloured pennants; spans 2*half metres along local x
    F.bunting = (half) => { const g = new THREE.Group(), line = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0x222222 })); line.position.y = 6.5; g.add(line);
      const cols = [0xe8402a, 0xf2c84a, 0x2f7fd9, 0x3bb36a, 0xe85a9a, 0xffffff]; const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.2, 0, 0), new THREE.Vector3(0.2, 0, 0), new THREE.Vector3(0, -0.45, 0)]); tri.computeVertexNormals();
      for (let x = -half + 0.5, k = 0; x < half - 0.3; x += 0.9, k++) { const sag = 0.6 * (1 - (x / half) ** 2); const m = new THREE.Mesh(tri, this._pen || (this._pen = cols.map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })))[k % cols.length]); m.position.set(x, 6.5 - sag, 0); g.add(m); }
      line.scale.y = 1; return g; };
    // a tall street tree in a planter (on the pavement, behind the kerb)
    { const g = new THREE.Group(), planter = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1.2), new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.9 })); planter.position.y = 0.25; g.add(planter); const t = F.streetTree.clone(); t.position.y = 0.3; t.scale.setScalar(1.25); g.add(t); F.planter = bake(g); }
  }
  // built on first use: only the country road needs them, and they cost texture memory
  get towns() { if (!this._towns) { this._towns = []; for (let i = 0; i < 14; i++) this._towns.push(farLOD(this._townHouse(i), this.snowy)); } return this._towns; }
  get bits() { if (!this._bits) { this._bits = true; this._streetBits(); } return this._bits; }
  townHouse() { return pick(this.towns).clone(); }
  item(k) { if (k === 'cafe' || k === 'planter') this.bits; return this.F[k].clone(); }
  ped() { this.bits; return pick(this.F.peds).clone(); }
  stall() { this.bits; return pick(this.F.stalls).clone(); }
  bunting(half) { this.bits; return this.F.bunting(half); }
  house() { return pick(this.templates).clone(); }
  churchMesh() { return this.church.clone(); }
}

// Ortstafel (Z 310) and Ortsende (Z 311): yellow, black lettering
const placeCache = {};
export function placeSign(name, district, end, next) {
  const key = name + '|' + end + '|' + (next || ''); if (placeCache[key]) return placeCache[key];
  return (placeCache[key] = canvasTex(512, 320, (g, W, H) => {
    g.fillStyle = '#111'; g.beginPath(); g.roundRect(0, 0, W, H, 22); g.fill(); g.fillStyle = '#f2c400'; g.beginPath(); g.roundRect(10, 10, W - 20, H - 20, 16); g.fill();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!end) { g.font = `bold 86px ${FONT}`; g.fillText(name, W / 2, 140, W - 50); g.font = `bold 34px ${FONT}`; g.fillText(district, W / 2, 240, W - 60); }
    else { g.font = `bold 46px ${FONT}`; g.fillText(next ? next + '  4 km' : '', W / 2, 74, W - 50); g.fillRect(30, 128, W - 60, 5);
      g.font = `bold 74px ${FONT}`; g.fillText(name, W / 2, 222, W - 50); g.strokeStyle = '#d0121a'; g.lineWidth = 22; g.beginPath(); g.moveTo(50, 285); g.lineTo(W - 50, 160); g.stroke(); }
  }));
}
