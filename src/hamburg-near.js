// What a Hamburg house front looks like. Two halves that share the same openings (see hamburg-facade.js):
// - the wall material: brick, plaster, concrete, metal and stone at true scale with relief, and, further away,
//   the windows drawn into it;
// - close to the player the wall is cut open there and a modelled unit stands in the hole: reveal, frame, bars,
//   sill, railing, door or shop window, with glass that shows a room behind it. All units are one draw call.
import * as THREE from 'three';
import { canvasTex, rng } from './course.js';
import { F } from './hamburg-facade.js';
import { isTouch as TOUCH } from './mobile.js';

/* ------------------------------ surfaces ------------------------------ */
let _surf = null;
/** six surfaces of 2 x 2 m. r: lighter or darker, g: joint, b, a: relief */
export function surfaces(n) {
  if (_surf && _surf.n === n) return _surf.t; const K = 6, d = new Uint8Array(n * n * 4 * K), R = rng(3), N = (p) => { const g = new Float32Array(p * p).map(() => R()); return (u, v) => { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), G = (q, w) => g[((w % p) + p) % p * p + ((q % p) + p) % p]; return (G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t; }; };
  const n8 = N(8), n32 = N(32), n90 = N(90), n200 = N(200), cell = new Float32Array(4096).map(() => R()), tone = (i, j) => cell[((i * 37 + j * 101) % 4096 + 4096) % 4096];
  const block = (u, v, rows, len, joint, off) => { const y = v * rows, j = Math.floor(y), x = u * len + (j % 2) * off, i = Math.floor(x), fx = (x - i) / len * 2, fy = (y - j) / rows * 2, w = 2 / len, h = 2 / rows, e = Math.min(fx, w - fx, fy, h - fy); return [e < joint ? 0 : Math.min(1, (e - joint) / 0.006), tone(((i % len) + len) % len, j)]; };   // [inside, which]
  const f = [
    (u, v) => { const [q, t] = block(u, v, 24, 8, 0.006, 0.5), g = n200(u, v); return [0.5 + (t - 0.5) * 0.5 + (g - 0.5) * 0.22 + (n8(u, v) - 0.5) * 0.12, 1 - q, q * 0.9 + g * 0.25]; },
    (u, v) => { const g = n200(u, v), m = n32(u, v); return [0.5 + (g - 0.5) * 0.1 + (n8(u, v) - 0.5) * 0.14, 0, g * 0.3 + m * 0.35 + n90(u, v) * 0.2]; },
    (u, v) => { const g = n200(u, v), p = n90(u, v) > 0.86 ? 0.6 : 0, j = Math.min(v, 1 - v) < 0.006 ? 1 : 0; return [0.5 + (n8(u, v) - 0.5) * 0.24 + (g - 0.5) * 0.1 - p * 0.12, j * 0.6, g * 0.15 - p * 0.5 - j]; },
    (u, v) => { const p = Math.abs(((u * 10) % 1) - 0.5) * 2, s = Math.min(1, Math.max(0, (p - 0.3) * 4)); return [0.5 + (n8(u, v) - 0.5) * 0.06 + (s - 0.5) * 0.08, 0, s * 2.4]; },
    (u, v) => { const [q, t] = block(u, v, 4, 2, 0.007, 0.5), g = n200(u, v); return [0.5 + (t - 0.5) * 0.2 + (g - 0.5) * 0.14 + (n32(u, v) - 0.5) * 0.14, (1 - q) * 0.75, q * 1.1 + g * 0.3 + n90(u, v) * 0.25]; },
    (u, v) => { const [q, t] = block(u, v, 28, 8, 0.005, 0.5), g = n200(u, v), dark = t > 0.8 ? -0.22 : 0; return [0.5 + (t - 0.5) * 0.6 + dark + (g - 0.5) * 0.24, 1 - q, q * 0.9 + g * 0.35 + t * 0.2]; }];
  const H = new Float32Array(n * n); for (let k = 0; k < K; k++) { const o = k * n * n * 4; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = f[k](x / n, y / n), i = o + (y * n + x) * 4; H[y * n + x] = r[2]; d[i] = Math.max(0, Math.min(255, r[0] * 255)); d[i + 1] = Math.max(0, Math.min(255, r[1] * 255)); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = o + (y * n + x) * 4, a = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], b = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x], s = n / 512 * 0.9, l = Math.hypot(a * s, b * s, 1); d[i + 2] = 127.5 - a * s / l * 127; d[i + 3] = 127.5 - b * s / l * 127; } }
  const t = new THREE.DataArrayTexture(d, n, n, K); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; _surf = { n, t }; return t;
}

const GLSL = /* glsl */`
vec2 rid(vec2 p) { return floor(p * 10.0 + 0.5) / 10.0; }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float lit(vec2 c, float shop) { return step(shop > 0.5 ? 0.12 : 0.6, h21(c)); }
uniform float uHour, uSunday;
// how far a shop is open (0..1): bakers from six, most from nine to eight, some till late; only a few on Sundays
float shopOpen(vec2 id) { vec2 k = vec2(id.y * 1.37, 4.1); float t = h21(k), j = h21(k + 7.7) * 0.6 - 0.3, a = t < 0.2 ? 6.0 : t < 0.76 ? 9.0 : t < 0.9 ? 11.0 : 16.0, b = t < 0.2 ? 18.0 : t < 0.76 ? 20.0 : t < 0.9 ? 23.0 : 26.0, h = uHour < 5.0 ? uHour + 24.0 : uHour; if (uSunday > 0.5 && t >= 0.2 && t < 0.76) return 0.0; return min(smoothstep(a + j, a + j + 0.35, h), 1.0 - smoothstep(b + j, b + j + 0.35, h)); }
// closed: a roller shutter comes down over the glass of every second shop, the others just turn the lights off
float shutter(vec2 id, float up) { return step(up, 1.0 - shopOpen(id)) * step(0.001, 1.0 - shopOpen(id)) * step(0.45, h21(vec2(id.y * 2.3, 8.8))); }
vec3 lamp(vec2 c) { return mix(vec3(1.0, 0.7, 0.36), vec3(1.0, 0.88, 0.7), fract(c.x * 0.371 + c.y * 0.13)); }`;
const NIGHTWALL = 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.45) * uNight * 0.32 * exp(-max(vH, 0.0) * 0.16);';

/** the wall. near: may be cut open for the modelled units */
export function wallMaterial(U, low, near) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), tx = { value: surfaces(low ? 256 : 512) }; m.defines = { ...m.defines, ...(near ? { CUT: 1 } : {}), ...(low ? {} : { RELIEF: 1 }) };
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uSurf: tx, uNight: U.uNight, uSkyC: U.uSky, uNear: U.uNear, uDay: U.uDay, uDusk: U.uDusk, uHour: U.uHour, uSunday: U.uSunday });
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 aK; attribute vec2 uvw; attribute vec4 aR; attribute vec4 aQ; varying vec2 vW; varying vec3 vK; varying vec4 vR; varying vec4 vQ; varying vec3 vP; varying vec3 vNo;\nvoid main() { vW = uvw; vK = aK; vR = aR; vQ = aQ; vP = position; vNo = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `precision highp sampler2DArray; uniform sampler2DArray uSurf; uniform float uNight, uDay, uDusk; uniform vec3 uSkyC; uniform vec4 uNear; varying vec2 vW; varying vec3 vK; varying vec4 vR; varying vec4 vQ; varying vec3 vP; varying vec3 vNo; float gGlass = 0.0, gLit = 0.0, vH = 0.0; vec3 gLamp = vec3(0.0); vec2 gN = vec2(0.0); vec3 gT;${GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 N0 = normalize(vNo); gT = vec3(N0.z, 0.0, -N0.x); float mat = floor(vK.x + 0.5), seed = floor(vK.y + 0.5), kind = floor(vK.z + 0.5); vec2 M = max(vec2(0.1), vQ.xy / 16.0); vec2 at = vec2(dot(vP, gT), vP.y);
        vec4 s = texture(uSurf, vec3(at * 0.5, mat)); gN = s.ba * 2.0 - 1.0; vec3 base = diffuseColor.rgb, joint = mat > 3.5 && mat < 4.5 ? base * 0.45 : mix(vec3(0.34, 0.31, 0.27), base, 0.25);
        float big = vn(at * vec2(0.31, 0.19) + seed), run = vn(vec2(at.x * 1.7, at.y * 0.16 + seed)); base *= (0.45 + 1.1 * s.r) * (0.86 + 0.22 * big) * (1.0 - 0.16 * run * run); base = mix(base, joint, s.g * 0.8);
        vec2 cell = floor(vW + vec2(1e-3, -1e-4)), f = vW - cell; vec4 r = vR / 255.0; float pat = floor(vQ.z + 0.5), ty = floor(pat / 64.0), pm = floor(mod(pat, 64.0) / 8.0), po = mod(pat, 8.0), fl = floor(vQ.w + 0.5), shop = step(0.5, kind) * step(kind, 1.5); vH = cell.y < 0.5 ? vW.y * M.y : 6.0;
        bool on = kind > -0.5 && cell.y > -0.5 && r.y > r.x, odd = on && ty > 0.5 && pm > 0.5 && abs(mod(cell.x, pm) - po) < 0.5; float mid = (r.x + r.y) * 0.5;
        if (odd && shop < 0.5) { if (ty < 1.5) r.z = 0.01; else if (ty < 2.5) { float a = min(0.46, 1.2 / M.x); r.xy = vec2(mid - a, mid + a); r.z = 0.01; } else { float a = min(0.46, 0.625 / M.x); r = vec4(mid - a, mid + a, 0.0, min(0.95, 2.6 / M.y)); } }
        vec2 a = (f - r.xz) * M, b = (r.yw - f) * M, px = fwidth(vW); float e = min(min(a.x, a.y), min(b.x, b.y)), w = max(1e-4, max(px.x * M.x, px.y * M.y)), inn = on ? clamp(e / w + 0.5, 0.0, 1.0) : 0.0; bool cut = false;
        #ifdef CUT
        if (on) { vec2 c = vP.xz + gT.xz * (mid - f.x) * M.x; cut = distance(c, uNear.xz) < uNear.w; if (cut && e > 0.025) discard; if (cut) inn = 0.0; }
        #endif
        if (on && !cut) { float far = smoothstep(0.3, 0.8, max(px.x, px.y)), area = (r.y - r.x) * (r.w - r.z); inn = mix(inn, area, far);
          // brick lintels, stone trims and sills around the opening
          if (far < 0.9 && shop < 0.5) { vec2 o = max(-a, -b); if (mod(fl, 16.0) > 7.5 && max(o.x, o.y) < 0.14 && a.y > -0.02) base = mix(base, vec3(0.62, 0.59, 0.52), 0.8 * (1.0 - far)); else if ((mat < 0.5 || mat > 4.5) && b.y < 0.0 && b.y > -0.25 && o.x < 0.1) base *= (0.72 + 0.3 * step(0.12, fract(at.x / 0.085))) * 0.95; if (a.y < 0.0 && a.y > -0.08 && o.x < 0.06 && fl > 15.5) base = mix(base, vec3(0.5, 0.48, 0.44), 0.8 * (1.0 - far)); }
          float fr = inn * (1.0 - clamp((e - 0.075) / w + 0.5, 0.0, 1.0)); float cx = abs(f.x - mid) * M.x; if (mod(fl, 2.0) > 0.5 || (odd && ty > 1.5 && ty < 2.5)) fr = max(fr, inn * (1.0 - clamp((cx - 0.05) / w + 0.5, 0.0, 1.0))); float hy = (f.y - r.z) * M.y, hh = (r.w - r.z) * M.y; if (mod(floor(fl / 2.0), 2.0) > 0.5) fr = max(fr, inn * (1.0 - clamp((abs(hy - hh * 0.7) - 0.035) / w + 0.5, 0.0, 1.0))); if (shop > 0.5) fr = max(fr, inn * (1.0 - clamp((min(abs(hy - hh * 0.82), abs(abs(f.x - mid) - (r.y - r.x) / 6.0) * M.x) - 0.03) / w + 0.5, 0.0, 1.0)));
          fr = mix(fr, inn * 0.28, far); vec2 id = rid(vec2(cell.x + seed * 3.7, cell.y + seed)); float q = h21(id * 1.7 + 0.3), door = odd && ty > 2.5 && shop < 0.5 ? step(hy, hh - 0.45) : 0.0; vec3 frame = kind > 1.5 ? vec3(0.09, 0.1, 0.11) : shop > 0.5 ? vec3(0.06) : vec3(0.62, 0.61, 0.57); if (door > 0.5) { frame = 0.12 + 0.2 * vec3(h21(vec2(seed, 1.0)), h21(vec2(seed, 2.0)), h21(vec2(seed, 3.0))) * vec3(1.0, 0.7, 0.55); fr = inn; }
          vec3 V = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz); float nv = clamp(dot(V, N0), 0.0, 1.0); vec3 L = reflect(-V, N0); float cur = shop > 0.5 || kind > 1.5 ? 0.0 : step(q, 0.5) * step(0.22, abs(f.x - mid) / max(0.01, r.y - r.x)); vec3 room = mix(vec3(0.045, 0.045, 0.05) + 0.05 * q, vec3(0.42, 0.41, 0.38), cur) * (0.35 + 0.65 * uDay); vec3 refl = mix(vec3(0.16, 0.16, 0.15) * (0.3 + uDay), uSkyC, smoothstep(-0.08, 0.3, L.y + (q - 0.5) * 0.06)); vec3 glass = mix(room, refl, 0.1 + 0.85 * pow(1.0 - nv, 2.5)); glass *= mix(0.55, 1.0, smoothstep(0.0, 0.3, min(b.y, a.x + 0.15)));
          gGlass = max(0.0, inn - fr); base = mix(base, frame, fr); base = mix(base, glass, gGlass); float opn = shop > 0.5 ? shopOpen(id) : 1.0, shut = shop > 0.5 ? shutter(id, (r.w - f.y) / max(0.01, r.w - r.z)) * inn : 0.0; if (shut > 0.0) { gGlass *= 1.0 - shut; base = mix(base, vec3(0.36, 0.38, 0.4) * (0.78 + 0.22 * smoothstep(0.0, 0.5, fract(hy / 0.09))), shut); } gLit = gGlass * lit(id, shop) * mix(uNight, uDusk * opn, shop); gLamp = lamp(id) * (0.25 + 0.5 * q) * (1.0 - cur * 0.4); gN *= 1.0 - inn; }
        base *= mix(0.62, 1.0, smoothstep(-0.1, 1.5, vH)); diffuseColor.rgb = base; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(vK.x > 2.5 && vK.x < 3.5 ? 0.45 : roughnessFactor, 0.35, gGlass);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifdef RELIEF
      { vec3 N0 = normalize(vNo); normal = normalize((viewMatrix * vec4(N0 + (gT * gN.x + vec3(0.0, 1.0, 0.0) * gN.y) * 1.1, 0.0)).xyz); }
      #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += gLamp * gLit; ${NIGHTWALL}`); };
  m.customProgramCacheKey = () => 'hhwall' + (near ? 1 : 0) + (low ? 1 : 0); return m;
}

/* ------------------------------ window units ------------------------------ */
// parts of the unit: 0 reveal (wall), 1 frame, 2 pale stone, 3 glass, 4 railing, 5 door leaf, 6 blind, 7 dark metal, 8 glass railing
function unitGeo(low) {
  const P = [], C = [], N = [], A = [], ix = [];   // offset in metres, corner of the opening, normal, [part, flag needed]
  const quad = (v, n, part, flag, not = 0) => { const b = P.length / 3; for (const [cx, ox, cy, oy, oz] of v) { P.push(ox, oy, oz); C.push(cx, cy); N.push(...n); A.push(part, flag, not); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  /** a bar from corner (ax, ay) to (bx, by): each is [corner 0..1, metres]; z0 back, z1 front; which sides to draw */
  const bar = (x0, x1, y0, y1, z0, z1, part, flag, sides = 'lrtb', not = 0) => { const p = (x, y, z) => [x[0], x[1], y[0], y[1], z]; quad([p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], [0, 0, 1], part, flag, not);
    if (sides.includes('l')) quad([p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)], [-1, 0, 0], part, flag, not); if (sides.includes('r')) quad([p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1)], [1, 0, 0], part, flag, not);
    if (sides.includes('t')) quad([p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)], [0, 1, 0], part, flag, not); if (sides.includes('b')) quad([p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)], [0, -1, 0], part, flag, not); };
  const D = -0.2, G = -0.17, f = 0.065, L = [0, 0], R = [1, 0];
  quad([[0, 0, 0, 0, 0], [0, 0, 0, 0, D], [0, 0, 1, 0, D], [0, 0, 1, 0, 0]], [1, 0, 0], 0, 0); quad([[1, 0, 0, 0, D], [1, 0, 0, 0, 0], [1, 0, 1, 0, 0], [1, 0, 1, 0, D]], [-1, 0, 0], 0, 0); quad([[0, 0, 1, 0, D], [1, 0, 1, 0, D], [1, 0, 1, 0, 0], [0, 0, 1, 0, 0]], [0, -1, 0], 0, 0); quad([[0, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 0, 0, 0, D], [0, 0, 0, 0, D]], [0, 1, 0], 2, 0);
  quad([[0, 0, 0, 0, G], [1, 0, 0, 0, G], [1, 0, 1, 0, G], [0, 0, 1, 0, G]], [0, 0, 1], 3, 0);
  bar(L, [0, f], L, R, G, -0.1, 1, 0, 'r'); bar([1, -f], R, L, R, G, -0.1, 1, 0, 'l'); bar([0, f], [1, -f], L, [0, f], G, -0.1, 1, 0, 't'); bar([0, f], [1, -f], [1, -f], R, G, -0.1, 1, 0, 'b');
  bar([0.5, -0.045], [0.5, 0.045], [0, f], [1, -f], G, -0.09, 1, F.mullion, 'lr', F.door); bar([0, f], [1, -f], [0.7, -0.03], [0.7, 0.03], G, -0.09, 1, F.transom, 'tb', F.door);
  for (const y of [0.25, 0.5, 0.75]) bar([0, f], [1, -f], [y, -0.013], [y, 0.013], G, -0.13, 1, F.muntin, 'tb', F.door);
  bar([0, -0.06], [1, 0.06], [0, -0.07], [0, 0], -0.02, 0.08, 2, F.sill, 'lrtb', F.door);
  bar([0, -0.15], [0, 0], [0, 0], [1, 0.14], 0, 0.035, 2, F.surround, 'lrt'); bar([1, 0], [1, 0.15], [0, 0], [1, 0.14], 0, 0.035, 2, F.surround, 'lrt'); { const z = 0.13, y = [1, 0.25], top = [0.5, 0, 1, 0.68]; quad([[0, -0.24, ...y, z], [1, 0.24, ...y, z], [...top, z], [...top, z]], [0, 0, 1], 2, F.hood, F.door); quad([[0, -0.3, 1, 0.25, 0], [0, -0.3, 1, 0.25, 0.2], [0.5, 0, 1, 0.75, 0.2], [0.5, 0, 1, 0.75, 0]], [-0.5, 0.86, 0], 2, F.hood, F.door); quad([[0.5, 0, 1, 0.75, 0], [0.5, 0, 1, 0.75, 0.2], [1, 0.3, 1, 0.25, 0.2], [1, 0.3, 1, 0.25, 0]], [0.5, 0.86, 0], 2, F.hood, F.door); } bar([0, 0], [1, 0], [1, 0], [1, 0.14], 0, 0.035, 2, F.surround, 'b'); if (!low) bar([0, -0.24], [1, 0.24], [1, 0.14], [1, 0.25], 0, 0.15, 2, F.surround, 'lrtb');
  bar([0, -0.05], [1, 0.05], [0, 0.95], [0, 1], 0.02, 0.08, 7, F.rail, 'tb'); quad([[0, -0.05, 0, 0.02, 0.05], [1, 0.05, 0, 0.02, 0.05], [1, 0.05, 0, 0.95, 0.05], [0, -0.05, 0, 0.95, 0.05]], [0, 0, 1], 4, F.rail); bar([0, -0.05], [1, 0.05], [0, 0.1], [0, 0.13], 0.03, 0.07, 7, F.rail, 't');
  quad([[0, -0.04, 0, 0.04, 0.06], [1, 0.04, 0, 0.04, 0.06], [1, 0.04, 0, 1.0, 0.06], [0, -0.04, 0, 1.0, 0.06]], [0, 0, 1], 8, F.glassrail);
  // shop window: low wall, posts, a bar above the door
  bar([1 / 3, -0.035], [1 / 3, 0.035], L, R, G, -0.07, 1, F.shop, 'lr'); bar([2 / 3, -0.035], [2 / 3, 0.035], L, R, G, -0.07, 1, F.shop, 'lr'); bar(L, R, [0.82, -0.035], [0.82, 0.035], G, -0.07, 1, F.shop, 'tb'); bar(L, [1 / 3, 0], L, [0, 0.4], G, -0.05, 7, F.shop, 't'); bar([2 / 3, 0], R, L, [0, 0.4], G, -0.05, 7, F.shop, 't'); bar([1 / 3, 0], [2 / 3, 0], L, [0, 0.4], G, -0.05, 7, F.shop, 't', F.door); bar([1 / 3, 0.035], [2 / 3, -0.035], L, [0, 0.16], G, -0.08, 1, F.shop | F.door, 't'); bar([2 / 3, -0.16], [2 / 3, -0.12], [0, 0.85], [0, 1.35], G, -0.03, 2, F.shop | F.door, 'lr');
  // front door: leaf with a light above it
  bar([0, f], [1, -f], L, [1, -0.42], G, -0.12, 5, F.door, 't', F.shop); bar([0, f], [1, -f], [1, -0.42], [1, -0.35], G, -0.09, 1, F.door, 'b', F.shop); bar([1, -0.2], [1, -0.16], [0, 0.85], [0, 1.25], -0.12, -0.05, 2, F.door, 'lr', F.shop);
  bar([0, f], [1, -f], [2, 0], [1, 0], G, -0.115, 6, F.blind, 'b', F.door);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 2)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(ix); return g;
}
function unitMaterial(U, low) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), tx = { value: surfaces(low ? 256 : 512) }; m.defines = { ...m.defines, ...(low ? {} : { ROOM: 1 }) };
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uSurf: tx, uNight: U.uNight, uSkyC: U.uSky, uDay: U.uDay, uDusk: U.uDusk, uHour: U.uHour, uSunday: U.uSunday });
    sh.vertexShader = sh.vertexShader.replace('void main() {', `attribute vec2 aC; attribute vec3 aA; attribute vec4 iA, iB, iC, iD; varying vec4 vS; varying vec4 vU; varying vec3 vNo; varying vec3 vP; varying vec3 vF; varying vec3 vQo; varying float vH; float gOn; vec3 gTn, gNn;${GLSL}
      bool has(float v, float b) { return mod(floor(v / b), 2.0) > 0.5; }
      bool all2(float v, float b) { if (b < 0.5) return true; float q = b; for (int i = 0; i < 12; i++) { float w = pow(2.0, float(11 - i)); if (q >= w - 0.5) { q -= w; if (!has(v + 0.25, w)) return false; } } return true; }
      vec3 unpk(float c) { return vec3(floor(c / 65536.0), floor(mod(c, 65536.0) / 256.0), mod(c, 256.0)) / 255.0; }
      void main() { gTn = vec3(iB.x, 0.0, -iB.y); gNn = vec3(iB.y, 0.0, iB.x); gOn = all2(iA.w, aA.y) && !(aA.z > 0.5 && has(iA.w + 0.25, aA.z)) ? 1.0 : 0.0;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = gTn * normal.x + vec3(0.0, normal.y, 0.0) + gNn * normal.z; vNo = objectNormal;')
      .replace('#include <begin_vertex>', `float cy = aC.y; if (cy > 1.5) cy = 1.0 - max(0.12, floor(h21(iC.zw + 3.1) * 5.0) * 0.18 * step(0.5, h21(iC.wz + 1.3))); vec2 q2 = vec2(aC.x * iB.z, cy * iB.w) + position.xy; vec3 transformed = iA.xyz + (gTn * q2.x + vec3(0.0, q2.y, 0.0) + gNn * position.z) * gOn;
        vS = vec4(q2, iB.zw); vU = vec4(iC.zw, aA.x, has(iA.w + 0.25, 64.0) ? 1.0 : has(iA.w + 0.25, 512.0) ? 2.0 : 0.0); vF = unpk(iC.x); vQo = unpk(iC.y); vF *= vF; if (vU.w > 0.5 && vU.w < 1.5) vF = mix(vec3(0.03), vF, step(0.72, h21(vec2(iC.w, 4.0)))); vP = transformed; vH = iD.x + q2.y; vMatl = iD.y;`)
      .replace('varying float vH;', 'varying float vH; varying float vMatl;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `precision highp sampler2DArray; uniform sampler2DArray uSurf; uniform float uNight, uDay, uDusk; uniform vec3 uSkyC; varying vec4 vS; varying vec4 vU; varying vec3 vNo; varying vec3 vP; varying vec3 vF; varying vec3 vQo; varying float vH; varying float vMatl; vec3 gGlow = vec3(0.0); float gG = 0.0;${GLSL}
      // looking through the pane into a box of a room: returns its colour
      vec3 room(vec2 at, vec2 size, vec3 d, vec2 id, float kind, out float on) { float h = h21(id * 1.7 + 0.3), k2 = h21(id + 9.1); on = lit(id, kind > 0.5 && kind < 1.5 ? 1.0 : 0.0) * (kind > 0.5 && kind < 1.5 ? uDusk * shopOpen(id) : uNight); float shop = kind > 0.5 && kind < 1.5 ? 1.0 : 0.0; vec3 S = vec3(size.x + (shop > 0.5 ? 0.3 : 1.5), shop > 0.5 ? 3.3 : 2.65, shop > 0.5 ? 5.5 : 3.6 + 2.0 * k2); vec3 p = vec3(at.x + (S.x - size.x) * 0.5, at.y + (shop > 0.5 ? 0.1 : max(0.05, 2.45 - size.y)), 0.0); vec3 D = vec3(d.xy, max(0.02, -d.z));
        vec3 t = vec3((D.x > 0.0 ? S.x - p.x : p.x) / max(1e-3, abs(D.x)), (D.y > 0.0 ? S.y - p.y : p.y) / max(1e-3, abs(D.y)), S.z / D.z); float m = min(t.x, min(t.y, t.z)); vec3 q = p + D * m; vec3 wall = shop > 0.5 ? vec3(0.7, 0.67, 0.6) : mix(vec3(0.72, 0.66, 0.54), vec3(0.55, 0.6, 0.62), k2) * (0.75 + 0.4 * h), c;
        if (m == t.y) c = D.y > 0.0 ? vec3(0.8) + 1.2 * on * step(length((q.xz / S.xz - 0.5) * vec2(1.0, 1.4)), 0.16) : mix(vec3(0.3, 0.2, 0.12), vec3(0.34, 0.32, 0.3), step(0.5, h)); else if (m == t.x) { c = wall * 0.85; if (shop > 0.5) { vec2 g = vec2(q.z * 3.0, q.y * 2.4); c = q.y < 0.95 ? vec3(0.24, 0.16, 0.1) : wall * (0.45 + 0.75 * smoothstep(0.6, 2.6, q.y)) * (0.8 + 0.35 * exp(-3.0 * abs(fract(q.z * 0.55) - 0.5))); } }
        else { c = wall; if (shop > 0.5) { vec2 g = vec2(q.x * 3.4, q.y * 2.4); if (q.y < 2.2) { vec2 g2 = vec2(q.x * 9.0, q.y * 2.4), f2 = fract(g2); float a = h21(floor(g2)), tall = 0.3 + 0.55 * h21(floor(g2) + 5.0); vec3 item = mix(vec3(0.5, 0.42, 0.32), vec3(h21(floor(g2) + 7.0), h21(floor(g2) + 11.0), h21(floor(g2) + 13.0)), 0.14) * (0.25 + 0.6 * a); float gap = step(0.34, h21(floor(vec2(q.x * 0.55, 3.0)) + id)); c = f2.y > tall || f2.x < 0.08 ? wall * 0.22 : item * 0.8; if (f2.y < 0.07) c = vec3(0.4, 0.33, 0.25); c = mix(c, q.y < 0.9 ? vec3(0.26, 0.17, 0.11) : wall * 0.8, gap); c *= 0.55 + 0.9 * exp(-2.2 * abs(fract(q.x * 0.6) - 0.5)) * smoothstep(0.2, 2.2, q.y); } } else if (kind > 1.5) { if (q.y < 1.1) c *= 0.4; if (abs(fract(q.x * 0.5) - 0.5) < 0.18 && q.y > 1.0 && q.y < 1.5) c = vec3(0.08, 0.1, 0.13); } else { if (abs(q.x - S.x * (0.3 + 0.4 * h)) < 0.45 && q.y > 1.3 && q.y < 1.95) c = 0.2 + 0.5 * vec3(h, k2, 1.0 - h); if (abs(q.x - S.x * (0.65 - 0.3 * k2)) < 0.75 && q.y < 0.95) c = vec3(0.16, 0.11, 0.08) + 0.15 * k2; if (q.x < 0.8 && q.y < 2.0 && h > 0.5) c = vec3(0.4, 0.3, 0.2); } }
        float dp = clamp(-0.0 + q.z / S.z, 0.0, 1.0); return c * mix((0.05 + 0.34 * uDay) * mix(1.0, 0.16, sqrt(dp)), shop > 0.5 ? 1.15 : 0.62, on); }\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float pt = floor(vU.z + 0.5); vec3 N0 = normalize(vNo); vec2 at = vS.xy, sz = vS.zw; float edge = min(min(at.x, sz.x - at.x), sz.y - at.y);
        if (pt < 0.5) { vec3 T = abs(N0.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(N0.z, 0.0, -N0.x); vec4 s = texture(uSurf, vec3(vec2(dot(vP, T), vP.y) * 0.5, floor(vMatl + 0.5))); diffuseColor.rgb = vQo * (0.45 + 1.1 * s.r) * (N0.y < -0.5 ? 0.5 : 0.8); }
        else if (pt < 1.5) diffuseColor.rgb = vF; else if (pt < 2.5) diffuseColor.rgb = vec3(0.6, 0.57, 0.5) * (0.85 + 0.2 * vn(vP.xz * 3.0 + vP.y));
        else if (pt < 3.5) { vec3 V = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz); vec3 No = N0; vec3 T = vec3(No.z, 0.0, -No.x); vec3 d = vec3(dot(-V, T), -V.y, dot(-V, No)); vec2 id = rid(vU.xy); float h = h21(id * 1.7 + 0.3), on; vec3 c;
          #ifdef ROOM
          c = room(at, sz, d, id, vU.w, on);
          #else
          on = lit(id, vU.w > 0.5 && vU.w < 1.5 ? 1.0 : 0.0) * (vU.w > 0.5 && vU.w < 1.5 ? uDusk * shopOpen(id) : uNight); c = vec3(0.07 + 0.05 * h) * (0.3 + 0.7 * uDay) + vec3(0.45, 0.4, 0.3) * on;
          #endif
          if (vU.w < 0.5) { float x = abs(at.x / sz.x - 0.5) * 2.0, lim = h < 0.5 ? 0.46 : h < 0.65 ? 0.72 : 2.0, fold = 0.78 + 0.22 * sin(at.x * 42.0 + sin(at.x * 9.0) * 2.0) * smoothstep(0.06, 0.015, fwidth(at.x)); if (x > lim || (h > 0.86 && at.y < sz.y * 0.5)) c = mix(vec3(0.72, 0.7, 0.64), 0.35 + 0.4 * vec3(h21(id + 2.0), h21(id + 4.0), h21(id + 6.0)), step(0.35, h)) * fold * mix(0.08 + 0.42 * uDay, 0.75, on); if (h > 0.2 && h < 0.34 && at.y < 0.35 && abs(fract(at.x * 2.2) - 0.5) < 0.3 - at.y * 0.4) c = vec3(0.05, 0.13, 0.04) * (0.3 + uDay); }
          float nv = clamp(abs(dot(V, No)), 0.0, 1.0), fres = 0.07 + 0.9 * pow(1.0 - nv, 3.0); vec3 L = reflect(-V, No); L.xz += (h - 0.5) * 0.04; float sky = smoothstep(-0.02, 0.22, L.y + 0.05 * vn(L.xz * 14.0)); vec3 refl = mix(vec3(0.15, 0.15, 0.145) * (0.12 + uDay), uSkyC * 1.05, sky); refl *= 1.0 - 0.35 * step(0.5, on);
          gGlow = mix(c * mix(vec3(1.0), lamp(id), on), refl, fres) * mix(0.6, 1.0, smoothstep(0.0, 0.16, edge)); diffuseColor.rgb = vec3(0.01); gG = 1.0; if (vU.w > 0.5 && vU.w < 1.5 && shutter(id, 1.0 - at.y / sz.y) > 0.5) { float rb = fract(at.y / 0.085); vec3 sc = mix(vec3(0.4, 0.42, 0.44), 0.16 + 0.3 * vec3(h21(id.yy + 1.0), h21(id.yy + 2.0), h21(id.yy + 3.0)), step(0.6, h21(id.yy + 9.0))); diffuseColor.rgb = sc * (0.62 + 0.38 * smoothstep(0.0, 0.45, rb)) * (0.92 + 0.16 * vn(at * 2.0)); gGlow = vec3(0.0); gG = 0.0; } }
        else if (pt < 4.5) { float x = fract(at.x / 0.115); if (abs(x - 0.5) > 0.12) discard; diffuseColor.rgb = vec3(0.03); }
        else if (pt < 5.5) { vec2 u = vec2(at.x / sz.x, at.y / max(0.5, sz.y - 0.42)); vec2 g = vec2(abs(u.x - 0.5) * 2.0, fract(u.y * 3.0)); float pn = step(g.x, 0.68) * step(0.14, g.y) * step(g.y, 0.86), rim = step(g.x, 0.76) * step(0.09, g.y) * step(g.y, 0.91) - pn; vec3 dc = 0.05 + 0.16 * vec3(h21(vec2(floor(vU.y + 0.5), 1.0)), h21(vec2(floor(vU.y + 0.5), 2.0)), h21(vec2(floor(vU.y + 0.5), 3.0))) * vec3(1.0, 0.7, 0.55); diffuseColor.rgb = dc * (1.0 - 0.45 * rim) * (0.9 + 0.12 * pn); if (u.y > 0.66 && pn > 0.5 && h21(vec2(floor(vU.y + 0.5), 5.0)) > 0.4) { diffuseColor.rgb = vec3(0.02); gGlow = uSkyC * 0.18; } }
        else if (pt < 6.5) diffuseColor.rgb = vec3(0.6, 0.59, 0.55) * (0.72 + 0.28 * smoothstep(0.0, 0.3, fract(at.y / 0.055))); else if (pt < 7.5) diffuseColor.rgb = vec3(0.045, 0.05, 0.055); else { diffuseColor.rgb = vec3(0.24, 0.3, 0.32); if (mod(gl_FragCoord.x + gl_FragCoord.y, 2.0) < 0.5) discard; } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(vU.z < 0.5 ? 0.92 : vU.z > 1.5 && vU.z < 2.5 ? 0.85 : 0.5, 0.06, gG);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gGlow + diffuseColor.rgb * vec3(1.0, 0.72, 0.45) * uNight * 0.32 * exp(-max(vH, 0.0) * 0.16);'); };
  m.customProgramCacheKey = () => 'hhunit' + (low ? 1 : 0); return m;
}

/** the window units round the player, refilled as one moves */
export class Units {
  constructor(U, low) { this.U = U; this.set(low); }
  set(low) { this.low = low; this.max = low ? 750 : TOUCH ? 1700 : 3600; this.R = low ? 46 : TOUCH ? 75 : 105; const g = unitGeo(low), a = (k) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }; this.A = a('iA'); this.B = a('iB'); this.C = a('iC'); this.D = a('iD'); g.instanceCount = 0; this.mesh?.geometry.dispose(); const m = unitMaterial(this.U, low); if (this.mesh) { this.mesh.geometry = g; this.mesh.material = m; } else { this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; } this.mesh.receiveShadow = !low; this.x = 1e9; }
  /** x, z: where the camera is; tiles: with .fronts (20 numbers per piece of wall, see facade()) */
  update(x, y, z, tiles, force) {
    if (!force && Math.hypot(x - this.x, z - this.z) < (this.low ? 6 : 9)) return; this.x = x; this.z = z; const s0 = -z, R = this.R, L = this._l || (this._l = []); L.length = 0;
    for (const t of tiles) { const f = t.fronts; if (!f || Math.abs(t.cx - x) > 330 + R || Math.abs(t.cs - s0) > 330 + R) continue;
      for (let i = 0; i < f.length; i += 20) { const len = f[i + 5] * f[i + 7], dx = x - f[i], ds = s0 - f[i + 1], u = Math.max(0, Math.min(len, dx * f[i + 2] + ds * f[i + 3])), d = Math.hypot(dx - f[i + 2] * u, ds - f[i + 3] * u); if (d > R + 1) continue; L.push([d, f, i]); } }
    // how many units in rings of 3 m; the reach shrinks until they fit
    const ring = this._r || (this._r = new Int32Array(64)); ring.fill(0); const each = (cb, lim) => { for (const [d, f, i] of L) { if (d > lim) continue; const bw = f[i + 5], back = (x - f[i]) * f[i + 3] - (s0 - f[i + 1]) * f[i + 2] < -0.5; if (back) continue; const mid = (f[i + 10] + f[i + 11]) / 510; for (let b = 0; b < f[i + 7]; b++) { const u = (b + mid) * bw, X = f[i] + f[i + 2] * u, S = f[i + 1] + f[i + 3] * u, q = Math.hypot(X - x, S - s0); if (q <= lim) cb(q, f, i, b, u); } } };
    each((q, f, i) => { ring[Math.min(63, q / 3 | 0)] += f[i + 9] - f[i + 8]; }, R); let sum = 0, r = 0; for (let k = 0; k < 64 && (k + 1) * 3 <= R + 3; k++) { if (sum + ring[k] > this.max) break; sum += ring[k]; r = Math.min(R, (k + 1) * 3); }
    let n = 0; const A = this.A.array, B = this.B.array, C = this.C.array, D = this.D.array;
    each((q, f, i, b) => { const bw = f[i + 5], fh = f[i + 6], pat = f[i + 14], ty = pat >> 6, m = pat >> 3 & 7, odd = ty && m && b % m === (pat & 7), shop = (f[i + 19] & 3) === 1, bq = Math.max(0.1, Math.round(bw * 16) / 16), fq = Math.round(fh * 16) / 16; let fl = f[i + 15]; const r0 = f[i + 10] / 255, r1 = f[i + 11] / 255, mid = (r0 + r1) / 2; let u0 = r0, u1 = r1, v0 = f[i + 12] / 255, v1 = f[i + 13] / 255;
      if (odd && shop) fl |= F.door; else if (odd) { if (ty === 1) { v0 = 0.01; fl = (fl | F.rail) & ~F.sill; } else if (ty === 2) { const a = Math.min(0.46, 1.2 / bq); u0 = mid - a; u1 = mid + a; v0 = 0.01; fl = (fl | F.mullion) & ~(F.sill | F.muntin); } else { const a = Math.min(0.46, 0.625 / bq); u0 = mid - a; u1 = mid + a; v0 = 0; v1 = Math.min(0.95, 2.6 / fq); fl = (fl & F.surround) | F.door; } }
      const X = f[i] + f[i + 2] * u0 * 1, seed = f[i + 18]; void X; const ux = (b + u0) * bw;
      for (let y = f[i + 8]; y < f[i + 9]; y++) { if (n >= this.max) return; const o = n * 4; A[o] = f[i] + f[i + 2] * ux; A[o + 1] = f[i + 4] + (y + v0) * fh; A[o + 2] = -(f[i + 1] + f[i + 3] * ux); A[o + 3] = fl; B[o] = f[i + 2]; B[o + 1] = f[i + 3]; B[o + 2] = (u1 - u0) * bw; B[o + 3] = (v1 - v0) * fh; C[o] = f[i + 16]; C[o + 1] = f[i + 17]; C[o + 2] = b + seed * 3.7; C[o + 3] = y + seed; D[o] = y < 1 ? v0 * fh : 6; D[o + 1] = f[i + 19] >> 2; n++; } }, r + 0.6);
    for (const [k, a] of [['iA', this.A], ['iB', this.B], ['iC', this.C], ['iD', this.D]]) { void k; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.mesh.geometry.instanceCount = n; this.n = n; this.reach = r; this.U.uNear.value.set(x, 0, z, r);
  }
}

/* ------------------------------ shop signs ------------------------------ */
// made-up names; the order is known to TRADE in hamburg-facade.js
const SIGNS = [['KIOSK AM ECK', '#b3261e', '#fff', 1], ['Fahrrad Lorenzen', '#e2a020', '#1c1c1e'], ['Haushalt Petersen', '#2d5f7f', '#fff'], ['SPIELKISTE', '#6a2f5b', '#ffe9a8', 1], ['Schreibwaren Voss', '#e8e2d2', '#27445c', 2], ['Uhren & Schmuck', '#20262c', '#d9bd7a', 2], ['Schlüsseldienst', '#d9b21e', '#16181a', 1], ['Reisebüro Nordwind', '#1f5a8a', '#fff'],
  ['Restaurant Fischerhaus', '#1f3547', '#eee3c8', 2], ['Trattoria Lucia', '#22563a', '#fff4dc', 2], ['Ristorante Bella Riva', '#6d1d1f', '#f3e2bd', 2], ['Gasthaus zur Linde', '#3b2a1e', '#e9d3a0', 2], ['SUSHI KAIYO', '#17181a', '#e25a4a', 1], ['Döner Haus', '#b22a20', '#ffe27a', 1], ['Pfannkuchenhaus', '#e6dcc4', '#7a3b1d', 2], ['Taverna Delphi', '#1f4f86', '#fff', 2],
  ['Café Elbblick', '#27463c', '#f4ead0', 2], ['Bäckerei Harms', '#7a3b1d', '#fff2d8', 2], ['Konditorei Lüders', '#e9d8cf', '#7c2c44', 2], ['KAFFEEWERK', '#1b1c1e', '#e8dfca', 1], ['Backstube Claasen', '#c98a2e', '#2a190c', 2], ['Eiscafé Venezia', '#e4eef0', '#b3364a', 2], ['Café Morgenrot', '#9a3f33', '#fff0dc', 2], ['Teekontor', '#30403a', '#d8c38c', 2],
  ['FRISCHEMARKT', '#1d6b3a', '#fff', 1], ['Nordkauf', '#c9271c', '#fff', 1], ['Bio Scheune', '#5d7a34', '#fff7dc'], ['Obst & Gemüse Yilmaz', '#3b7a3a', '#fff3c0'], ['Hansebank', '#1f3a5f', '#fff'], ['Elbsparkasse', '#a3201c', '#fff'], ['Volksbank Nord', '#1d4f8c', '#ff9a3c'], ['Versicherung Brandt', '#e6e8ea', '#23425e'],
  ['Apotheke am Markt', '#f0ede6', '#b3201d', 2], ['Löwen-Apotheke', '#a81e1c', '#fff', 2], ['Drogerie Behn', '#23608a', '#fff'], ['Hotel Alsterhof', '#22272c', '#e2c88e', 2], ['HOTEL HANSA', '#5a1f22', '#f3e2bd', 1], ['Pension Seeblick', '#e8e2d2', '#2b4b5c', 2], ['MODE LINDNER', '#141517', '#f1f1ef', 1], ['Schuhhaus Kruse', '#6b4a32', '#fff3de', 2], ['Herrenausstatter', '#1e2a38', '#d7dde2', 2], ['ATELIER NORD', '#e7e4dd', '#1c1d1f', 1],
  ['Buchhandlung Timm', '#2c4a3a', '#f0e6c8', 2], ['Antiquariat', '#4a3424', '#e7d3a4', 2], ['Blumen Petersen', '#486b3c', '#fff6df', 2], ['Blütenzauber', '#d9a3b4', '#4c1f33', 2], ['Gärtnerei Hinz', '#355f35', '#fff'], ['Zum Anker', '#1c2f45', '#e6d2a0', 2], ['Hafenbar', '#26201d', '#e0693f'], ['Kneipe Störtebeker', '#3a1f1a', '#e9c987', 2],
  ['Friseur Haargenau', '#23272b', '#8fd0c8'], ['Salon Marlene', '#ead9d2', '#7a2f4a', 2], ['Nagelstudio', '#b0527c', '#fff'], ['Elektro Jansen', '#1f5f9c', '#fff'], ['Handy & Reparatur', '#e8b71c', '#17181a', 1], ['Hörgeräte Reimer', '#e6eef0', '#1f5f7a']];
export function signTexture(low) { const W = low ? 1024 : 2048, cw = W / 4, ch = W / 32; return canvasTex(W, ch * 14, (g) => { SIGNS.forEach(([t, bg, fg, st], i) => { const x = (i & 3) * cw, y = (i >> 2) * ch; g.fillStyle = bg; g.fillRect(x, y, cw, ch); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, y, cw, ch * 0.45); g.strokeStyle = fg; g.globalAlpha = 0.35; g.lineWidth = ch * 0.03; g.strokeRect(x + ch * 0.1, y + ch * 0.1, cw - ch * 0.2, ch * 0.8); g.globalAlpha = 1; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${st === 2 ? 'italic 600' : st === 1 ? '800' : '700'} ${ch * 0.58}px ${st === 2 ? 'Georgia, serif' : 'system-ui, sans-serif'}`; g.fillText(t, x + cw / 2, y + ch * 0.53, cw - ch * 0.5); }); }); }
