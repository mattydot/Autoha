// Procedural car models + specs. All cars are original low-poly designs
// "in the spirit of" famous German/Italian/French performance cars.
import * as THREE from 'three';
import { castShadows, addWetStreaks } from './gfx.js';
import { VIEW } from './view.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARS } from './specs.js';

/* ------------------------------------------------------------------ */
/* Player car specs                                                    */
/* ------------------------------------------------------------------ */
export { CARS };

/* Generic traffic bodies */
const TRAFFIC_BODIES = {
  compact: { L: 4.1, W: 1.78, H: 1.47, c: 0.16, wheelR: 0.31, wb: 2.6, fo: 0.82, hoodH: 0.85, noseH: 0.55, cowlH: 0.98, cowlX: 0.85,
    roofF: 0.25, roofR: -1.45, baseR: -1.95, beltR: 1.0, deckH: 0.98, tailH: 0.95, pillars: [-0.25], grille: 'plain', head: 'plain', tail: 'plain', wing: 'none', exhaust: 'none', flare: 0 },
  sedan: { L: 4.7, W: 1.84, H: 1.45, c: 0.16, wheelR: 0.32, wb: 2.8, fo: 0.88, hoodH: 0.84, noseH: 0.56, cowlH: 0.97, cowlX: 0.78,
    roofF: 0.12, roofR: -1.1, baseR: -1.72, beltR: 0.99, deckH: 0.97, tailH: 0.92, pillars: [-0.35], grille: 'plain', head: 'plain', tail: 'plain', wing: 'none', exhaust: 'none', flare: 0 },
  wagon: { L: 4.8, W: 1.84, H: 1.48, c: 0.16, wheelR: 0.32, wb: 2.82, fo: 0.9, hoodH: 0.85, noseH: 0.56, cowlH: 0.98, cowlX: 0.78,
    roofF: 0.12, roofR: -1.95, baseR: -2.28, beltR: 1.0, deckH: 0.99, tailH: 0.95, pillars: [-0.3, -1.25], grille: 'plain', head: 'plain', tail: 'plain', wing: 'none', exhaust: 'none', flare: 0 },
  suv: { L: 4.75, W: 1.94, H: 1.72, c: 0.23, wheelR: 0.37, wb: 2.85, fo: 0.88, hoodH: 1.05, noseH: 0.72, cowlH: 1.18, cowlX: 0.80,
    roofF: 0.2, roofR: -1.85, baseR: -2.22, beltR: 1.2, deckH: 1.18, tailH: 1.12, pillars: [-0.3, -1.25], grille: 'plain', head: 'plain', tail: 'plain', wing: 'none', exhaust: 'none', flare: 0.03 },
  van: { L: 5.3, W: 2.0, H: 2.35, c: 0.2, wheelR: 0.36, wb: 3.3, fo: 0.95, hoodH: 1.25, noseH: 0.75, cowlH: 1.4, cowlX: 1.85,
    roofF: 1.3, roofR: -2.5, baseR: -2.58, beltR: 1.42, deckH: 1.4, tailH: 1.38, pillars: [0.75], grille: 'plain', head: 'plain', tail: 'plain', wing: 'none', exhaust: 'none', flare: 0, panel: true },
};
// more everyday cars: small city car, hatchback, people carrier, crossover, minibus, coupe
const NONE = { wing: 'none', exhaust: 'none', flare: 0 };
Object.assign(TRAFFIC_BODIES, {
  city: { L: 3.65, W: 1.68, H: 1.53, c: 0.15, wheelR: 0.29, wb: 2.42, fo: 0.68, hoodH: 0.82, noseH: 0.56, cowlH: 0.97, cowlX: 0.74,
    roofF: 0.22, roofR: -1.42, baseR: -1.76, beltR: 0.99, deckH: 0.97, tailH: 0.96, pillars: [-0.42], grille: 'plain', head: 'big', tail: 'L', ...NONE },
  hatch: { L: 4.28, W: 1.8, H: 1.46, c: 0.15, wheelR: 0.32, wb: 2.64, fo: 0.86, hoodH: 0.86, noseH: 0.56, cowlH: 0.98, cowlX: 0.8,
    roofF: 0.18, roofR: -1.58, baseR: -2.02, beltR: 1.0, deckH: 0.98, tailH: 0.97, pillars: [-0.32], grille: 'vw', head: 'slim', tail: 'plain', ...NONE },
  mpv: { L: 4.55, W: 1.86, H: 1.68, c: 0.17, wheelR: 0.33, wb: 2.8, fo: 0.9, hoodH: 0.92, noseH: 0.6, cowlH: 1.05, cowlX: 1.0,
    roofF: 0.5, roofR: -1.98, baseR: -2.22, beltR: 1.08, deckH: 1.06, tailH: 1.04, pillars: [-0.2, -1.25], grille: 'plain', head: 'angular', tail: 'L', ...NONE },
  crossover: { L: 4.42, W: 1.86, H: 1.6, c: 0.21, wheelR: 0.35, wb: 2.68, fo: 0.88, hoodH: 0.98, noseH: 0.68, cowlH: 1.1, cowlX: 0.78,
    roofF: 0.15, roofR: -1.62, baseR: -2.06, beltR: 1.12, deckH: 1.1, tailH: 1.06, pillars: [-0.38], grille: 'hex', head: 'slim', tail: 'bar', ...NONE, flare: 0.02 },
  bus: { L: 4.95, W: 1.92, H: 1.96, c: 0.18, wheelR: 0.34, wb: 3.0, fo: 0.82, hoodH: 1.0, noseH: 0.72, cowlH: 1.12, cowlX: 1.6,
    roofF: 1.2, roofR: -2.36, baseR: -2.44, beltR: 1.14, deckH: 1.12, tailH: 1.1, pillars: [0.55, -0.45, -1.45], grille: 'vw', head: 'plain', tail: 'L', ...NONE },
  coupe: { L: 4.6, W: 1.84, H: 1.37, c: 0.15, wheelR: 0.33, wb: 2.76, fo: 0.9, hoodH: 0.82, noseH: 0.54, cowlH: 0.95, cowlX: 0.72,
    roofF: -0.02, roofR: -1.02, baseR: -1.78, beltR: 0.98, deckH: 0.96, tailH: 0.92, pillars: [], grille: 'plain', head: 'angular', tail: 'L', ...NONE },
});
TRAFFIC_BODIES.sedan.head = 'slim'; TRAFFIC_BODIES.wagon.tail = 'bar'; TRAFFIC_BODIES.suv.head = 'angular'; TRAFFIC_BODIES.suv.grille = 'hex';
export const TRAFFIC_COLORS = [0xd8d8da, 0xd8d8da, 0x9a9ea3, 0x9a9ea3, 0x18181b, 0x18181b, 0x2a2d33, 0x1d3f7a, 0x8a1c1c, 0xf2f2f2, 0x4a5a48, 0x6b4a2e, 0xb8a888, 0x2a6a8a];
const TRUCK_COLORS = [0xf0f0f0, 0xd22b2b, 0x1b4fa8, 0xf2b600, 0x2e7d4a, 0x30343a, 0xe8660c];

/* ------------------------------------------------------------------ */
/* Shared materials                                                    */
/* ------------------------------------------------------------------ */
export const MATS = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x080b0f, metalness: 0.45, roughness: 0.14, clearcoat: 0.35, envMapIntensity: 0.75 }),
  lampHouse: new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.1, metalness: 0.6 }),
  wellLiner: new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.95, side: THREE.DoubleSide }),
  tailHouse: new THREE.MeshStandardMaterial({ color: 0x2a0406, roughness: 0.1, metalness: 0.3 }),
  black: new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.75, metalness: 0.1 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe6e6ea, roughness: 0.12, metalness: 1 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.92 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.25, metalness: 0.95 }),
  rimDark: new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.35, metalness: 0.9 }),
  caliper: new THREE.MeshStandardMaterial({ color: 0xc81010, roughness: 0.5 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0.6, roughness: 0.2 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xff9900, emissive: 0xff8800, emissiveIntensity: 4, roughness: 0.4 }),
  plate: null,
  truckBox: new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.8 }),
};
const tailProto = new THREE.MeshStandardMaterial({ color: 0x5a0606, emissive: 0xff1010, emissiveIntensity: 0.5, roughness: 0.3 });

function plateTexture(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 56;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 56);
  g.fillStyle = '#0a3aa0'; g.fillRect(0, 0, 26, 56);
  g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 53);
  g.fillStyle = '#111'; g.font = 'bold 40px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 141, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function plateMat(text) { return new THREE.MeshStandardMaterial({ map: plateTexture(text), roughness: 0.6 }); }

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */
// closed polygon with rounded corners -> THREE.Shape / Path
function roundedPath(pts, r0, Cls = THREE.Shape) {
  const s = new Cls(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const r = p[2] ?? r0;
    if (r <= 0) { if (i === 0) s.moveTo(p[0], p[1]); else s.lineTo(p[0], p[1]); continue; }   // sharp corner: no duplicate points (they break bevels)
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, da * 0.45), rb = Math.min(r, db * 0.45);
    const p1 = [p[0] + (a[0] - p[0]) / da * ra, p[1] + (a[1] - p[1]) / da * ra];
    const p2 = [p[0] + (b[0] - p[0]) / db * rb, p[1] + (b[1] - p[1]) / db * rb];
    if (i === 0) s.moveTo(p1[0], p1[1]); else s.lineTo(p1[0], p1[1]);
    s.quadraticCurveTo(p[0], p[1], p2[0], p2[1]);
  }
  s.closePath();
  return s;
}
function extrude(shape, depth, bevel, segs = 3, curveSegments = 8) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
    bevelSegments: segs, curveSegments, steps: 1,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}
// Bend a flat extrusion into a body panel. The extrusion's flat caps are a few long sliver triangles, which
// cannot follow a curve and catch the light in shards, so first split every triangle down to `maxEdge`,
// then bend, then smooth the normals across neighbouring faces (keeping real creases sharp).
let COARSE = false;   // building a far-away stand-in: the body is not subdivided
let EDGE = 0.2;   // subdivision size for the body being built (finer for the player's car)
function warp(geo, fn, maxEdge = EDGE, crease = 52) {
  if (maxEdge < Infinity) subdivide(geo, maxEdge); else if (geo.index) subdivide(geo, Infinity);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  smoothNormals(geo, crease);
  return geo;
}
// in place: non-indexed, every triangle's longest edge split until all edges are shorter than maxEdge.
// Only the side-view (x, y) length counts: the bend scales z by a function of x and y, so an edge running
// straight across the car (along z) bends exactly as it is and never needs splitting.
function subdivide(geo, maxEdge) {
  if (geo.index) { const n = geo.toNonIndexed(); for (const k of Object.keys(geo.attributes)) geo.deleteAttribute(k); for (const k of Object.keys(n.attributes)) geo.setAttribute(k, n.attributes[k]); geo.setIndex(null); }
  geo.clearGroups();
  const P = geo.attributes.position.array, U = geo.attributes.uv?.array, outP = [], outU = [], m2 = maxEdge * maxEdge;
  const tri = (a, b, c, ua, ub, uc, depth) => {
    const ab = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, bc = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2, ca = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2;
    const mx = Math.max(ab, bc, ca);
    if (mx <= m2 || depth > 12) { outP.push(...a, ...b, ...c); if (U) outU.push(...ua, ...ub, ...uc); return; }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], mu = (p, q) => (p ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : null);
    if (mx === ab) { const m = mid(a, b), um = mu(ua, ub); tri(a, m, c, ua, um, uc, depth + 1); tri(m, b, c, um, ub, uc, depth + 1); }
    else if (mx === bc) { const m = mid(b, c), um = mu(ub, uc); tri(a, b, m, ua, ub, um, depth + 1); tri(a, m, c, ua, um, uc, depth + 1); }
    else { const m = mid(c, a), um = mu(uc, ua); tri(a, b, m, ua, ub, um, depth + 1); tri(m, b, c, um, ub, uc, depth + 1); }
  };
  for (let i = 0; i < P.length; i += 9) {
    const j = (i / 3) * 2;
    tri([P[i], P[i + 1], P[i + 2]], [P[i + 3], P[i + 4], P[i + 5]], [P[i + 6], P[i + 7], P[i + 8]],
      U ? [U[j], U[j + 1]] : null, U ? [U[j + 2], U[j + 3]] : null, U ? [U[j + 4], U[j + 5]] : null, 0);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3));
  if (U) geo.setAttribute('uv', new THREE.Float32BufferAttribute(outU, 2));
  geo.deleteAttribute('normal');
}
// Where is the outer skin? Looking straight along one axis, the outermost surface over a point is the
// largest (or smallest) coordinate among the triangles that cover it. Triangles are bucketed on a grid
// per projection, so each lookup only tests a handful of them.
function skinProbe(P) {
  const nT = P.length / 9, grids = {}, C = 0.12;
  const grid = (a, b) => { const key = a * 3 + b; if (grids[key]) return grids[key]; const m = new Map();
    for (let t = 0; t < nT; t++) { const i = t * 9; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let k = 0; k < 3; k++) { const pa = P[i + k * 3 + a], pb = P[i + k * 3 + b]; a0 = Math.min(a0, pa); a1 = Math.max(a1, pa); b0 = Math.min(b0, pb); b1 = Math.max(b1, pb); }
      for (let ga = Math.floor(a0 / C); ga <= Math.floor(a1 / C); ga++) for (let gb = Math.floor(b0 / C); gb <= Math.floor(b1 / C); gb++) {
        const k = ga * 4096 + gb; let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(t); } }
    return (grids[key] = m); };
  return (a, b, c, pa, pb, sign) => {
    const l = grid(a, b).get(Math.floor(pa / C) * 4096 + Math.floor(pb / C)); if (!l) return null; let best = null;
    for (const t of l) { const i = t * 9;
      const ax = P[i + a], ay = P[i + b], bx = P[i + 3 + a], by = P[i + 3 + b], cx = P[i + 6 + a], cy = P[i + 6 + b];
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-12) continue;
      const u = ((by - cy) * (pa - cx) + (cx - bx) * (pb - cy)) / d, v = ((cy - ay) * (pa - cx) + (ax - cx) * (pb - cy)) / d, w = 1 - u - v;
      if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      const val = u * P[i + c] + v * P[i + 3 + c] + w * P[i + 6 + c];
      if (best === null || val * sign > best * sign) best = val; }
    return best; };
}
// in place, non-indexed: each vertex gets the area-weighted average of the faces around its position whose
// normal is within `crease` degrees of its own face (a soft body panel stays smooth, a hard edge stays sharp)
function smoothNormals(geo, crease) {
  const P = geo.attributes.position.array, nT = P.length / 9, FN = new Float32Array(nT * 3), cosC = Math.cos(crease * Math.PI / 180);
  for (let t = 0; t < nT; t++) { const i = t * 9;
    const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2];
    FN[t * 3] = uy * vz - uz * vy; FN[t * 3 + 1] = uz * vx - ux * vz; FN[t * 3 + 2] = ux * vy - uy * vx; }
  const U = new Float32Array(nT * 3);   // unit face normals
  for (let t = 0; t < nT; t++) { const x = FN[t * 3], y = FN[t * 3 + 1], z = FN[t * 3 + 2], L = Math.hypot(x, y, z) || 1; U[t * 3] = x / L; U[t * 3 + 1] = y / L; U[t * 3 + 2] = z / L; }
  const q = (v) => Math.round(v * 2000) + 16384, map = new Map();   // vertices at the same spot share a numeric key
  for (let k = 0; k < nT * 3; k++) { const kk = q(P[k * 3]) + q(P[k * 3 + 1]) * 32768 + q(P[k * 3 + 2]) * 1073741824; let l = map.get(kk); if (!l) map.set(kk, (l = [])); l.push(k); }
  const N = new Float32Array(P.length);
  for (const l of map.values()) for (const k of l) {
    const t = (k / 3) | 0; let x = 0, y = 0, z = 0;
    for (const k2 of l) { const t2 = (k2 / 3) | 0; if (U[t * 3] * U[t2 * 3] + U[t * 3 + 1] * U[t2 * 3 + 1] + U[t * 3 + 2] * U[t2 * 3 + 2] < cosC) continue; x += FN[t2 * 3]; y += FN[t2 * 3 + 1]; z += FN[t2 * 3 + 2]; }
    const L = Math.hypot(x, y, z) || 1; N[k * 3] = x / L; N[k * 3 + 1] = y / L; N[k * 3 + 2] = z / L;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}
function lineX(a, b, y) { return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); }
function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }
function box(w, h, d, mat, x, y, z, bev) { return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z); }

// Merge all meshes of a group by material (far fewer draw calls)
function bake(group) {
  group.updateMatrixWorld(true);
  const by = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [mat, list] of by) out.add(new THREE.Mesh(mergeGeometries(list, false), mat));
  return out;
}

/* ------------------------------------------------------------------ */
/* Wheels                                                              */
/* ------------------------------------------------------------------ */
function buildWheel(r, w, detail, sporty, side, rimMat = MATS.rim, offroad = false) {
  const g = new THREE.Group();
  const cyl = (rad, len, mat, z = 0, seg = 28) => { const m = mesh(new THREE.CylinderGeometry(rad, rad, len, seg), mat, 0, 0, z); m.rotation.x = Math.PI / 2; return m; };
  const tire = new THREE.Mesh(new THREE.TorusGeometry(r - w * 0.36, w * 0.36, 10, 28), MATS.tire);
  tire.scale.z = 1.38; g.add(tire);
  if (offroad) for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, tb = box(0.07, 0.05, w * 0.96, MATS.tire, Math.cos(a) * (r - 0.012), Math.sin(a) * (r - 0.012), (i % 2 ? 0.02 : -0.02)); tb.rotation.z = a; g.add(tb); }   // chunky all-terrain tread
  g.add(cyl(r * 0.80, w * 0.9, MATS.tire));
  const rr = r * (sporty ? 0.74 : 0.66);
  const face = side * w * 0.42;
  g.add(cyl(rr, 0.03, MATS.rimDark, face - side * 0.05));
  if (detail) {
    g.add(cyl(rr * 0.82, 0.02, MATS.chrome, face - side * 0.03));          // brake disc
    const cal = box(rr * 0.5, rr * 0.34, 0.05, MATS.caliper, -rr * 0.55, rr * 0.2, face - side * 0.015);
    if (sporty) g.add(cal);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.022, 6, 28), rimMat); ring.position.z = face; g.add(ring);
  const n = sporty ? 10 : 5;
  const spin = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const s = box(rr * 0.98, sporty ? 0.035 : 0.075, 0.03, rimMat, 0, 0, 0);
    const a = (i / n) * Math.PI * 2 + (sporty && i % 2 ? 0.16 : 0);
    s.position.set(Math.cos(a) * rr * 0.5, Math.sin(a) * rr * 0.5, face + side * 0.005); s.rotation.z = a; spin.add(s);
  }
  spin.add(cyl(rr * 0.2, 0.05, rimMat, face + side * 0.01, 12));
  g.add(spin);
  // calipers must not spin, so they stay out of the baked spinning part
  const spinning = new THREE.Group();
  const fixed = [];
  for (const c of [...g.children]) { if (c.material === MATS.caliper) fixed.push(c); else spinning.add(c); }
  const baked = bake(spinning);
  const pivot = new THREE.Group();
  pivot.add(baked); for (const f of fixed) pivot.add(f);
  pivot.userData.spin = baked;
  return pivot;
}

/* ------------------------------------------------------------------ */
/* Car body builder                                                    */
/* ------------------------------------------------------------------ */
// Build coordinates: x forward, y up, z lateral. Rotated at the end so the
// nose points to -Z (direction of travel).
const ARCH_GAP = 0.075;
// a thin panel shaped like `shape` (side-profile x, y) laid onto the body surface on side s
function decal(shape, mat, s, zAt, lift = 0.003) {
  const g = new THREE.ShapeGeometry(shape, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, s * (zAt(p.getX(i), p.getY(i)) + lift));
  if (s < 0) g.index.array.reverse?.(); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
// points of an arch opening (front to rear) in the side profile, from the sill line y0 up and over the wheel
function archPts(ax, cy, ra, y0, yMax = Infinity) {
  const a0 = Math.asin(Math.max(-1, Math.min(1, (y0 - cy) / ra))), pts = [], n = 14;
  pts.push([ax + ra * Math.cos(a0) + 0.04, y0, 0.03]);
  for (let i = 0; i <= n; i++) { const a = a0 + (Math.PI - 2 * a0) * i / n; pts.push([ax + ra * Math.cos(a), Math.min(yMax, cy + ra * Math.sin(a)), 0]); }
  pts.push([ax - ra * Math.cos(a0) - 0.04, y0, 0.03]);
  return pts;
}
function buildBody(b, mats, detail, cabin = false) {
  EDGE = COARSE ? 0.9 : cabin ? 0.5 : detail ? 0.2 : 0.45;   // traffic is seen from further away, and there is a lot of it
  const CH = mats.chrome || MATS.chrome;
  const g = new THREE.Group();
  const hl = b.L / 2, W = b.W;
  const K = b.boxy ? 0.3 : 1;      // boxy off-roaders: tight corners, near-vertical sides and glass
  const taper = (x) => { const t = Math.min(1, Math.abs(x) / hl); return 1 - (x > 0 ? 0.20 : 0.13) * K * Math.pow(t, x > 0 ? 3.2 : 4) - (b.midEngine && x > 0 ? 0.06 * t * t : 0); };
  const belt = Math.min(b.cowlH, b.beltR) - 0.03;
  const tumble = (v) => {
    v.z *= taper(v.x);
    if (v.y > belt) v.z *= 1 - (b.midEngine ? 0.30 : b.boxy ? 0.07 : 0.22) * Math.min(1, (v.y - belt) / (b.H - belt));
    // lower body tuck-in
    if (v.y < 0.42) v.z *= 1 - 0.05 * (0.42 - v.y) / 0.42;
  };

  // --- lower body ------------------------------------------------------
  const rearX = -hl;
  // height of the top surface (bonnet / rear deck) above an axle; low supercars have their wheel tops above it
  const skinAt = (x) => x > b.cowlX ? (x < hl - 0.28 ? lineY([b.cowlX, b.cowlH], [hl - 0.28, b.hoodH], x) : lineY([hl - 0.28, b.hoodH], [hl, b.noseH], x))
    : x < b.baseR ? lineY([rearX + 0.03, b.tailH], [b.baseR, b.beltR], x) : b.beltR;
  const body = roundedPath([
    [rearX + 0.10, b.c, 0.06], [rearX, b.c + 0.22, 0.10], [rearX + 0.03, b.tailH, 0.10],
    [b.baseR, b.beltR, 0.25],
    // cockpit version: the body is hollow where the cabin is, so the driver sees the dashboard, not the top of a solid block
    ...(cabin ? [[b.baseR + 0.12, 0.3, 0.05], [b.cowlX - 0.1, 0.3, 0.05]] : []),
    [b.cowlX, b.cowlH, 0.35],
    [hl - 0.28, b.hoodH, 0.30], [hl, b.noseH, 0.12], [hl - 0.04, b.c + 0.05, 0.08], [hl - 0.25, b.c, 0.05],
    // wheel arches cut out of the side, so the tyres sit in an opening instead of passing through the paint
    ...[hl - b.fo, hl - b.fo - b.wb].flatMap((ax) => archPts(ax, b.wheelR + 0.01, b.wheelR + ARCH_GAP, b.c, skinAt(ax) - 0.045)),
  ].map((p) => (p[2] ? [p[0], p[1], p[2] * K] : p)), 0.1 * K);
  const shell = mesh(warp(extrude(body, W, 0.09, 4, 10), tumble), mats.paint); g.add(shell); 
  // the real outer skin, found by ray: trim and lamps are seated on it instead of an approximate formula,
  // so nothing floats off the rounded edges or pokes through them
  const probe = skinProbe(shell.geometry.attributes.position.array);
  const skinZ = (x, y, s = 1) => probe(0, 1, 2, x, y, s);                            // side skin at (x, y): outermost z
  const skinX = (y, z, e) => probe(1, 2, 0, y, z, e);                                // nose (e = 1) or tail (e = -1) skin
  const skinY = (x, z) => probe(0, 2, 1, x, z, 1);                                  // bonnet / deck: highest y over (x, z)

  // --- greenhouse ------------------------------------------------------
  const G0 = [b.baseR + 0.02, b.beltR - 0.05], G1 = [b.roofR, b.H], G2 = [b.roofF, b.H - 0.015], G3 = [b.cowlX - 0.02, b.cowlH - 0.05];
  const gh = roundedPath([[...G0, 0.05], [...G1, 0.22 * K], [...G2, 0.22 * K], [...G3, 0.05]], 0.1 * K);
  const ghW = W - 0.10;
  g.add(mesh(warp(extrude(gh, ghW, 0.06, 3, 8), tumble), b.panel ? mats.paint : MATS.glass));
  if (b.panel) { // panel van: glass only at the cab
    const cab = roundedPath([[b.pillars[0] + 0.1, b.cowlH + 0.1], [b.pillars[0] + 0.1, b.H - 0.12], [G2[0] - 0.05, b.H - 0.12], [G3[0] - 0.12, b.cowlH + 0.1]], 0.05);
    g.add(mesh(warp(extrude(cab, ghW + 0.03, 0.0), tumble), MATS.glass));
    const ws = box(0.05, (b.H - b.cowlH) * 0.75, ghW * 0.86, MATS.glass, 0, 0, 0);
    ws.position.set((G2[0] + G3[0]) / 2 + 0.02, (b.H + b.cowlH) / 2, 0); ws.rotation.z = -Math.atan2(G3[0] - G2[0], b.H - b.cowlH); g.add(ws);
  } else {
    // roof panel
    const roof = roundedPath([[G1[0] - 0.06, b.H - 0.06], [G1[0] + 0.06, b.H + 0.02], [G2[0] - 0.06, b.H + 0.008], [G2[0] + 0.07, b.H - 0.07]], 0.03);
    g.add(mesh(warp(extrude(roof, ghW + 0.03, 0.03, 2), tumble), cabin ? MATS.black : mats.roof));
    // side frames with window cut-outs
    const yb = Math.max(G0[1], G3[1]) + 0.07, yt = b.H - 0.085;
    const xr = (y) => lineX(G0, G1, y) + 0.13, xf = (y) => lineX(G3, G2, y) - 0.10;
    const frame = roundedPath([[...G0, 0.05], [...G1, 0.22], [...G2, 0.22], [...G3, 0.05]], 0.1);
    const cuts = [xr(yb), ...[...(b.pillars || [])].sort((p, q) => p - q), xf(yb)];
    for (let i = 0; i < cuts.length - 1; i++) {
      const first = i === 0, last = i === cuts.length - 2;
      const x0 = first ? null : cuts[i] + 0.045, x1 = last ? null : cuts[i + 1] - 0.045;
      const pts = [
        [first ? xr(yb) : x0, yb], [first ? Math.min(xr(yt), (x1 ?? xf(yt)) - 0.05) : x0, yt],
        [last ? Math.max(xf(yt), (x0 ?? xr(yt)) + 0.05) : x1, yt], [last ? xf(yb) : x1, yb],
      ];
      if (pts[3][0] - pts[0][0] < 0.12) continue;
      frame.holes.push(roundedPath(pts, 0.04, THREE.Path));
    }
    for (const s of [-1, 1]) {
      const fg = extrude(frame, 0.03, 0, 1, 8); fg.translate(0, 0, s * (ghW / 2 + 0.012));
      g.add(mesh(warp(fg, tumble), cabin ? MATS.black : mats.roof));
    }
  }

  // --- dark lower trim --------------------------------------------------
  const zAt = (x, y = 0.5) => { const v = new THREE.Vector3(x, y, W / 2); tumble(v); return v.z; };
  { const xm = hl - b.fo - b.wb / 2, zs = Math.min(zAt(xm - b.wb * 0.3, b.c + 0.05), zAt(xm + b.wb * 0.3, b.c + 0.05));
    g.add(box(b.wb - b.wheelR * 2 - 0.24, 0.08, zs * 2 + 0.008, MATS.black, xm, b.c + 0.035, 0)); }                 // skirts
  g.add(box(0.24, 0.035, Math.min(W * 0.84, zAt(hl - 0.15, b.c) * 2), MATS.black, hl - 0.16, b.c + 0.0, 0));      // splitter
  g.add(box(0.2, 0.13, W * 0.62, MATS.black, rearX + 0.13, b.c + 0.075, 0));                                   // diffuser

  // --- wheel arches -----------------------------------------------------
  const axF = hl - b.fo, axR = axF - b.wb;
  for (const ax of [axF, axR]) for (const s of [-1, 1]) {
    // dark wheel well behind the opening: its outer cap sits just inside the tyre's inner edge
    const z0 = zAt(ax, 0.3) - 0.34, dep = 0.30;
    // on a low supercar the wheel top is above the bonnet line, so both are trimmed to stay under the skin
    const under = (geo) => { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const t = skinY(P.getX(i), P.getZ(i)); if (t !== null && P.getY(i) > t - 0.02) P.setY(i, t - 0.02); } geo.computeVertexNormals(); return geo; };
    const wg = new THREE.CylinderGeometry(b.wheelR + ARCH_GAP, b.wheelR + ARCH_GAP, dep, 26, 3); wg.rotateX(Math.PI / 2); wg.translate(ax, b.wheelR + 0.01, s * (z0 - dep / 2));
    g.add(new THREE.Mesh(under(wg), MATS.black));
    // half-tube liner over the top of the tyre so the opening does not show daylight
    const zo = Math.min(zAt(ax, 0.3), zAt(ax, b.wheelR * 2 + 0.05), zAt(ax - b.wheelR, 0.5), zAt(ax + b.wheelR, 0.5)) - 0.015;
    const lg = new THREE.CylinderGeometry(b.wheelR + ARCH_GAP - 0.005, b.wheelR + ARCH_GAP - 0.005, zo - z0, 22, 3, true, Math.PI / 2 - 0.2, Math.PI + 0.4);
    lg.rotateX(Math.PI / 2); lg.translate(ax, b.wheelR + 0.01, s * (zo + z0) / 2); g.add(new THREE.Mesh(under(lg), MATS.wellLiner));
    const need = b.wheelR + 0.01 + b.wheelR + ARCH_GAP + 0.03 - skinAt(ax);
    if (need > 0) {   // raised wing over the wheel, the way a real supercar's front and rear wings sit proud of the bonnet
      const R0 = b.wheelR + ARCH_GAP, R1 = R0 + 0.035 + need, cy = b.wheelR + 0.01, sk = skinAt(ax) - 0.06;
      const a0 = Math.asin(Math.max(-1, Math.min(1, (sk - cy) / R1))), a1 = Math.asin(Math.max(-1, Math.min(1, (sk - cy) / R0)));
      const sh = new THREE.Shape(); sh.absarc(0, 0, R1, a0, Math.PI - a0, false); sh.absarc(0, 0, R0, Math.PI - a1, a1, true); sh.closePath();
      const dw = 0.5, fg = new THREE.ExtrudeGeometry(sh, { depth: dw, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 3, curveSegments: 20, steps: 8 });
      // the inner side melts down into the bonnet, so the wing reads as one smooth swelling, not a hump stuck on
      warp(fg, (v) => { const t = s > 0 ? 1 - v.z / dw : v.z / dw, k = Math.pow(Math.max(0, Math.min(1, t)), 1.6), y = v.y + cy;
        if (y > sk) v.y = sk - cy + (y - sk) * (1 - k); });
      const zr = Math.min(zAt(ax, cy + R1 * 0.7), zAt(ax - R0, 0.6), zAt(ax + R0, 0.6));
      const fm = new THREE.Mesh(fg, mats.paint); fm.position.set(ax, cy, s > 0 ? zr - dw : -zr); g.add(fm);
    }
    if (b.flare && !b.midEngine) {   // flared arch: a lip laid on the body side around the opening
      const pts = []; for (let i = 0; i <= 20; i++) { const an = 0.05 + (Math.PI - 0.1) * i / 20, R = b.wheelR + ARCH_GAP + 0.015, x = ax + Math.cos(an) * R, y = b.wheelR + 0.01 + Math.sin(an) * R;
        if (y < b.c + 0.05 || y > skinAt(x) - 0.05) continue; pts.push(new THREE.Vector3(x, y, s * (zAt(x, y) + 0.004))); }   // stops where the bonnet or a raised wing starts
      if (pts.length > 3) { const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, Math.min(0.03, 0.012 + b.flare * 0.25), 6, false); tg.scale(1, 1, 0.45); tg.translate(0, 0, s * (zAt(ax, 0.6) + 0.004) * 0.55); g.add(new THREE.Mesh(tg, mats.paint)); }
    }
  }

  // --- front -----------------------------------------------------------
  const fx = hl - 0.03, zh = zAt(hl - 0.2, b.noseH) - 0.30;
  const HL = (w, h, y, z, xo = 0, m = MATS.head) => { y = Math.min(y, lampTop - (h + 0.03) / 2); for (const s of [-1, 1]) {
    g.add(box(0.13, h + 0.03, w + 0.04, MATS.lampHouse, fx - 0.18 + xo, y, s * (z - 0.05)));
    g.add(box(0.14, Math.max(0.014, h * 0.32), w * 0.9, m, fx - 0.17 + xo, y + h * 0.22, s * (z - 0.05)));
    g.add(box(0.14, Math.max(0.01, h * 0.18), w * 0.35, m, fx - 0.172 + xo, y - h * 0.18, s * (z - 0.05 + w * 0.22))); } };
  const hoodAt = (x) => lineY([hl - 0.28, b.hoodH], [hl, b.noseH], x), lampTop = hoodAt(fx - 0.18) - 0.02;
  const hy0 = (b.hoodH + b.noseH) / 2 + 0.04, hy = Math.min(hy0, lampTop - 0.07);
  switch (b.head) {
    case 'slim': HL(0.46, 0.07, hy + 0.01, zh); HL(0.40, 0.025, hy - 0.06, zh, 0.01); break;
    case 'angular': HL(0.50, 0.09, hy + 0.01, zh); HL(0.20, 0.05, hy - 0.07, zh + 0.14, 0.005); break;
    case 'big': HL(0.42, 0.11, hy + 0.02, zh); HL(0.40, 0.02, hy - 0.10, zh, 0.01); break;
    case 'y': HL(0.44, 0.045, hy + 0.03, zh - 0.02, -0.06); HL(0.16, 0.035, hy - 0.03, zh + 0.12, -0.02); break;
    case 'quad': for (const o of [-0.20, -0.07, 0.06, 0.19]) HL(0.095, 0.075, hy + 0.02, zh + o - 0.02, -0.03); break;
    case 'round': {   // round lamps with a DRL ring (off-roaders and the rear-engined coupes)
      const rr = b.boxy ? 0.11 : 0.1, lx = b.rearEngine ? hl - 0.12 : fx + 0.05, ly = b.rearEngine ? hoodAt(lx) - 0.02 : Math.min(hy + 0.02, lampTop - rr);
      for (const sd of [-1, 1]) { const lz = sd * (b.rearEngine ? zAt(lx, ly) - 0.2 : zh - 0.02);
        const hs = mesh(new THREE.CylinderGeometry(rr + 0.02, rr + 0.03, 0.12, 24), MATS.lampHouse, lx - 0.05, ly, lz); hs.rotation.z = Math.PI / 2 + (b.rearEngine ? 0.5 : 0); g.add(hs);
        const ln = mesh(new THREE.CylinderGeometry(rr * 0.55, rr * 0.55, 0.125, 18), MATS.head, lx - 0.048, ly, lz); ln.rotation.z = hs.rotation.z; g.add(ln);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rr * 0.85, 0.012, 6, 28), MATS.head); ring.rotation.y = Math.PI / 2; ring.rotation.x = 0; ring.position.set(lx + 0.012 - (b.rearEngine ? 0.03 : 0), ly + (b.rearEngine ? 0.02 : 0), lz); if (b.rearEngine) ring.rotation.z = -0.5; g.add(ring); }
      break; }
    default: HL(0.42, 0.11, hy, zh);
  }
  const gy = b.noseH - 0.03;
  switch (b.grille) {
    case 'kidney':
      for (const s of [-1, 1]) {
        const kk = b.kidney || 1, ky = gy + 0.01 + (kk - 1) * 0.12;
        g.add(box(0.095, 0.36 * kk, 0.3 * Math.sqrt(kk), CH, fx - 0.035, ky, s * 0.17 * Math.sqrt(kk)));                      // frame
        g.add(box(0.1, 0.32 * kk, 0.26 * Math.sqrt(kk), MATS.black, fx - 0.03, ky, s * 0.17 * Math.sqrt(kk)));                // mesh
        for (let k = -2; k <= 2; k++) g.add(box(0.102, 0.3 * kk, 0.012, MATS.lampHouse, fx - 0.028, ky, s * 0.17 * Math.sqrt(kk) + k * 0.05));
      }
      g.add(box(0.1, 0.13, W * 0.24, MATS.black, fx - 0.06, b.c + 0.17, W * 0.3)); g.add(box(0.1, 0.13, W * 0.24, MATS.black, fx - 0.06, b.c + 0.17, -W * 0.3));
      break;
    case 'hex':
      g.add(box(0.10, 0.36, W * 0.44, MATS.black, fx - 0.03, gy - 0.02, 0));
      g.add(box(0.11, 0.025, W * 0.46, CH, fx - 0.03, gy + 0.165, 0));
      for (const s of [-1, 1]) g.add(box(0.10, 0.22, W * 0.17, MATS.black, fx - 0.07, b.c + 0.2, s * W * 0.36));
      break;
    case 'chrome':
      g.add(box(0.10, 0.34, W * 0.40, CH, fx - 0.03, gy + 0.03, 0));
      for (let i = -5; i <= 5; i++) g.add(box(0.11, 0.30, 0.022, MATS.black, fx - 0.028, gy + 0.03, i * W * 0.034));
      g.add(box(0.03, 0.09, 0.03, CH, hl - 0.2, b.hoodH + 0.045, 0)); // hood ornament
      g.add(box(0.10, 0.10, W * 0.7, MATS.black, fx - 0.06, b.c + 0.14, 0)); g.add(box(0.11, 0.02, W * 0.72, CH, fx - 0.055, b.c + 0.2, 0));
      break;
    case 'intakes':
      for (const s of [-1, 1]) { const m = box(0.12, 0.17, W * 0.26, MATS.black, fx - 0.06, b.c + 0.17, s * W * 0.29); m.rotation.x = s * 0.25; g.add(m); }
      g.add(box(0.12, 0.08, W * 0.2, MATS.black, fx - 0.05, b.c + 0.13, 0));
      break;
    case 'horseshoe': {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 20, Math.PI), CH); t.rotation.y = Math.PI / 2; t.position.set(fx + 0.01, gy + 0.0, 0); g.add(t);
      g.add(box(0.03, 0.2, 0.025, CH, fx + 0.01, gy - 0.1, 0.17)); g.add(box(0.03, 0.2, 0.025, CH, fx + 0.01, gy - 0.1, -0.17));
      const c = mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.08, 20), MATS.black, fx - 0.035, gy, 0); c.rotation.z = Math.PI / 2; g.add(c);
      g.add(box(0.08, 0.2, 0.33, MATS.black, fx - 0.035, gy - 0.1, 0));
      for (const s of [-1, 1]) g.add(box(0.1, 0.2, W * 0.24, MATS.black, fx - 0.07, b.c + 0.18, s * W * 0.31));
      break; }
    case 'slats':
      g.add(box(0.06, 0.42, W * 0.44, mats.paint, fx + 0.02, gy - 0.26, 0));
      g.add(box(0.07, 0.36, W * 0.4, MATS.black, fx + 0.025, gy - 0.26, 0));
      for (let k = 0; k < 3; k++) g.add(box(0.08, 0.035, W * 0.4, mats.paint, fx + 0.03, gy - 0.38 + k * 0.12, 0));
      g.add(box(0.14, 0.2, W * 0.92, MATS.black, fx - 0.02, b.c + 0.22, 0));                       // steel bumper
      for (const sd of [-1, 1]) g.add(box(0.06, 0.06, 0.06, MATS.amber, fx + 0.0, b.c + 0.3, sd * W * 0.38));
      break;
    case 'pana':
      g.add(box(0.1, 0.36, W * 0.5, MATS.black, fx - 0.04, gy - 0.02, 0));
      for (let k = -7; k <= 7; k++) g.add(box(0.11, 0.33, 0.016, CH, fx - 0.035, gy - 0.02, k * W * 0.032));
      for (const sd of [-1, 1]) g.add(box(0.12, 0.17, W * 0.2, MATS.black, fx - 0.06, b.c + 0.15, sd * W * 0.36));
      break;
    case 'vw':
      g.add(box(0.10, 0.07, W * 0.62, MATS.black, fx - 0.03, gy + 0.06, 0));
      g.add(box(0.105, 0.012, W * 0.64, mats.accent || CH, fx - 0.028, gy + 0.02, 0));
      g.add(box(0.11, 0.2, W * 0.7, MATS.black, fx - 0.05, b.c + 0.17, 0));
      for (const s of [-1, 1]) g.add(box(0.1, 0.12, 0.2, MATS.black, fx - 0.06, b.c + 0.16, s * W * 0.42));
      break;
    default:
      g.add(box(0.10, 0.12, W * 0.5, MATS.black, fx - 0.03, gy + 0.02, 0)); g.add(box(0.10, 0.12, W * 0.62, MATS.black, fx - 0.05, b.c + 0.15, 0));
  }

  // --- rear ------------------------------------------------------------
  const rx = rearX + 0.03, zt = zAt(rearX + 0.2, b.tailH) - 0.27, ty = b.tailH - 0.13;
  const TL = (w, h, y, z) => { for (const s of [-1, 1]) { g.add(box(0.12, h + 0.025, w + 0.03, MATS.tailHouse, rx + 0.035, y, s * z)); g.add(box(0.122, Math.max(0.012, h * 0.45), w * 0.92, mats.tail, rx + 0.04, y + h * 0.1, s * z)); } };
  switch (b.tail) {
    case 'L': TL(0.46, 0.055, ty + 0.02, zt); TL(0.07, 0.13, ty - 0.03, zt + 0.19); break;
    case 'bar': g.add(box(0.118, 0.04, W * 0.86, MATS.tailHouse, rx + 0.035, ty + 0.02, 0)); g.add(box(0.12, 0.014, W * 0.84, mats.tail, rx + 0.04, ty + 0.02, 0)); TL(0.36, 0.07, ty - 0.035, zt + 0.04); break;
    case 'y': TL(0.42, 0.04, ty + 0.03, zt); TL(0.16, 0.035, ty - 0.03, zt + 0.12); g.add(box(0.1, 0.1, W * 0.5, MATS.black, rx + 0.03, ty, 0)); break;
    default: TL(0.34, 0.14, ty, zt + 0.04);
  }
  g.add(box(0.03, 0.02, 0.3, mats.tail, b.midEngine || b.pillars.length > 1 ? b.roofR - 0.05 : b.baseR + 0.1, b.midEngine || b.pillars.length > 1 ? b.H - 0.04 : b.beltR + 0.03, 0)); // third brake light
  const ex = (z, r, y = b.c + 0.1) => { const m = mesh(new THREE.CylinderGeometry(r, r, 0.14, 12), CH, rx + 0.0, y, z); m.rotation.z = Math.PI / 2; g.add(m);
    const k = mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.141, 12), MATS.black, rx - 0.004, y, z); k.rotation.z = Math.PI / 2; g.add(k); };
  switch (b.exhaust) {
    case 'quad': for (const z of [-0.62, -0.47, 0.47, 0.62]) ex(z, 0.055); break;
    case 'oval': for (const s of [-1, 1]) { const m = box(0.14, 0.08, 0.24, CH, rx, b.c + 0.1, s * W * 0.3); g.add(m); g.add(box(0.141, 0.055, 0.2, MATS.black, rx - 0.004, b.c + 0.1, s * W * 0.3)); } break;
    case 'center2': ex(-0.12, 0.07, b.c + 0.2); ex(0.12, 0.07, b.c + 0.2); break;
    case 'center1': ex(-0.09, 0.06, b.c + 0.34); ex(0.09, 0.06, b.c + 0.34); ex(0, 0.06, b.c + 0.22); break;
  }
  switch (b.wing) {
    case 'lip': g.add(box(0.12, 0.025, W * 0.78, b.midEngine ? MATS.black : mats.paint, rearX + 0.1, b.tailH + 0.035, 0)); break;
    case 'roof': { const m = box(0.3, 0.03, W * 0.7, mats.paint, b.roofR - 0.2, b.H - 0.02, 0); m.rotation.z = 0.12; g.add(m); break; }
    case 'wing':
      { const blade = box(0.3, 0.022, W * 0.86, MATS.black, rearX + 0.26, b.tailH + 0.2, 0); blade.rotation.z = -0.08; g.add(blade); }
      for (const s of [-1, 1]) { g.add(box(0.12, 0.17, 0.025, MATS.black, rearX + 0.3, b.tailH + 0.1, s * W * 0.27)); g.add(box(0.32, 0.08, 0.015, MATS.black, rearX + 0.26, b.tailH + 0.21, s * W * 0.43)); }
      break;
  }
  if (b.wing === 'swan') {   // big wing mounted from above on swan-neck stays, at roof height
    const wy = b.H - 0.02, wx = rearX + 0.32;
    const blade = box(0.36, 0.03, W * 0.92, MATS.black, wx, wy, 0); blade.rotation.z = -0.12; g.add(blade);
    for (const sd of [-1, 1]) { g.add(box(0.42, 0.16, 0.018, MATS.black, wx, wy - 0.02, sd * W * 0.46));
      const st = box(0.05, wy - b.tailH + 0.05, 0.03, MATS.black, wx + 0.05, (wy + b.tailH) / 2 + 0.02, sd * W * 0.2); st.rotation.z = 0.25; g.add(st); }
  }
  if (b.spare) {   // spare wheel on the side-hinged tailgate
    const sp = mesh(new THREE.CylinderGeometry(b.wheelR * 0.92, b.wheelR * 0.92, 0.26, 24), MATS.tire, rearX - 0.13, b.c + 0.55 + b.wheelR * 0.5, 0); sp.rotation.z = Math.PI / 2; g.add(sp);
    const cv = mesh(new THREE.CylinderGeometry(b.wheelR * 0.62, b.wheelR * 0.62, 0.03, 24), mats.paint, rearX - 0.27, sp.position.y, 0); cv.rotation.z = Math.PI / 2; g.add(cv);
    const rg = mesh(new THREE.CylinderGeometry(b.wheelR * 0.66, b.wheelR * 0.66, 0.025, 24), CH, rearX - 0.262, sp.position.y, 0); rg.rotation.z = Math.PI / 2; g.add(rg);
  }
  if (b.rack) {    // roof rack with an LED light bar
    const rl = (b.roofF - b.roofR), rmx = (b.roofF + b.roofR) / 2, rz = (W / 2 - 0.05) * (1 - (b.boxy ? 0.07 : 0.22)) - 0.12;
    for (const sd of [-1, 1]) g.add(box(rl * 0.92, 0.05, 0.04, MATS.black, rmx, b.H + 0.07, sd * rz));
    for (let k = 0; k < 4; k++) g.add(box(0.04, 0.035, rz * 2, MATS.black, b.roofR + 0.1 + k * (rl - 0.2) / 3, b.H + 0.08, 0));
    for (const sd of [-1, 1]) for (const yy of [0.025]) g.add(box(0.04, 0.07 + yy, 0.04, MATS.black, rmx + sd * rl * 0.4, b.H + 0.035, rz));
    g.add(box(0.08, 0.07, rz * 1.6, MATS.lampHouse, b.roofF - 0.06, b.H + 0.12, 0)); g.add(box(0.085, 0.035, rz * 1.5, MATS.head, b.roofF - 0.058, b.H + 0.12, 0));
  }
  if (b.midEngine) { // engine cover louvres + side intakes
    for (let i = 0; i < 4; i++) { const x = b.roofR - 0.3 - i * 0.22;
      const m = box(0.11, 0.012, W * 0.32, MATS.black, x, lineY(G1, G0, x) + 0.012, 0); m.rotation.z = Math.atan2(G1[1] - G0[1], G1[0] - G0[0]); g.add(m); }
    // side intake ahead of the rear wheel: a wedge-shaped dark opening that follows the body surface
    const x0 = axR + b.wheelR + 0.12, y0 = 0.36;
    const sh = roundedPath([[x0, y0, 0.03], [x0 + 0.62, y0 + 0.24, 0.05], [x0 + 0.12, y0 + 0.27, 0.04], [x0 - 0.02, y0 + 0.14, 0.03]], 0.03);
    for (const s of [-1, 1]) g.add(decal(sh, MATS.black, s, zAt, 0.004));
  }
  if (b.cLine) for (const s of [-1, 1]) { // signature C-shaped side line
    // traced on the real skin; where it would cross an opening or the rounded shoulder the line stops
    let pts = []; const flush = () => { if (pts.length > 3) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.011, 6, false), CH)); pts = []; };
    for (let i = 0; i <= 40; i++) { const a = Math.PI * (0.35 + 1.25 * i / 40), x = -0.28 + Math.cos(a) * 0.5, y = 0.64 + Math.sin(a) * 0.34, z = skinZ(x, y, s);
      if (z === null || Math.abs(z) < zAt(x, y) - 0.06) { flush(); continue; } pts.push(new THREE.Vector3(x, y, z + s * 0.006)); }
    flush();
  }
  if (b.chromeTrim) {
    for (const s of [-1, 1]) g.add(box(b.L * 0.5, 0.025, 0.02, CH, (b.cowlX + b.baseR) / 2, belt + 0.01, s * (zAt(0, belt) + 0.003)));
    g.add(box(0.05, 0.03, W * 0.8, CH, rearX + 0.02, b.c + 0.28, 0));
  }

  // --- mirrors, plates, handles ------------------------------------------
  for (const s of [-1, 1]) {
    const mz = zAt(b.cowlX - 0.25, b.cowlH) ;
    const mm = mats.roof === mats.paint ? mats.paint : MATS.black;
    if (!cabin) { const cap = mesh(new THREE.SphereGeometry(1, 14, 10), mm, b.cowlX - 0.3, b.cowlH + 0.085, s * (mz + 0.13)); cap.scale.set(0.075, 0.05, 0.1); g.add(cap);
      g.add(box(0.06, 0.025, 0.1, mm, b.cowlX - 0.28, b.cowlH + 0.05, s * (mz + 0.05))); }
    if (detail && !b.midEngine) for (const hx of [b.cowlX - 1.05, b.cowlX - 1.95].slice(0, b.pillars.length ? 2 : 1))
      g.add(box(0.2, 0.025, 0.02, mats.paint, hx, belt - 0.07, s * (zAt(hx, belt - 0.07) + 0.006)));
  }
  g.add(box(0.02, 0.115, 0.52, mats.plate, rearX - 0.002 + (b.midEngine ? 0.02 : 0), b.c + (b.midEngine ? 0.42 : 0.36), 0));
  g.add(box(0.02, 0.115, 0.52, mats.plate, hl + 0.0, b.c + 0.15, 0));

  // indicators: separate meshes toggled at runtime
  const ind = { l: [], r: [] };
  for (const [s, key] of [[-1, 'l'], [1, 'r']]) {
    const a = box(0.06, 0.05, 0.14, MATS.amber, rearX + 0.02, ty - 0.02, s * (zt + 0.2));
    const m = box(0.06, 0.03, 0.03, MATS.amber, b.cowlX - 0.3, b.cowlH + 0.07, s * (zAt(b.cowlX - 0.25, b.cowlH) + 0.17));
    const f = box(0.06, 0.04, 0.12, MATS.amber, hl - 0.06, hy - 0.02, s * (zh + 0.2));
    ind[key].push(a, m, f);
  }
  // seat every lamp on the skin: tilt it to the local slope and sit it just proud of the paint
  const lamps = new Set([MATS.lampHouse, MATS.head, MATS.tailHouse, mats.tail, MATS.amber]);
  for (const m of g.children) {
    if (!m.isMesh || !lamps.has(m.material) || m.geometry.type !== 'BoxGeometry') continue;
    const e = m.position.x > 0 ? 1 : -1; if (Math.abs(m.position.x) < hl - 0.6 || m.rotation.x || m.rotation.y || m.rotation.z) continue;
    const { width: dx, height: hy, depth: wz } = m.geometry.parameters, y = m.position.y, z = m.position.z;
    const c = skinX(y, z, e); if (c === null) continue;
    const up = skinX(y + hy * 0.4, z, e) ?? c, dn = skinX(y - hy * 0.4, z, e) ?? c, out = Math.abs(z) > 0.01 ? Math.sign(z) : 1;
    const so = skinX(y, z + out * wz * 0.4, e) ?? c, si = skinX(y, z - out * wz * 0.4, e) ?? c;
    const lens = m.material === MATS.head || m.material === mats.tail || m.material === MATS.amber;
    m.rotation.z = -Math.atan2(up - dn, hy * 0.8); m.rotation.y = Math.atan2((so - si) * out, wz * 0.8);
    m.position.x = c - e * (dx / 2 - (lens ? 0.008 : 0.004));
    // and no wider than the body there: trim the outer edge back inside the side skin
    const side = skinZ(c - e * 0.03, y, out); if (side !== null && Math.abs(z) > 0.01) { const lim = Math.abs(side) - 0.012 - Math.abs(z);
      if (lim < wz / 2) { const nw = Math.max(0.02, wz / 2 + lim); m.scale.z = nw / wz; m.position.z = z - out * (wz - nw) / 2; } }
    // and no taller than the body over it: a deep housing behind a sloping nose must not break through the bonnet
    let top = Infinity; const x0 = m.position.x;
    for (const fx of [-0.5, 0, 0.5]) for (const fz of [-0.5, 0, 0.5]) { const t = skinY(x0 + fx * dx, m.position.z + fz * wz * m.scale.z); if (t !== null) top = Math.min(top, t); }
    const lift = Math.abs(Math.sin(m.rotation.z)) * dx / 2;          // a tilted box reaches higher at one end
    if (top < Infinity && y + hy / 2 + lift > top - 0.012) {
      const room = top - 0.012 - lift - (y - hy / 2);
      if (room >= Math.max(0.012, hy * 0.45)) { m.scale.y = room / hy; m.position.y = y - (hy - room) / 2; }
      else { const nh = Math.max(0.012, hy * 0.45); m.scale.y = nh / hy; m.position.y = top - 0.012 - lift - nh / 2; }
    }
  }
  return { g, ind, axF, axR, zAt };
}
function lineY(a, b, x) { return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }

function assemble(b, mats, detail, sporty) {
  const { g, ind, axF, axR, zAt } = buildBody(b, mats, detail);
  if (sporty && detail) { // the player car also gets a hollow-cabin body for the cockpit view
    const cb = buildBody(b, mats, detail, true).g; cb.rotation.y = Math.PI / 2; const h = new THREE.Group(); h.add(cb); mats.cabinBody = bake(h); mats.cabinBody.visible = false;
  }
  g.rotation.y = Math.PI / 2;
  const holder = new THREE.Group(); holder.add(g);
  const car = new THREE.Group();
  const baked = bake(holder);
  car.add(baked);
  // indicators
  const indHolder = new THREE.Group(); indHolder.rotation.y = Math.PI / 2;
  for (const k of ['l', 'r']) for (const m of ind[k]) { m.visible = false; indHolder.add(m); }
  car.add(indHolder);
  // wheels
  const tw = b.tyreW || (sporty ? 0.30 : 0.22);
  const wheels = [], front = [];
  for (const [ax, isF] of [[axF, true], [axR, false]]) for (const s of [-1, 1]) {
    const w = buildWheel(b.wheelR, tw, detail, sporty, s, mats.rim, b.offroad);
    const steer = new THREE.Group();
    steer.position.set(s * (zAt(ax, 0.3) - tw * 0.5 - 0.005), b.wheelR, -ax);
    w.rotation.y = Math.PI / 2;             // wheel axis: z -> x
    steer.add(w); car.add(steer); wheels.push(w.userData.spin); if (isF) front.push(steer);
  }
  if (mats.cabinBody) car.add(mats.cabinBody);
  car.userData = { wheels, front, ind, body: baked, cabinBody: mats.cabinBody || null, L: b.L, W: b.W, H: b.H, wheelR: b.wheelR };
  return car;
}

/* blob shadow under every car */
let shadowTex;
function shadowMesh(L, W) {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 6, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, L * 1.45), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 1; m.userData.isShadow = true;
  return m;
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */
const RIM_BLACK = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.35, metalness: 0.7 });
const CHROME_BLACK = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.2, metalness: 0.9 });
function paintFinish(m, spec, i) {
  const matte = spec.matte && spec.matte[i];
  m.roughness = matte ? 0.62 : 0.32; m.clearcoat = matte ? 0 : 1; m.metalness = matte ? 0.25 : 0.55; m.needsUpdate = true;
}
/* garage styling: rims, a wing and a livery (src/career.js keeps what is bought) */
export const RIM_STYLES = ['STOCK', 'BLACK', 'GOLD', 'BRONZE', 'WHITE'];
export const WING_STYLES = ['STOCK', 'DUCKTAIL', 'GT WING'];
export const LIVERIES = ['NONE', 'STRIPES', 'WIDE STRIPE', 'SIDE STRIPE', 'TWO-TONE', 'CANDY CANE'];
export const ROOF_STYLES = ['NONE', 'XMAS TREE'];
const RIM_MATS = [null, RIM_BLACK,
  new THREE.MeshStandardMaterial({ color: 0xc9a03a, roughness: 0.28, metalness: 0.95 }),
  new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.32, metalness: 0.85 }),
  new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.35, metalness: 0.3 })];
function addWing(car, b, kind, paint) {
  const W = b.W, z = b.L / 2;
  if (kind === 1) { const d = box(W * 0.78, 0.045, 0.2, paint, 0, b.tailH + 0.035, z - 0.14); d.rotation.x = -0.3; car.add(d); return; }
  const carbon = MATS.black, y = b.tailH + 0.3, blade = box(W * 0.9, 0.03, 0.3, carbon, 0, y, z - 0.28); blade.rotation.x = 0.1; car.add(blade);
  for (const sx of [-1, 1]) { car.add(box(0.03, 0.3, 0.16, carbon, sx * W * 0.24, b.tailH + 0.15, z - 0.26)); car.add(box(0.015, 0.1, 0.34, carbon, sx * W * 0.45, y + 0.01, z - 0.28)); }
}
// a little Christmas tree strapped to the roof, with a star and baubles
function addRoofTree(car, b) {
  const g = new THREE.Group(), green = new THREE.MeshLambertMaterial({ color: 0x1f6a34 }), y0 = (b.H || 1.4) + 0.02;
  for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.42 - k * 0.11, 0.42, 8), green); c.position.y = 0.26 + k * 0.24; g.add(c); }
  const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), new THREE.MeshBasicMaterial({ color: 0xffe066 })); st.position.y = 1.04; g.add(st);
  const cols = [0xff3040, 0xffd34a, 0x3aa0ff]; for (let k = 0; k < 9; k++) { const a = k * 2.3, h = 0.15 + (k % 3) * 0.24, r = 0.36 - (k % 3) * 0.1, m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: cols[k % 3] })); m.position.set(Math.cos(a) * r, h + 0.06, Math.sin(a) * r); g.add(m); }
  const strap = new THREE.Mesh(new THREE.BoxGeometry(b.W * 0.86, 0.03, 0.06), MATS.black); strap.position.y = 0.05; g.add(strap);
  g.scale.setScalar(0.72); g.position.set(0, y0 - 0.05, 0.3); car.add(g);
}
// stripes and two-tone are drawn in the paint shader from the body's own coordinates, so they follow any shape
function livery(paint, b, kind) {
  const u = { uDmg: { value: 0 }, uHalfL: { value: b.L / 2 }, uLiv: { value: kind }, uLivCol: { value: new THREE.Color(0xf2f2f2) }, uDim: { value: new THREE.Vector4(b.W / 2, b.noseH * 0.92, b.c + (b.beltR - b.c) * 0.5, b.c + 0.36) } };
  paint.userData.livery = u;
  paint.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLivPos;').replace('#include <common>', '#include <common>\nuniform float uDmg; uniform float uHalfL;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLivPos = position;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLivPos; varying float vDent;\nuniform float uLiv; uniform vec3 uLivCol; uniform vec4 uDim; uniform float uDmg; uniform float uHalfL;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float ax = abs(vLivPos.x), y = vLivPos.y, m = 0.0;
        if (uLiv > 0.5 && uLiv < 1.5) m = step(0.09, ax) * step(ax, 0.23) * step(uDim.y, y);
        else if (uLiv > 1.5 && uLiv < 2.5) m = step(ax, 0.3) * step(uDim.y, y);
        else if (uLiv > 2.5 && uLiv < 3.5) m = step(uDim.x * 0.78, ax) * step(uDim.z, y) * step(y, uDim.z + 0.085);
        else if (uLiv > 3.5 && uLiv < 4.5) m = step(y, uDim.w);
        else if (uLiv > 5.5) m = step(0.5, fract((vLivPos.x * 0.7 + vLivPos.z) * 1.6)) * step(uDim.y * 0.6, y);
        else if (uLiv > 4.5) m = max(step(0.07, ax) * step(ax, 0.19) * step(uDim.y, y), step(uDim.x * 0.78, ax) * step(uDim.z - 0.02, y) * step(y, uDim.z + 0.12));
        diffuseColor.rgb = mix(diffuseColor.rgb, uLivCol, m);
        // scraped paint only where the car was hit: streaks along the panel down to grey primer, and grime in the creases
        float sc = smoothstep(0.3, 0.85, vDent), row = floor(vLivPos.y * 160.0 + sin(vLivPos.z * 3.0) * 2.0);
        float hs = fract(sin(row * 12.9898 + floor(vLivPos.x * 2.0) * 7.1) * 43758.5), h2 = fract(hs * 91.7);
        float seg = step(fract(vLivPos.z * (1.2 + h2 * 2.5) + hs * 7.0), 0.2 + 0.55 * h2) * step(1.0 - sc * 0.45, hs);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42, 0.43, 0.45), vec3(0.78, 0.79, 0.8), step(0.75, h2)), seg * 0.7 + sc * 0.05);
        diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.35, 0.95, vDent); }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.7, smoothstep(0.12, 0.6, vDent));`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoat *= 1.0 - smoothstep(0.1, 0.5, vDent);`);
  };
  paint.customProgramCacheKey = () => 'livery';
}
function liveryColour(car) { const u = car.userData.paint.userData.livery; if (!u) return; const c = car.userData.paint.color, l = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b, k = car.userData.club;
  u.uLivCol.value.setHex(k?.liv && !k.paint ? k.col : l > 0.35 ? 0x121316 : 0xf0f0f0); }

/* ------------------------------ damage ------------------------------ */
// Real dents where the car was hit: up to 8, each a point on the body (car space: x right, y up,
// nose at -z), the direction it was pushed in and how hard. Every baked body material (paint, glass,
// lights, trim) runs the same vertex shader, so lamps and grilles stay seated in the bent panel.
// The normals are bent with the panel (from the displacement's Jacobian), so dents catch the light.
const MAXD = 8;
const DENT_V = /* glsl */`uniform vec4 uDent[8]; uniform vec4 uDDir[8]; uniform vec4 uSag; uniform float uDAny; varying float vDent;
vec3 dentD(vec3 p, out float amt) {
  vec3 d = vec3(0.0); amt = 0.0;
  if (uDAny < 0.5) return d;   // an undamaged car skips all of this
  for (int i = 0; i < 8; i++) {
    vec4 c = uDent[i]; if (c.w <= 0.001) continue;
    vec3 n = uDDir[i].xyz, q = p - c.xyz; float along = dot(q, n); vec3 qt = q - n * along;
    float R = 0.36 + 0.42 * c.w, D = 0.3 + 0.55 * c.w;
    float f = exp(-dot(qt, qt) / (R * R)) * exp(-max(along, 0.0) * max(along, 0.0) / (D * D)) * smoothstep(-0.4, 0.0, along);
    float kn = 0.86 + 0.14 * sin(dot(p, vec3(2.3, 3.1, 1.9)) + float(i) * 2.1);
    d += n * (0.035 + 0.21 * c.w) * f * kn; amt = max(amt, f * c.w);
    if (abs(n.z) > 0.7 && p.y > 0.72) { float k = clamp(along / (0.45 + 0.6 * c.w), 0.0, 1.0); d.y += c.w * 0.075 * sin(k * 3.1416) * exp(-qt.x * qt.x / (R * R * 2.5)); }
  }
  d.y -= uSag.z * smoothstep(0.0, 0.55, p.z * uSag.x - (uSag.w - 0.55)) * step(p.y, 0.62) * smoothstep(-0.3, 0.5, p.x * uSag.y);
  return d; }`;
const DENT_N = /* glsl */`#include <beginnormal_vertex>
{ float a0, t0; vec3 d0 = dentD(position, a0);
  if (a0 > 0.0005) { const float e = 0.015;
    vec3 dx = (dentD(position + vec3(e, 0.0, 0.0), t0) - d0) / e, dy = (dentD(position + vec3(0.0, e, 0.0), t0) - d0) / e, dz = (dentD(position + vec3(0.0, 0.0, e), t0) - d0) / e;
    mat3 J = mat3(vec3(1.0, 0.0, 0.0) + dx, vec3(0.0, 1.0, 0.0) + dy, vec3(0.0, 0.0, 1.0) + dz);
    objectNormal = normalize(transpose(inverse(J)) * objectNormal); } }`;
// a stone-chip-to-spiderweb crack in the windscreen: a crushed point, straight radial cracks that
// kink a little, and broken rings between them
const CRACK_F = /* glsl */`
if (uCrack.w > 0.0) {
  vec3 N = normalize(vec3(0.0, 0.6, -0.8)), q = vCarPos - uCrack.xyz; q -= N * dot(q, N);
  vec3 T2 = normalize(cross(N, vec3(1.0, 0.0, 0.0))); float u = q.x, v = dot(q, T2), r = length(vec2(u, v)), a = atan(v, u);
  float amt = uCrack.w, m = 0.0, S = 14.0, sec = floor((a + 3.14159) / 6.28318 * S);
  for (int k = -1; k <= 1; k++) {
    float j = mod(sec + float(k), S), ak = (j + 0.5 + (hsh(j + 1.0) - 0.5) * 0.7) / S * 6.28318 - 3.14159;
    ak += 0.045 * sin(r * (25.0 + 30.0 * hsh(j + 4.0))) + 0.02 * sin(r * 90.0 + j);
    float L = (0.12 + 0.6 * hsh(j + 9.0)) * (0.35 + amt), dist = r * abs(sin(a - ak)), w = 0.0011 + 0.0022 * max(0.0, 1.0 - r / L);
    m = max(m, (1.0 - smoothstep(w * 0.5, w, dist)) * step(0.0, cos(a - ak)) * step(r, L) * (1.0 - 0.55 * r / L));
  }
  for (int j = 0; j < 4; j++) {
    float fj = float(j), R = (0.03 + 0.045 * fj + 0.015 * hsh(fj + 20.0)) * (0.45 + amt);
    float seg = step(0.42, hsh(sec * 3.0 + fj * 17.0 + 5.0)) * step(fj, amt * 4.0);
    m = max(m, (1.0 - smoothstep(0.0008, 0.0024, abs(r - R * (1.0 + 0.12 * sin(a * 5.0 + fj * 2.0))))) * seg * 0.75);
  }
  m = max(m, (1.0 - smoothstep(0.008, 0.024 * (0.5 + amt), r)) * (0.5 + 0.5 * hsh(floor(u * 260.0) + floor(v * 260.0) * 57.0)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.89, 0.93), clamp(m, 0.0, 1.0) * 0.9);
}`;
function dentShader(m, U, glass) {
  const prev = m.onBeforeCompile, key = 'dent' + (glass ? 'g' : '') + (m.customProgramCacheKey ? m.customProgramCacheKey() : '').slice(0, 40);
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DENT_V + (glass ? '\nvarying vec3 vCarPos;' : ''))
      .replace('#include <beginnormal_vertex>', DENT_N)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float a1; transformed += dentD(position, a1); vDent = a1; }${glass ? '\nvCarPos = position;' : ''}`);
    if (glass) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uCrack; varying vec3 vCarPos; varying float vDent;\nfloat hsh(float n) { return fract(sin(n) * 43758.5453); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + CRACK_F + '\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.65, 0.68), smoothstep(0.3, 0.9, vDent) * 0.55);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.75, smoothstep(0.15, 0.6, vDent));');   // crushed laminated glass goes milky, not shiny
  };
  m.customProgramCacheKey = () => key;
}
function addDents(car, b, own) {
  const V4 = () => Array.from({ length: MAXD }, () => new THREE.Vector4());
  const U = { uDent: { value: V4() }, uDDir: { value: V4() }, uSag: { value: new THREE.Vector4(1, 1, 0, b.L / 2) }, uCrack: { value: new THREE.Vector4() }, uDAny: { value: 0 } };
  const done = new Map(); let glassC = new THREE.Vector3(0, b.H * 0.8, -b.L * 0.12);
  car.userData.body.traverse((o) => {
    if (!o.isMesh) return; const m0 = o.material, glass = m0 === MATS.glass;
    if (glass) {   // the windscreen: the front-most glass
      const pos = o.geometry.attributes.position; let zMin = Infinity; for (let i = 0; i < pos.count; i++) zMin = Math.min(zMin, pos.getZ(i));
      const acc = new THREE.Vector3(), v = new THREE.Vector3(); let n = 0; for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < zMin + 0.45) { acc.add(v.fromBufferAttribute(pos, i)); n++; }
      if (n) glassC = acc.divideScalar(n);
    }
    let m = done.get(m0); if (!m) { m = own.includes(m0) ? m0 : m0.clone(); dentShader(m, U, glass); done.set(m0, m); } o.material = m;
  });
  // the bolt-on parts (grilles, splitters, wings, exhausts) move with the panel behind them
  const skip = new Set([car.userData.body, car.userData.cabinBody, ...(car.userData.front || [])]), extras = [], bx = new THREE.Box3(), cv = new THREE.Vector3();
  car.updateMatrixWorld(true);
  for (const o of car.children) { if (skip.has(o) || o.userData.isShadow || (o.rotation.y === Math.PI / 2 && !o.isMesh)) continue;
    if (o.children.some((k) => k.userData?.spin)) continue;
    bx.setFromObject(o); if (bx.isEmpty()) continue; extras.push({ o, base: o.position.clone(), c: bx.getCenter(cv).clone() }); }
  car.userData.dent = { U, glassC, L: b.L, W: b.W, H: b.H, extras };
}
// the same push as DENT_V, on the CPU, for the bolt-on parts (no crease noise)
function dentAtCPU(P, N, p) {
  const d = new THREE.Vector3(), q = new THREE.Vector3(), qt = new THREE.Vector3();
  for (let i = 0; i < MAXD; i++) { const c = P[i]; if (c.w <= 0.001) continue; const n = N[i];
    q.set(p.x - c.x, p.y - c.y, p.z - c.z); const al = q.x * n.x + q.y * n.y + q.z * n.z; qt.set(q.x - n.x * al, q.y - n.y * al, q.z - n.z * al);
    const R = 0.36 + 0.42 * c.w, D = 0.3 + 0.55 * c.w, a = Math.max(al, 0), t = Math.min(1, Math.max(0, (al + 0.4) / 0.4));
    const f = Math.exp(-qt.lengthSq() / (R * R)) * Math.exp(-a * a / (D * D)) * t * t * (3 - 2 * t), k = (0.035 + 0.21 * c.w) * f * 0.86;
    d.x += n.x * k; d.y += n.y * k; d.z += n.z * k; }
  return d;
}
function dentDerived(D) {
  const P = D.U.uDent.value, N = D.U.uDDir.value; let sag = null, crack = 0, cx = 0; D.U.uDAny.value = 0;
  for (let i = 0; i < MAXD; i++) { const c = P[i]; if (c.w <= 0) continue; D.U.uDAny.value = 1;
    if (Math.abs(N[i].z) > 0.6 && c.w > 0.55 && (!sag || c.w > sag.w)) sag = c;
    if ((N[i].z > 0.5 || N[i].y < -0.5) && c.w > 0.4 && c.w - 0.4 > crack) { crack = (c.w - 0.4) / 0.6; cx = c.x; } }   // a hard front hit or the roof: the windscreen goes
  const S = D.U.uSag.value; if (sag) S.set(Math.sign(sag.z) || 1, Math.sign(sag.x) || 1, Math.min(0.15, (sag.w - 0.55) * 0.35), D.L / 2); else S.z = 0;
  for (const e of D.extras || []) e.o.position.copy(e.base).add(dentAtCPU(P, N, e.c));
  const C = D.U.uCrack.value;
  if (crack > 0) { if (C.w <= 0) C.set(D.glassC.x + Math.max(-D.W * 0.22, Math.min(D.W * 0.22, cx * 0.5)), D.glassC.y, D.glassC.z, 0); C.w = Math.max(C.w, 0.25 + 0.75 * Math.min(1, crack)); }
  else C.w = 0;
}
/** dent the player's car at point p (car space) pushed in along n (unit, car space), strength s 0..1 */
export function dentCar(car, p, n, s) {
  const D = car?.userData?.dent; if (!D || !(s > 0)) return; const P = D.U.uDent.value, N = D.U.uDDir.value;
  let best = -1, bd = 0.5;
  for (let i = 0; i < MAXD; i++) if (P[i].w > 0) { const d = Math.hypot(P[i].x - p.x, P[i].y - p.y, P[i].z - p.z); if (d < bd && N[i].x * n.x + N[i].y * n.y + N[i].z * n.z > 0.5) { bd = d; best = i; } }
  if (best >= 0) { const c = P[best]; c.set(c.x + (p.x - c.x) * 0.3, c.y + (p.y - c.y) * 0.3, c.z + (p.z - c.z) * 0.3, Math.min(1, c.w + s * 0.6)); }
  else { let i = P.findIndex((v) => v.w <= 0); if (i < 0) { i = 0; for (let k = 1; k < MAXD; k++) if (P[k].w < P[i].w) i = k; if (P[i].w > s) return; }
    P[i].set(p.x, p.y, p.z, Math.min(1, s)); N[i].set(n.x, n.y, n.z, 0); }
  dentDerived(D);
}
/** the dents as plain numbers (to save), and back */
export function getDents(car) { const D = car?.userData?.dent; if (!D) return []; const P = D.U.uDent.value, N = D.U.uDDir.value, out = [];
  for (let i = 0; i < MAXD; i++) if (P[i].w > 0) out.push([P[i].x, P[i].y, P[i].z, P[i].w, N[i].x, N[i].y, N[i].z].map((v) => Math.round(v * 1000) / 1000)); return out; }
export function setDents(car, list = []) { const D = car?.userData?.dent; if (!D) return; const P = D.U.uDent.value, N = D.U.uDDir.value;
  for (let i = 0; i < MAXD; i++) { P[i].set(0, 0, 0, 0); N[i].set(0, 0, 0, 0); }
  D.U.uCrack.value.w = 0; (list || []).slice(0, MAXD).forEach((d, i) => { P[i].set(d[0], d[1], d[2], d[3]); N[i].set(d[4], d[5], d[6], 0); }); dentDerived(D); }

export function buildPlayerCar(spec, colorIndex = 0, style = {}) {
  const paint = new THREE.MeshPhysicalMaterial({ color: spec.colors[colorIndex], metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2 });
  paintFinish(paint, spec, colorIndex);
  const roof = spec.twoTone ? new THREE.MeshPhysicalMaterial({ color: spec.twoTone[colorIndex], metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }) : paint;
  const tail = tailProto.clone();
  const plates = { maybach: 'S MB 680', m3: 'M DR 3', rs6: 'IN RS 6', w16: 'W 16 SS', r6: 'WOB R 600', m5b: 'M BK 750', g4: 'GZ G 4', kay: 'S KT 640', xm: 'M XM 748', dakar: 'S DK 911', gt3: 'S RS 525', gtb: 'WN GT 730' };
  const mats = { paint, roof, tail, plate: plateMat(plates[spec.id] || 'A TR ' + spec.sound.cyl),
    rim: style.club?.rims ? new THREE.MeshStandardMaterial({ color: style.club.col, roughness: 0.3, metalness: 0.8 }) : RIM_MATS[style.rim || 0] || (spec.blackWheels ? RIM_BLACK : MATS.rim), chrome: spec.blackout ? CHROME_BLACK : null,
    accent: spec.id === 'r6' ? new THREE.MeshStandardMaterial({ color: 0x2a6cff, emissive: 0x0a2050, roughness: 0.4 }) : null };
  if (style.club?.paint) { paint.color.setHex(style.club.col); paintFinish(paint, spec, 0); }
  livery(paint, spec.body, style.club?.liv ? 5 : style.liv === 5 ? 6 : style.liv || 0);
  const car = assemble(spec.body, mats, true, true);
  if (style.wing) addWing(car, spec.body, style.wing, paint);
  if (style.roof === 1) addRoofTree(car, spec.body);
  car.add(shadowMesh(spec.body.L, spec.body.W));
  const dmg = paint.userData.livery.uDmg;
  addDents(car, spec.body, [paint, roof, tail, mats.plate]);
  Object.assign(car.userData, { paint, roof, tail, spec, club: style.club || null, dmg });
  liveryColour(car);
  return car;
}
export function setCarColor(car, spec, i) {
  if (spec.colors[i] === undefined) return;
  car.userData.paint.color.setHex(spec.colors[i]); paintFinish(car.userData.paint, spec, i);
  if (spec.twoTone) car.userData.roof.color.setHex(spec.twoTone[i]);
  liveryColour(car);
}
/** Polizei mode: the patrol car, with the cabin for the cockpit view; returns { car, body } */
export function buildPlayerPolice() { const car = buildPolice(true); car.userData.roof = car.userData.paint; return { car, body: car.userData.policeBody }; }
/** LKW mode: the articulated lorry, with a hollow cab for the cockpit view */
export function buildPlayerTruck(cab = 0xc8281e) { const car = buildTruck(true); car.userData.paint.color.setHex(cab); return car; }

// curtain-sider decal: strap lines, the haulier's name and a swoosh, drawn over any trailer colour
let trailerDecal = null;
function trailerDecalMat() {
  if (trailerDecal) return trailerDecal;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  for (let x = 18; x < 1024; x += 37) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x, 6, 3, 244); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 3, 6, 2, 244); }   // tensioning straps
  for (let x = 0; x < 1024; x += 9) { g.fillStyle = `rgba(0,0,0,${0.025 + 0.02 * Math.sin(x * 0.7)})`; g.fillRect(x, 0, 5, 256); }   // curtain folds
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 0, 1024, 7); g.fillRect(0, 249, 1024, 7);
  g.fillStyle = 'rgba(14,26,48,0.9)'; g.font = 'bold 96px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText('NORDFRACHT', 300, 118);
  g.font = 'bold 30px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif'; g.fillStyle = 'rgba(14,26,48,0.75)'; g.fillText('LOGISTIK · HAMBURG · MÜNCHEN', 304, 186);
  g.strokeStyle = 'rgba(214,40,30,0.9)'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(170, 190); g.quadraticCurveTo(220, 60, 290, 56); g.stroke();
  g.strokeStyle = 'rgba(14,26,48,0.85)'; g.lineWidth = 10; g.beginPath(); g.moveTo(140, 200); g.quadraticCurveTo(200, 90, 262, 84); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (trailerDecal = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
}

// a modern tractor unit (high roof cab, chrome grille, roof lamps, side fairings) pulling a 13.6 m curtain-sider
// with contour markings, side guards and a triple-axle bogie. cockpit = true: the cab's glass is its own
// group (userData.body) that the cockpit view hides, so the driver looks out through open windows.
function buildTruck(cockpit = false) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.35 });
  const boxM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.7, metalness: 0.2 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xb4b8be, roughness: 0.35, metalness: 0.85 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0x332200, roughness: 0.4 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd01010, emissive: 0x300000, roughness: 0.4 });
  const tail = tailProto.clone();
  const L = 16.5, W = 2.55, hw = W / 2;
  const h = new THREE.Group(), glassG = new THREE.Group();
  // coordinates here: z = -forward directly
  const zF = -L / 2, cabL = 2.35, zB = zF + cabL, cz = (zF + zB) / 2;
  /* ---- cab ---- */
  h.add(box(W, 1.4, 0.08, paint, 0, 1.6, zF + 0.04));                                     // front panel up to the windscreen
  h.add(box(1.8, 0.92, 0.04, MATS.black, 0, 1.62, zF - 0.01));                            // grille
  for (let k = 0; k < 5; k++) h.add(box(1.74, 0.05, 0.05, MATS.chrome, 0, 1.24 + k * 0.19, zF - 0.035));
  h.add(box(0.5, 0.09, 0.05, MATS.chrome, 0, 2.18, zF - 0.03));                           // badge bar
  h.add(box(W + 0.04, 0.42, 0.28, dark, 0, 0.74, zF + 0.06));                            // bumper
  h.add(box(W * 0.7, 0.08, 0.3, MATS.black, 0, 0.5, zF + 0.1));                          // spoiler lip
  for (const sd of [-1, 1]) {
    h.add(box(0.56, 0.2, 0.06, MATS.lampHouse, sd * 0.88, 0.88, zF - 0.09));              // headlight cluster
    h.add(box(0.36, 0.13, 0.03, MATS.head, sd * 0.95, 0.89, zF - 0.115));
    h.add(box(0.5, 0.025, 0.03, MATS.head, sd * 0.88, 0.99, zF - 0.115));                 // daytime running light
    h.add(box(0.14, 0.09, 0.03, MATS.head, sd * 0.98, 0.62, zF - 0.06));                  // fog light
    h.add(box(0.1, 0.75, 0.12, paint, sd * (hw - 0.05), 2.66, zF + 0.1));                 // A-pillar
    // side: lower panel, door seams, handle, window, rear quarter
    h.add(box(0.06, 1.15, cabL, paint, sd * (hw - 0.03), 1.725, cz));
    h.add(box(0.012, 1.78, 0.02, MATS.black, sd * (hw + 0.002), 2.06, zF + 1.32));
    h.add(box(0.03, 0.05, 0.22, MATS.chrome, sd * (hw + 0.01), 2.18, zF + 1.05));
    h.add(box(0.06, 0.72, 1.0, paint, sd * (hw - 0.03), 2.66, zF + 1.82));               // rear quarter beside the bunk
    h.add(box(0.06, 0.06, 1.25, paint, sd * (hw - 0.03), 2.97, zF + 0.75));               // above the door glass
    h.add(box(0.14, 0.12, 1.25, dark, sd * (hw + 0.02), 1.12, zF + 1.4));                 // wheel arch
    h.add(box(0.42, 0.05, 0.42, dark, sd * (hw - 0.12), 0.62, zF + 2.0));                 // steps behind the front wheel
    h.add(box(0.42, 0.05, 0.42, dark, sd * (hw - 0.12), 0.98, zF + 2.0));
    h.add(box(0.05, 2.25, 0.55, paint, sd * (hw - 0.025), 2.75, zB + 0.24));              // fairing to the trailer
    // big mirrors on arms
    h.add(box(0.36, 0.05, 0.05, MATS.black, sd * (hw + 0.16), 2.75, zF + 0.2));
    h.add(box(0.1, 0.55, 0.2, MATS.black, sd * (hw + 0.34), 2.55, zF + 0.2));
    h.add(box(0.012, 0.5, 0.16, MATS.chrome, sd * (hw + 0.34), 2.55, zF + 0.31));
    // side glass (hidden in the cockpit view)
    glassG.add(box(0.03, 0.66, 1.18, MATS.glass, sd * (hw - 0.02), 2.63, zF + 0.72));
  }
  glassG.add(box(W - 0.18, 0.7, 0.04, MATS.glass, 0, 2.65, zF + 0.1));                    // windscreen
  h.add(box(W - 0.1, 0.07, 0.24, MATS.black, 0, 3.04, zF - 0.05));                        // sun visor
  h.add(box(W, 0.12, 0.1, paint, 0, 3.02, zF + 0.1));
  // high roof (bunk + headroom), rounded at the front, roof lamps
  h.add(box(W - 0.06, 0.63, 0.24, paint, 0, 3.4, zF + 0.2));
  { const c = new THREE.CylinderGeometry(0.22, 0.22, W - 0.06, 14); c.rotateZ(Math.PI / 2); h.add(mesh(c, paint, 0, 3.71, zF + 0.3)); }
  h.add(box(W - 0.06, 0.93, cabL - 0.3, paint, 0, 3.465, zF + 0.3 + (cabL - 0.3) / 2));
  h.add(box(W, 0.1, cabL, paint, 0, 3.05, cz));
  for (let k = 0; k < 5; k++) h.add(box(0.13, 0.07, 0.05, k === 0 || k === 4 ? MATS.amber : MATS.head, (k - 2) * 0.42, 3.98, zF + 0.32));
  h.add(box(W, 2.95, 0.08, paint, 0, 2.43, zB - 0.04));                                   // back wall
  h.add(box(0.12, 0.1, 0.12, MATS.amber, -hw + 0.12, 3.94, zF + 0.32));
  /* ---- chassis, tanks, fifth wheel ---- */
  h.add(box(0.95, 0.3, L - 0.6, MATS.black, 0, 0.82, 0.1));
  { const t = new THREE.CylinderGeometry(0.3, 0.3, 1.1, 16); t.rotateX(Math.PI / 2); h.add(mesh(t, alu, -(hw - 0.36), 0.78, zB + 0.62)); }
  h.add(box(0.5, 0.45, 0.6, MATS.black, hw - 0.3, 0.8, zB + 0.62));                      // AdBlue + battery box
  h.add(box(0.06, 0.03, 0.62, MATS.chrome, hw - 0.04, 0.95, zB + 0.62));
  h.add(box(1.3, 0.12, 1.1, dark, 0, 1.08, zB + 1.5));                                    // fifth wheel
  for (const sd of [-1, 1]) h.add(box(0.5, 0.5, 0.03, MATS.black, sd * (hw - 0.3), 0.55, zF + 5.0));   // mud flaps behind the drive axle
  /* ---- trailer ---- */
  const zT0 = zB + 0.45, zT1 = L / 2, tz = (zT0 + zT1) / 2, tl = zT1 - zT0;
  h.add(box(W, 2.75, tl, boxM, 0, 2.6, tz));
  const decal = trailerDecalMat();
  for (const sd of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(tl - 0.2, 2.62), decal); pl.rotation.y = sd * Math.PI / 2; pl.position.set(sd * (hw + 0.006), 2.6, tz); g.add(pl); }
  h.add(box(W + 0.03, 0.2, tl, alu, 0, 1.18, tz));                                        // bottom rail
  h.add(box(W + 0.03, 0.1, tl, alu, 0, 4.0, tz));                                         // roof rail
  for (const sd of [-1, 1]) {
    h.add(box(0.012, 0.06, tl - 0.4, yellow, sd * (hw + 0.018), 1.16, tz));               // contour marking
    h.add(box(0.012, 0.06, tl - 0.4, yellow, sd * (hw + 0.012), 3.92, tz));
    h.add(box(0.03, 0.06, 5.4, alu, sd * (hw - 0.06), 0.62, tz - 1.2));                   // side guards
    h.add(box(0.03, 0.06, 5.4, alu, sd * (hw - 0.06), 0.88, tz - 1.2));
    h.add(box(0.1, 0.85, 0.1, dark, sd * 0.85, 0.66, zT0 + 2.6));                         // landing legs
    h.add(box(0.26, 0.04, 0.26, dark, sd * 0.85, 0.24, zT0 + 2.6));
    h.add(box(0.5, 0.5, 0.03, MATS.black, sd * (hw - 0.3), 0.55, L / 2 - 1.0));           // mud flaps
    for (const z of [zT0 + 1.5, tz, zT1 - 5.3]) h.add(box(0.03, 0.06, 0.1, MATS.amber, sd * (hw + 0.012), 1.0, z));   // side markers
    h.add(box(0.05, 2.7, 0.06, red, sd * (hw - 0.04), 2.6, zT1 + 0.01));                  // rear contour
  }
  h.add(box(W - 0.06, 0.06, 0.06, red, 0, 3.92, zT1 + 0.01));
  h.add(box(0.02, 2.6, 0.03, MATS.black, 0, 2.6, zT1 + 0.01));                            // door seam
  for (const x of [-0.95, -0.35, 0.35, 0.95]) h.add(box(0.035, 2.5, 0.04, alu, x, 2.6, zT1 + 0.03));   // locking bars
  h.add(box(W, 0.25, 13.0, MATS.black, 0, 1.0, tz));
  h.add(box(W - 0.2, 0.15, 0.12, MATS.black, 0, 0.55, L / 2 - 0.15));                    // underride bar
  for (const sd of [-1, 1]) { h.add(box(0.46, 0.17, 0.06, MATS.tailHouse, sd * 0.92, 0.9, L / 2 - 0.12)); h.add(box(0.2, 0.12, 0.08, tail, sd * 0.84, 0.9, L / 2 - 0.1)); }
  h.add(box(0.52, 0.115, 0.02, MATS.plate, 0, 0.62, L / 2 - 0.08));
  const baked = bake(h); g.add(baked);
  const glass = bake(glassG); g.add(glass);
  const wheels = [];
  for (const z of [zF + 1.4, zF + 4.35, L / 2 - 4.4, L / 2 - 3.1, L / 2 - 1.8]) for (const sd of [-1, 1]) {
    const w = buildWheel(0.52, 0.32, false, false, sd); w.rotation.y = Math.PI / 2; w.position.set(sd * (hw - 0.19), 0.52, z); g.add(w); wheels.push(w.userData.spin);
  }
  const ind = { l: [], r: [] };
  for (const [sd, k] of [[-1, 'l'], [1, 'r']]) { const a = box(0.16, 0.12, 0.08, MATS.amber, sd * 1.1, 0.9, L / 2 - 0.06); a.visible = false; g.add(a); ind[k].push(a);
    const f = box(0.12, 0.1, 0.08, MATS.amber, sd * 1.15, 0.89, zF - 0.12); f.visible = false; g.add(f); ind[k].push(f); }
  g.add(shadowMesh(L, W + 0.3));
  // cockpit view: the glass group is the "body" it hides; nothing extra to show in its place
  const cabin = cockpit ? new THREE.Group() : null; if (cabin) { cabin.visible = false; g.add(cabin); }
  g.userData = { wheels, front: [], ind, L, W, H: 4, wheelR: 0.52, paint, boxM, tail, isTruck: true, ...(cockpit ? { body: glass, cabinBody: cabin } : {}) };
  return g;
}

// SEK van (police special forces): dark, heavy, blue lights in the grille and on the roof
function buildSwat() {
  const paint = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.55, metalness: 0.3 }), tail = tailProto.clone();
  const b = { ...TRAFFIC_BODIES.van, grille: 'plain', head: 'slim' };
  const car = assemble(b, { paint, roof: paint, tail, plate: plateMat('NRW 1-110') }, false, false);
  const blueA = new THREE.MeshStandardMaterial({ color: 0x1030ff, emissive: 0x2050ff, emissiveIntensity: 0.2 }), blueB = blueA.clone();
  const hl = b.L / 2, W = b.W;
  car.add(box(0.5, 0.1, 0.25, blueA, -0.4, b.H + 0.05, -hl + 1.4), box(0.5, 0.1, 0.25, blueB, 0.4, b.H + 0.05, -hl + 1.4));
  car.add(box(0.12, 0.05, 0.03, blueA, -0.35, b.noseH - 0.05, -hl - 0.01), box(0.12, 0.05, 0.03, blueB, 0.35, b.noseH - 0.05, -hl - 0.01));
  car.add(box(W * 0.96, 0.18, 0.2, MATS.black, 0, b.c + 0.2, -hl - 0.05));                 // push bar
  const txt = new THREE.MeshBasicMaterial({ map: textTex('POLIZEI', '#e8ecf2'), transparent: true });
  for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), txt); m.rotation.y = sd * Math.PI / 2; m.position.set(sd * (W / 2 + 0.005), 1.35, 0.2); car.add(m); }
  car.add(shadowMesh(b.L, b.W));
  Object.assign(car.userData, { paint, tail, blue: [blueA, blueB], isPolice: true });
  return car;
}

// Rettungswagen (RTW): a white van with the red-orange reflective band, RETTUNGSDIENST on the sides,
// blue lights on the roof and in the grille (flashed by the Autobahn events while it drives)
function buildAmbulance() {
  const paint = new THREE.MeshStandardMaterial({ color: 0xf2f3f0, roughness: 0.45, metalness: 0.2 }), tail = tailProto.clone();
  const b = { ...TRAFFIC_BODIES.van, grille: 'plain', head: 'slim' };
  const car = assemble(b, { paint, roof: paint, tail, plate: plateMat('HH RK 112') }, false, false);
  const blueA = new THREE.MeshStandardMaterial({ color: 0x1030ff, emissive: 0x2050ff, emissiveIntensity: 0.2 }), blueB = blueA.clone();
  const hl = b.L / 2, W = b.W, band = new THREE.MeshStandardMaterial({ color: 0xff4a12, emissive: 0x401000, roughness: 0.5 });
  car.add(box(0.5, 0.12, 0.25, blueA, -0.45, b.H + 0.06, -hl + 1.3), box(0.5, 0.12, 0.25, blueB, 0.45, b.H + 0.06, -hl + 1.3));
  car.add(box(0.3, 0.12, 0.2, blueB, -0.55, b.H + 0.06, hl - 0.3), box(0.3, 0.12, 0.2, blueA, 0.55, b.H + 0.06, hl - 0.3));
  car.add(box(0.12, 0.05, 0.03, blueA, -0.35, b.noseH - 0.05, -hl - 0.01), box(0.12, 0.05, 0.03, blueB, 0.35, b.noseH - 0.05, -hl - 0.01));
  for (const sd of [-1, 1]) car.add(box(0.02, 0.2, b.L * 0.9, band, sd * (W / 2 + 0.004), 0.95, 0.1));
  car.add(box(W * 0.9, 0.2, 0.02, band, 0, 0.95, hl + 0.005));
  const txt = new THREE.MeshBasicMaterial({ map: textTex('RETTUNGSDIENST', '#d8201a', 768), transparent: true });
  for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.3), txt); m.rotation.y = sd * Math.PI / 2; m.position.set(sd * (W / 2 + 0.006), 1.42, 0.3); car.add(m); }
  car.add(shadowMesh(b.L, b.W));
  Object.assign(car.userData, { paint, tail, blue: [blueA, blueB], isPolice: true });
  return car;
}

// farm tractor (green, big rear wheels, glass cab, orange beacon), for the country roads
function buildTractor() {
  const g = new THREE.Group(), h = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x2f7a35, roughness: 0.5, metalness: 0.3 }), tail = tailProto.clone();
  const L = 4.6, W = 2.3, front = -L / 2;
  h.add(box(0.9, 0.9, 2.2, paint, 0, 1.25, front + 1.2));                    // bonnet
  h.add(box(0.95, 0.12, 2.25, MATS.black, 0, 0.78, front + 1.2));
  h.add(box(0.8, 0.5, 0.06, MATS.black, 0, 1.3, front - 0.01));               // grille
  h.add(box(1.5, 1.6, 1.5, MATS.glass, 0, 2.35, 0.75));                        // glass cab
  for (const x of [-0.72, 0.72]) for (const z of [0.02, 1.48]) h.add(box(0.07, 1.6, 0.07, MATS.black, x, 2.35, z));
  h.add(box(1.65, 0.1, 1.65, paint, 0, 3.2, 0.75));                           // roof
  h.add(box(0.14, 0.12, 0.14, MATS.amber, 0.5, 3.3, 0.75));                    // beacon
  h.add(box(1.6, 0.5, 0.9, paint, 0, 1.2, 1.9));                              // rear body
  for (const sd of [-1, 1]) { h.add(box(0.2, 0.08, 0.08, MATS.head, sd * 0.3, 1.45, front - 0.03)); h.add(box(0.12, 0.08, 0.06, tail, sd * 0.7, 1.2, L / 2 - 0.1));
    const fen = box(0.62, 0.08, 1.5, paint, sd * 0.95, 1.95, 1.45); g.add(fen); }
  h.add(box(0.52, 0.115, 0.02, MATS.plate, 0, 0.9, L / 2 - 0.05));
  g.add(bake(h));
  const wheels = [];
  for (const [z, r, w] of [[front + 1.0, 0.5, 0.36], [1.45, 0.82, 0.55]]) for (const sd of [-1, 1]) {
    const wh = buildWheel(r, w, false, false, sd, MATS.rim, true); wh.rotation.y = Math.PI / 2; wh.position.set(sd * (W / 2 - w / 2), r, z); g.add(wh); wheels.push(wh.userData.spin); }
  const ind = { l: [], r: [] };
  for (const [sd, k] of [[-1, 'l'], [1, 'r']]) { const a = box(0.1, 0.08, 0.06, MATS.amber, sd * 0.8, 1.35, L / 2 - 0.08); a.visible = false; g.add(a); ind[k].push(a); }
  g.add(shadowMesh(L, W));
  g.userData = { wheels, front: [], ind, L, W, H: 3.2, wheelR: 0.82, paint, tail, colors: [0x2f7a35, 0x2f7a35, 0xc8202a, 0x1f4fa0] };
  return g;
}

// Traffic factory: prebuilt templates, cheap per-instance clones
// Autobahnpolizei estate: silver with blue and yellow livery, roof light bar
function textTex(text, color, w = 512, h = 96) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = color; g.font = `bold ${h * 0.78}px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.55);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// German Autobahnpolizei in the blue-silver design: silver car, blue lower
// body with a slanted leading edge, a neon-yellow reflective stripe, white
// POLIZEI on the doors, blue POLIZEI on the bonnet, roof ID number, slim LED
// light bar with a rear message display ("POLIZEI" / "BITTE FOLGEN").
// Built on an upgraded RS-Sechs Avant (lowered, wider arches, carbon aero).
export const POLICE_SIGN = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 40; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  let last = null;
  const draw = (msg) => { if (msg === last) return; last = msg; g.fillStyle = '#080404'; g.fillRect(0, 0, 256, 40);
    if (msg) { g.fillStyle = '#ff3a1a'; g.font = 'bold 28px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(msg, 128, 22); }
    g.fillStyle = 'rgba(0,0,0,0.55)'; for (let x = 0; x < 256; x += 3) g.fillRect(x, 0, 1, 40); for (let y = 0; y < 40; y += 3) g.fillRect(0, y, 256, 1);
    t.needsUpdate = true; };
  draw('POLIZEI'); return { texture: t, draw };
})();
function liveryTexture(frontAtLeft, b, len, y0, y1) {
  const W = 1024, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const X = (f) => (frontAtLeft ? f : 1 - f) * W, Y = (y) => (y1 - y) / (y1 - y0) * H;
  const top = Y(0.66), poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([f, y], k) => (k ? g.lineTo(X(f), y) : g.moveTo(X(f), y))); g.closePath(); g.fill(); };
  // blue lower body, leading edge slanting back like the real design
  const blue = g.createLinearGradient(0, top, 0, H); blue.addColorStop(0, '#1f4aa8'); blue.addColorStop(1, '#16367c');
  poly([[0.16, H], [0.25, top], [1, top], [1, H]], blue);
  // neon-yellow reflective stripe just above the blue, and a thin one inside it
  poly([[0.245, top - 6], [0.255, top - 20], [1, top - 20], [1, top - 6]], '#d6f000');
  poly([[0.19, H - 26], [0.195, H - 34], [1, H - 34], [1, H - 26]], 'rgba(214,240,0,0.9)');
  // white POLIZEI on the front doors
  g.fillStyle = '#ffffff'; g.font = `bold ${Math.round((H - top) * 0.38)}px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('POLIZEI', X(0.43), top + (H - top) * 0.42);
  // keep the wheel arches clear
  g.globalCompositeOperation = 'destination-out';
  const hl = b.L / 2, front = -hl * 0.97;
  for (const ax of [hl - b.fo, hl - b.fo - b.wb]) { const f = (-ax - front) / len, r = b.wheelR + 0.1;
    g.beginPath(); g.ellipse(X(f), Y(b.wheelR + 0.01), r / len * W, r / (y1 - y0) * H, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function buildPolice(detail = false) {
  const rs6 = CARS.find((c) => c.id === 'rs6').body;
  const b = { ...rs6, c: 0.13, wheelR: 0.375, flare: 0.075, H: rs6.H - 0.03 };
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xc9cdd2, metalness: 0.65, roughness: 0.28, clearcoat: 1 });
  const tail = tailProto.clone();
  const car = assemble(b, { paint, roof: paint, tail, plate: plateMat('NRW 4-1729') }, detail, true);
  const blueA = new THREE.MeshStandardMaterial({ color: 0x0a2aff, emissive: 0x2050ff, emissiveIntensity: 0.2, roughness: 0.3, transparent: true, opacity: 0.95 });
  const blueB = blueA.clone();
  const L = b.L, W = b.W, hl = L / 2, roofZ = -(b.roofF + b.roofR) / 2;
  // side livery, bent to follow the body's plan-view taper
  const y0 = 0.3, y1 = 0.92, z0 = -hl * 0.97, z1 = hl * 0.97, len = z1 - z0;
  const taper = (xb) => { const t = Math.min(1, Math.abs(xb) / hl); return 1 - (xb > 0 ? 0.20 : 0.13) * Math.pow(t, xb > 0 ? 3.2 : 4) - (b.midEngine && xb > 0 ? 0.06 * t * t : 0); };
  for (const sd of [-1, 1]) {
    const nu = 24, nv = 4, pos = [], uv = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const z = z0 + len * i / nu, y = y0 + (y1 - y0) * j / nv, tuck = y < 0.42 ? 1 - 0.05 * (0.42 - y) / 0.42 : 1;
      pos.push(sd * (W / 2 * taper(-z) * tuck + 0.008), y, z); uv.push(sd < 0 ? i / nu : 1 - i / nu, j / nv);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, bq = a + nv + 1; idx.push(a, bq, a + 1, bq, bq + 1, a + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const liv = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: liveryTexture(sd < 0, b, len, y0, y1), transparent: true, roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); liv.userData.beacon = true; car.add(liv);
  }
  // bonnet lettering, tailgate band, roof number
  const hood = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.2), new THREE.MeshStandardMaterial({ map: textTex('POLIZEI', '#1f4aa8'), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  hood.rotation.x = -Math.PI / 2 + 0.12; hood.position.set(0, b.hoodH + 0.02, -(hl - 0.5)); car.add(hood);
  const band = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#1f4aa8'; g.fillRect(0, 16, 512, 80); g.fillStyle = '#d6f000'; g.fillRect(0, 4, 512, 8);
    g.fillStyle = '#fff'; g.font = 'bold 52px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLIZEI', 256, 58);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.74, 0.14), new THREE.MeshStandardMaterial({ map: band, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  back.position.set(0, b.tailH - 0.3, hl + 0.012); car.add(back);
  const roofNo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshStandardMaterial({ map: textTex('14-2', '#13306e', 256, 128), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
  roofNo.rotation.set(-Math.PI / 2, 0, Math.PI); roofNo.position.set(0, b.H + 0.018, roofZ + 0.35); car.add(roofNo);
  // slim LED light bar: blue ends, rear message display
  car.add(box(1.18, 0.06, 0.26, MATS.black, 0, b.H + 0.045, roofZ - 0.2));
  car.add(box(0.36, 0.07, 0.24, blueA, -0.4, b.H + 0.06, roofZ - 0.2), box(0.36, 0.07, 0.24, blueB, 0.4, b.H + 0.06, roofZ - 0.2));
  car.add(box(0.42, 0.07, 0.22, new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.3, metalness: 0.4 }), 0, b.H + 0.06, roofZ - 0.2));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.062), new THREE.MeshBasicMaterial({ map: POLICE_SIGN.texture, toneMapped: false })); sign.position.set(0, b.H + 0.062, roofZ - 0.2 + 0.112); car.add(sign);
  // flashers in the grille and the front bumper
  car.add(box(0.12, 0.04, 0.03, blueA, -0.3, b.noseH - 0.02, -hl - 0.01), box(0.12, 0.04, 0.03, blueB, 0.3, b.noseH - 0.02, -hl - 0.01));
  car.add(box(0.08, 0.03, 0.02, blueB, -0.6, b.c + 0.2, -hl + 0.02), box(0.08, 0.03, 0.02, blueA, 0.6, b.c + 0.2, -hl + 0.02));
  // carbon splitter, skirts, roof spoiler, diffuser fins
  const carbon = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.3, metalness: 0.4 });
  car.add(box(W * 0.92, 0.035, 0.32, carbon, 0, b.c + 0.0, -hl + 0.12));
  for (const sd of [-1, 1]) car.add(box(0.07, 0.07, b.wb * 0.62, carbon, sd * (W / 2 - 0.02), b.c + 0.05, -(hl - b.fo - b.wb / 2)));
  for (const x of [-0.3, -0.1, 0.1, 0.3]) car.add(box(0.025, 0.12, 0.3, carbon, x, b.c + 0.08, hl - 0.1));
  car.add(shadowMesh(L, W));
  car.traverse((o) => { if (o.isMesh && (o.material === blueA || o.material === blueB)) o.userData.beacon = true; }); Object.assign(car.userData, { paint, roof: paint, tail, blue: [blueA, blueB], isPolice: true, policeBody: b });
  return car;
}

// Far-away stand-in for a traffic car: everything merged into three meshes (the car's own paint, one
// shared vertex-coloured mesh for glass, trim and wheels, one shared glowing mesh for the lamps).
// Dense traffic means 60+ cars; at full detail that is ~40 draw calls each, far too many for a phone.
export const LOD_MATS = {
  rest: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.3 }),
  lamps: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
// vertex clustering: every vertex moves to the average of its grid cell, triangles that collapse are
// dropped. Crude, but at 100 m+ a 7 cm grid is below a pixel.
function cluster(geo, cell) {
  const P = geo.attributes.position.array, N = geo.attributes.normal?.array, C = geo.attributes.color?.array, nV = P.length / 3;
  const key = new Int32Array(nV), cells = new Map(); let id = 0;
  for (let i = 0; i < nV; i++) { const k = Math.round(P[i * 3] / cell) + ',' + Math.round(P[i * 3 + 1] / cell) + ',' + Math.round(P[i * 3 + 2] / cell);
    let c = cells.get(k); if (!c) cells.set(k, (c = { id: id++, p: [0, 0, 0], n: [0, 0, 0], c: [0, 0, 0], k: 0 }));
    c.p[0] += P[i * 3]; c.p[1] += P[i * 3 + 1]; c.p[2] += P[i * 3 + 2]; if (N) { c.n[0] += N[i * 3]; c.n[1] += N[i * 3 + 1]; c.n[2] += N[i * 3 + 2]; }
    if (C) { c.c[0] += C[i * 3]; c.c[1] += C[i * 3 + 1]; c.c[2] += C[i * 3 + 2]; } c.k++; key[i] = c.id; }
  const list = [...cells.values()], pos = [], nor = [], col = [], seen = new Set();
  for (let t = 0; t < nV / 3; t++) { const a = key[t * 3], b = key[t * 3 + 1], c = key[t * 3 + 2];
    if (a === b || b === c || a === c) continue;
    const sk = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(sk)) continue; seen.add(sk);
    for (const v of [a, b, c]) { const q = list[v]; pos.push(q.p[0] / q.k, q.p[1] / q.k, q.p[2] / q.k);
      const L = Math.hypot(...q.n) || 1; nor.push(q.n[0] / L, q.n[1] / L, q.n[2] / L); if (C) col.push(q.c[0] / q.k, q.c[1] / q.k, q.c[2] / q.k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (C) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
// round wheels for the stand-ins: a tyre, a bright rim with a dark ring and five dark gaps. The clustering above would turn real ones into grey lumps.
function plainWheels(t, seg) {
  const p = [], n = [], c = [], v = new THREE.Vector3(), put = (a, b, d, N, col) => { for (const q of [a, b, d]) { p.push(...q); n.push(...N); c.push(...col); } }, TY = [0.012, 0.012, 0.014], RM = [0.42, 0.44, 0.47], GP = [0.03, 0.03, 0.035];
  for (const w of t.userData.wheels || []) {
    w.getWorldPosition(v); const R = t.userData.isTruck || !t.userData.wheelR ? Math.max(0.3, v.y) : t.userData.wheelR, sd = v.x < 0 ? -1 : 1, hw = R > 0.45 ? 0.15 : 0.115, xo = v.x + sd * hw, xi = v.x - sd * hw, at = (x, r, a) => [x, v.y + Math.sin(a) * r, v.z + Math.cos(a) * r];
    for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, m = (a + b) / 2, N = [0, Math.sin(m), Math.cos(m)], O = [sd, 0, 0], [e, f] = sd > 0 ? [a, b] : [b, a];
      put(at(xo, R, e), at(xo, R, f), at(xi, R, f), N, TY); put(at(xo, R, e), at(xi, R, f), at(xi, R, e), N, TY);
      put(at(xo, R, f), at(xo, R, e), at(xo, R * 0.7, e), O, TY); put(at(xo, R, f), at(xo, R * 0.7, e), at(xo, R * 0.7, f), O, TY);
      put(at(xo, R * 0.7, f), at(xo, R * 0.7, e), [xo - sd * 0.02, v.y, v.z], O, i % 2 ? GP : RM); }
  }
  if (!p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
function lodGeometry(t, paint, roof, exact = false, tailM = null) {
  t.updateMatrixWorld(true);
  const by = { paint: [], rest: [], lamps: [], tail: [] }, c = new THREE.Color(), roots = new Set((t.userData.wheels || []).map((w) => (w.parent && w.parent !== t ? w.parent : w))), onWheel = (o) => { for (; o && o !== t; o = o.parent) if (roots.has(o)) return true; return false; };
  t.traverse((o) => {
    if (!o.isMesh || !o.visible || o.userData.beacon || (o.material.transparent && o.material.map)) return; if (!exact && onWheel(o)) return;          // the blob shadow stays separate
    const m = o.material; let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    const keepUv = exact && m === tailM && m.map;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(keepUv && k === 'uv')) g.deleteAttribute(k);
    if (m === paint || m === roof) { by.paint.push(g); return; }
    if (exact && m === tailM) { by.tail.push(g); return; }
    const lamp = m.emissive && m.emissiveIntensity > 0.3 && m.emissive.getHex() !== 0;
    if (lamp) c.copy(m.emissive).multiplyScalar(m === MATS.head ? 1.1 : 0.9); else c.copy(m.color || c.setHex(0x222222));
    if (m.name === 'tail' || m === MATS.tailHouse) c.setHex(0x8a0a0a);
    const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); (lamp ? by.lamps : by.rest).push(g);
  });
  // exact: the full car merged as it is (middle distance: same look, a few draw calls instead of ~40)
  if (exact) { const j = (l) => (l.length ? mergeGeometries(l) : null); return { paint: j(by.paint), rest: j(by.rest), lamps: j(by.lamps), tail: j(by.tail) }; }
  const m = (l, cell) => l.length ? cluster(mergeGeometries(l), cell) : null;
  const j = (g, w) => (g && w ? mergeGeometries([g, w]) : g || w);
  return { paint: m(by.paint, 0.08), rest: j(m(by.rest, 0.12), plainWheels(t, 14)), lamps: m(by.lamps, 0.03), paint2: m(by.paint, 0.22), rest2: j(m(by.rest, 0.3), plainWheels(t, 10)) };
}

export class TrafficFactory {
  constructor() {
    MATS.plate = plateMat('B AB 1234');
    this.templates = {};
  }
  _template(kind) {
    if (this.templates[kind]) return this.templates[kind];
    let t;
    if (kind === 'truck') t = buildTruck();
    else if (kind === 'police') t = buildPolice();
    else if (kind === 'tractor') t = buildTractor();
    else if (kind === 'swat') t = buildSwat();
    else if (kind === 'ambulance') t = buildAmbulance();
    else {
      const sport = CARS.find((c) => c.id === kind);
      const b = sport ? sport.body : TRAFFIC_BODIES[kind];
      const paint = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.38 });
      const tail = tailProto.clone();
      t = assemble(b, { paint, roof: paint, tail, plate: MATS.plate, rim: sport?.blackWheels ? RIM_BLACK : undefined, chrome: sport?.blackout ? CHROME_BLACK : null }, false, !!sport);
      if (sport) t.userData.colors = sport.colors;
      t.add(shadowMesh(b.L, b.W));
      Object.assign(t.userData, { paint, tail });
    }
    // the far-away stand-in, from a coarse second build of the same car
    const u = t.userData;
    if (u.paint) {
      let src = t;
      const sport = CARS.find((c) => c.id === kind), b = sport ? sport.body : TRAFFIC_BODIES[kind];
      if (b) { COARSE = true; try { src = assemble(b, { paint: u.paint, roof: u.paint, tail: u.tail, plate: MATS.plate }, false, false); } finally { COARSE = false; } }
      u.lod = lodGeometry(src, u.paint, u.roof || u.paint);
    }
    // middle distance: the whole car merged exactly as it is, wheels standing still (too far to see them turn)
    if (u.lod) u.mid = lodGeometry(t, u.paint, u.roof || u.paint, true, u.tail);
    castShadows(t);   // only drawn into the shadow map on High
    if (u.L) addWetStreaks(t, u.L, u.W);   // lamp reflections on a wet road (hidden while it is dry)
    return (this.templates[kind] = t);
  }
  create(kind, rng = Math.random, colour = null) {
    const t = this._template(kind), u = t.userData;
    const paint = u.paint.clone(), tail = u.tail.clone(), boxM = u.boxM ? u.boxM.clone() : null;
    if (u.isTruck) { paint.color.setHex(TRUCK_COLORS[(rng() * TRUCK_COLORS.length) | 0]); boxM.color.setHex(rng() < 0.5 ? 0xe9e9e6 : TRUCK_COLORS[(rng() * TRUCK_COLORS.length) | 0]); }
    else if (u.colors) paint.color.setHex(u.colors[(rng() * u.colors.length) | 0]);
    else if (!u.isPolice) paint.color.setHex(TRAFFIC_COLORS[(rng() * TRAFFIC_COLORS.length) | 0]);
    if (colour !== null) paint.color.setHex(colour);
    const blue = u.blue ? u.blue.map((m) => m.clone()) : null;
    // Object3D.clone() deep-copies userData through JSON, which would serialise
    // every mesh we keep handles to, so stash the handles while cloning.
    const stash = []; t.traverse((o) => { stash.push([o, o.userData]); o.userData = {}; });
    const car = t.clone(true);
    for (const [o, d] of stash) o.userData = d;
    const wheels = [], ind = { l: [], r: [] };
    car.traverse((o) => {
      if (o.isMesh) {
        if (o.material === u.paint) o.material = paint; else if (o.material === u.tail) o.material = tail; else if (boxM && o.material === u.boxM) o.material = boxM;
        else if (blue) { const i = u.blue.indexOf(o.material); if (i >= 0) o.material = blue[i]; }
      }
    });
    // re-link runtime handles (clone() keeps structure/order)
    const find = (src, dst, target) => { if (src === target) return dst; for (let i = 0; i < src.children.length; i++) { const r = find(src.children[i], dst.children[i], target); if (r) return r; } return null; };
    for (const w of u.wheels) wheels.push(find(t, car, w));
    for (const k of ['l', 'r']) for (const m of u.ind[k]) ind[k].push(find(t, car, m));
    car.userData = { ...u, paint, tail, boxM, blue, wheels, ind, front: [] };
    if (u.lod) {
      const lo = new THREE.Group(), hi = [...car.children]; lo.name = 'lod';
      // far away the paint is baked into the vertex colours: body, glass and wheels are one mesh (one draw call);
      // the lamps are a second one, shown only after dark (LOD.night)
      const one = (pg, rg) => { const g = bakePaint(pg, rg, paint.color); return g ? new THREE.Mesh(g, LOD_MATS.rest) : null; };
      const lamp = () => { const m = new THREE.Mesh(u.lod.lamps, LOD_MATS.lamps); m.userData.lamp = true; return m; };
      { const m = one(u.lod.paint, u.lod.rest); if (m) lo.add(m); }
      if (u.lod.lamps) lo.add(lamp());
      lo.visible = false; car.add(lo);
      // very far: a coarser shell of the same car (a few pixels wide), lamps kept for the night
      const lo2 = new THREE.Group(); lo2.name = 'lod2'; lo2.visible = false;
      { const m = one(u.lod.paint2, u.lod.rest2); if (m) lo2.add(m); }
      if (u.lod.lamps) lo2.add(lamp());
      car.add(lo2);
      const shadow = hi.filter((o) => o.isMesh && ((o.material.transparent && o.material.map) || o.userData.beacon));   // the blob shadow, and a patrol car's stripes and lights: seen from afar too
      car.userData.lo = lo; car.userData.lo2 = lo2; car.userData.shadowM = shadow; car.userData.hi = hi.filter((o) => !shadow.includes(o)); car.userData.far = false; car.userData.lv = 0;
      if (u.mid) { const mid = new THREE.Group(); mid.name = 'mid'; mid.visible = false;
        if (u.mid.paint) mid.add(new THREE.Mesh(u.mid.paint, paint));
        if (u.mid.rest) mid.add(new THREE.Mesh(u.mid.rest, LOD_MATS.rest));
        if (u.mid.lamps) mid.add(new THREE.Mesh(u.mid.lamps, LOD_MATS.lamps));
        if (u.mid.tail) mid.add(new THREE.Mesh(u.mid.tail, tail));
        car.add(mid); car.userData.midG = mid; }
    }
    return car;
  }
}
// one geometry from the stand-in's paint part (coloured with the car's paint) and its vertex-coloured rest
function bakePaint(pg, rg, color) {
  if (!pg && !rg) return null; const parts = [];
  if (pg) { const g = pg.clone(), n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g); }
  if (rg) parts.push(rg);
  return parts.length > 1 ? mergeGeometries(parts) : parts[0].clone();
}
/** how far away (m) traffic switches to its stand-in; set by the graphics quality */
export const LOD = { d: 115, mid: 35, xfar: 260, night: 0 };
/** show the far-away stand-in (true) or the full car (false) */
export function setFar(car, far, mid = false, xfar = false, gone = false) {
  const u = car.userData; if (!u.lo) return; const lv = gone ? 4 : far ? (xfar && u.lo2 ? 3 : 2) : mid && u.midG ? 1 : 0; if (u.lv === lv) return;
  u.lv = lv; u.far = far; u.lo.visible = lv === 2; if (lv >= 2) for (const m of (lv === 2 ? u.lo : u.lo2).children) if (m.userData.lamp) m.visible = LOD.night > 0.15; for (const o of u.hi) o.visible = lv === 0 || (lv === 1 && !u.midG);
  if (u.lo2) { u.lo2.visible = lv === 3; for (const o of u.shadowM) o.visible = lv < 3; }
  if (u.midG) u.midG.visible = lv === 1;
}
/** level of detail by distance: full car, still wheels (middle), stand-in (far) */
export function lodFor(car, d) { setFar(car, d > LOD.d, d > LOD.mid, d > LOD.xfar, VIEW.d > 0 && d > VIEW.d); }   // past the draw distance: nothing
export const TRAFFIC_KINDS = ['compact', 'sedan', 'wagon', 'suv', 'van', 'city', 'hatch', 'mpv', 'crossover', 'bus', 'coupe'];
// how common each everyday car is (vans and trucks are picked separately)
export const EVERYDAY = [['hatch', 4], ['sedan', 3], ['wagon', 3], ['compact', 2], ['suv', 2], ['crossover', 3], ['city', 1.5], ['mpv', 1.2], ['coupe', 0.8], ['bus', 0.7]];
