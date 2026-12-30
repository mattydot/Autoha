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
import { skin, sdPoly, clamp, lerp, sm, smax } from './carbody.js';
import { MODELS, loadCarModels, assembleModel, assembleTruck, bodyFrom, skinTriangles, skinTop, modelLods, linkHeads } from './carmodel.js';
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
for (const k of ['kasten', 'koffer']) TRAFFIC_BODIES[k] = { ...TRAFFIC_BODIES.van };   // delivery lorries up to 7.5 t (the shape comes from their files)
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
// more shapes on the street: two-seater, pick-up, roadster, round classic, old saloon, off-roader, limousine, electric car, camper
Object.assign(TRAFFIC_BODIES, {
  micro: { L: 2.78, W: 1.66, H: 1.55, c: 0.17, wheelR: 0.29, wb: 1.9, fo: 0.46, hoodH: 0.92, noseH: 0.68, cowlH: 1.0, cowlX: 0.86, roofF: 0.42, roofR: -0.92, baseR: -1.24, beltR: 1.02, tailH: 0.98, pillars: [], twoDoor: true, soft: 1.3, grille: 'oval', chinPaint: false, head: 'big', tail: 'tall', rim: 'steel', ...NONE },
  pickup: { L: 5.35, W: 1.94, H: 1.84, c: 0.27, wheelR: 0.4, wb: 3.22, fo: 0.92, hoodH: 1.12, noseH: 0.92, cowlH: 1.2, cowlX: 1.02, roofF: 0.5, roofR: -0.72, baseR: -0.9, beltR: 1.22, tailH: 1.2, pillars: [-0.12], bed: true, clad: true, sq: 0.35, plateY: 0.72, grille: 'hex', head: 'angular', tail: 'tall', rim: 'five', ...NONE, flare: 0.05 },
  roadster: { L: 4.08, W: 1.8, H: 1.26, c: 0.14, wheelR: 0.33, wb: 2.42, fo: 0.82, hoodH: 0.82, noseH: 0.54, cowlH: 0.94, cowlX: 0.42, roofF: -0.14, roofR: -0.68, baseR: -1.18, beltR: 0.93, tailH: 0.88, pillars: [], softtop: true, twoDoor: true, grille: 'oval', head: 'big', tail: 'round', rim: 'twin', wing: 'none', exhaust: 'center2', flare: 0.04 },
  classic: { L: 4.05, W: 1.56, H: 1.46, c: 0.19, wheelR: 0.32, wb: 2.4, fo: 0.78, hoodH: 0.86, noseH: 0.66, cowlH: 0.98, cowlX: 0.6, roofF: 0.14, roofR: -0.72, baseR: -1.5, beltR: 0.96, tailH: 0.78, pillars: [-0.35], twoDoor: true, soft: 1.9, tum: 0.28, grille: 'oval', head: 'round', tail: 'round', rim: 'steel', chromeTrim: true, wing: 'none', exhaust: 'none', flare: 0.06 },
  oldie: { L: 4.62, W: 1.72, H: 1.43, c: 0.17, wheelR: 0.31, wb: 2.68, fo: 0.84, hoodH: 0.87, noseH: 0.78, cowlH: 0.95, cowlX: 0.72, roofF: 0.12, roofR: -1.02, baseR: -1.5, beltR: 0.96, tailH: 0.93, pillars: [-0.36], sq: 0.75, tum: 0.19, grille: 'chrome', head: 'quad', tail: 'plain', rim: 'mesh', chromeTrim: true, ...NONE },
  offroad: { L: 4.3, W: 1.86, H: 1.88, c: 0.33, wheelR: 0.4, wb: 2.6, fo: 0.76, hoodH: 1.2, noseH: 1.08, cowlH: 1.28, cowlX: 0.72, roofF: 0.42, roofR: -1.92, baseR: -2.04, beltR: 1.28, tailH: 1.25, pillars: [-0.28, -1.2], boxy: true, clad: true, spare: true, grille: 'plain', head: 'round', tail: 'tall', rim: 'steel', ...NONE, flare: 0.05 },
  limo: { L: 5.24, W: 1.92, H: 1.49, c: 0.15, wheelR: 0.36, wb: 3.18, fo: 0.88, hoodH: 0.88, noseH: 0.62, cowlH: 1.0, cowlX: 0.92, roofF: 0.24, roofR: -1.36, baseR: -2.06, beltR: 1.0, tailH: 0.92, pillars: [-0.22, -1.42], chromeTrim: true, pano: true, grille: 'chrome', head: 'slim', tail: 'bar', rim: 'turbine', wing: 'none', exhaust: 'oval', flare: 0.02 },
  ev: { L: 4.62, W: 1.88, H: 1.48, c: 0.15, wheelR: 0.35, wb: 2.9, fo: 0.84, hoodH: 0.86, noseH: 0.6, cowlH: 0.98, cowlX: 1.06, roofF: 0.22, roofR: -0.9, baseR: -2.0, beltR: 1.0, tailH: 0.98, pillars: [-0.3], pano: true, soft: 1.3, grille: 'ev', head: 'slim', tail: 'bar', rim: 'turbine', ...NONE, flare: 0.03 },
  camper: { L: 5.1, W: 1.94, H: 2.06, c: 0.2, wheelR: 0.34, wb: 3.05, fo: 0.86, hoodH: 1.06, noseH: 0.84, cowlH: 1.16, cowlX: 1.72, roofF: 1.3, roofR: -2.4, baseR: -2.5, beltR: 1.18, tailH: 1.16, pillars: [0.6, -0.5, -1.5], stripe: true, rack: false, sq: 0.25, grille: 'vw', head: 'round', tail: 'tall', rim: 'steel', ...NONE },
});
Object.entries({ compact: 'star', sedan: 'twin', wagon: 'ten', suv: 'five', van: 'steel', city: 'steel', hatch: 'star', mpv: 'five', crossover: 'twin', bus: 'steel', coupe: 'mesh' }).forEach(([k, r]) => { TRAFFIC_BODIES[k].rim = r; });
Object.entries({ m3: 'twin', rs6: 'five', maybach: 'turbine', v10: 'mesh', v12: 'star', w16: 'ten', r6: 'twin', m5b: 'ten', g4: 'five', kay: 'star', xm: 'twin', dakar: 'five', gt3: 'mesh', gtb: 'ten', golfo: 'steel', drei: 'mesh', d250: 'steel', gti: 'star', drei330: 'twin', s4: 'ten', c32: 'five', e46: 'mesh' }).forEach(([k, r]) => { const c = CARS.find((q) => q.id === k); if (c) c.body.rim = r; });
for (const k of ['g4', 'dakar', 'maybach', 'golfo', 'd250']) { const c = CARS.find((q) => q.id === k); if (c) c.body.plain = true; }   // no blade under the nose
TRAFFIC_BODIES.crossover.clad = true; TRAFFIC_BODIES.wagon.rails = true; TRAFFIC_BODIES.mpv.rails = true; TRAFFIC_BODIES.compact.tail = 'tall'; TRAFFIC_BODIES.city.soft = 1.3;
TRAFFIC_BODIES.sedan.head = 'slim'; TRAFFIC_BODIES.wagon.tail = 'bar'; TRAFFIC_BODIES.suv.head = 'angular'; TRAFFIC_BODIES.suv.grille = 'hex';
export const TRAFFIC_COLORS = [0xd8d8da, 0xd8d8da, 0x9a9ea3, 0x9a9ea3, 0x18181b, 0x18181b, 0x2a2d33, 0x1d3f7a, 0x8a1c1c, 0xf2f2f2, 0x4a5a48, 0x6b4a2e, 0xb8a888, 0x2a6a8a];
const LKW_COLORS = [0xf2f2f0, 0xf2f2f0, 0xe9e9e6, 0xd9dcdf, 0x1b4fa8, 0xc8281e, 0xe0a800, 0x2e6e48];   // most delivery lorries are white
const TRUCK_COLORS = [0xf0f0f0, 0xd22b2b, 0x1b4fa8, 0xf2b600, 0x2e7d4a, 0x30343a, 0xe8660c];

/* ------------------------------------------------------------------ */
/* Shared materials                                                    */
/* ------------------------------------------------------------------ */
export const MATS = {
  glass: new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, color: 0x080b0f, metalness: 0.45, roughness: 0.14, clearcoat: 0.35, clearcoatRoughness: 0.12, envMapIntensity: 0.75 }),
  lampHouse: new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.1, metalness: 0.6 }),
  wellLiner: new THREE.MeshLambertMaterial({ color: 0x050506, side: THREE.DoubleSide }),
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
  gap: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 1, metalness: 0 }),   // shut lines between panels
  cloth: new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.95 }), stripe: new THREE.MeshStandardMaterial({ color: 0xc8571e, roughness: 0.5 }),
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
let COARSE = 0;   // building a far-away stand-in: the body is not subdivided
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
// rim designs: [arms, width at the hub, width at the rim, gap between the two bars of a double arm, dish]
const RIMS = { ten: [10, 0.034, 0.05, 0, 0.05], twin: [5, 0.03, 0.045, 0.085, 0.045], five: [5, 0.1, 0.075, 0, 0.055], star: [7, 0.05, 0.07, 0, 0.04], mesh: [12, 0.022, 0.03, 0.03, 0.03], turbine: [16, 0.05, 0.09, 0, 0.015], steel: [6, 0.15, 0.13, 0, 0.02] };
function buildWheel(r, w, detail, sporty, side, rimMat = MATS.rim, offroad = false, style = null) {
  const g = new THREE.Group(), seg = detail ? 36 : 20, hw = w / 2, rr = r * (sporty ? 0.76 : offroad ? 0.62 : 0.68), S = RIMS[style] || (sporty ? RIMS.ten : RIMS.five);
  const lathe = (pts, mat, n = seg) => { const G = new THREE.LatheGeometry(pts.map(([q, z]) => new THREE.Vector2(q, z)), n); G.rotateX(Math.PI / 2); return new THREE.Mesh(G, mat); };   // [radius, along the axle]
  // tyre: bead, bulging sidewall, round shoulder, tread
  const half = detail ? [[rr * 0.985, hw * 0.78], [rr + (r - rr) * 0.3, hw * 0.98], [rr + (r - rr) * 0.62, hw], [r - 0.018, hw * 0.9], [r - 0.004, hw * 0.74], [r, hw * 0.5]] : [[rr * 0.985, hw * 0.8], [rr + (r - rr) * 0.55, hw], [r - 0.012, hw * 0.86], [r, hw * 0.55]];
  g.add(lathe([...half.map(([q, z]) => [q, -z]), ...[...half].reverse()], MATS.tire));
  if (detail && !offroad) for (const z of [-0.22, 0, 0.22]) g.add(lathe([[r + 0.0006, z * w - 0.006], [r + 0.0006, z * w + 0.006]], MATS.gap));   // rain grooves
  if (offroad) for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, tb = box(0.05, 0.055, w * 0.92, MATS.tire, Math.cos(a) * (r - 0.008), Math.sin(a) * (r - 0.008), 0); tb.rotation.z = a; g.add(tb); }
  const f = side * hw, lip = (k) => f * k;   // outer face
  // barrel, bright lip and the dark inside
  g.add(lathe(side > 0 ? [[rr * 0.93, lip(0.1)], [rr * 0.95, lip(0.72)]] : [[rr * 0.95, lip(0.72)], [rr * 0.93, lip(0.1)]].reverse(), MATS.wellLiner, detail ? 28 : 14));
  const ring = [[rr * 0.93, lip(0.7)], [rr * 0.965, lip(0.84)], [rr * 1.0, lip(0.84)], [rr * 1.005, lip(0.74)]]; g.add(lathe(side > 0 ? ring.reverse() : ring, rimMat));
  { const back = new THREE.CircleGeometry(rr * 0.94, detail ? 28 : 14); if (side < 0) back.rotateY(Math.PI); g.add(mesh(back, MATS.rimDark, 0, 0, lip(0.16))); }
  const fixed = [];
  if (detail) { const d = lathe(side > 0 ? [[rr * 0.8, lip(0.3)], [rr * 0.8, lip(0.38)], [rr * 0.34, lip(0.38)]] : [[rr * 0.34, lip(0.38)], [rr * 0.8, lip(0.38)], [rr * 0.8, lip(0.3)]], MATS.chrome); g.add(d);
    if (sporty) { const sh = new THREE.Shape(); sh.absarc(0, 0, rr * 0.86, 2.45, 3.45, false); sh.absarc(0, 0, rr * 0.55, 3.45, 2.45, true); const c = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 8 }); c.translate(0, 0, side > 0 ? lip(0.36) : lip(0.36) - 0.05); fixed.push(new THREE.Mesh(c, MATS.caliper)); } }
  // arms: tapered bars that dish in towards the hub
  const [n, w0, w1, gap, dish] = S, r0 = rr * 0.17, r1 = rr * 0.965, th = detail ? 0.026 : 0.02, zf = (q) => lip(0.8) - side * dish * (1 - (q - r0) / (r1 - r0)) ** 2;
  for (let i = 0; i < n; i++) for (const o of gap ? [-1, 1] : [0]) { const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), st = detail ? 4 : 2, P = [], I = [];
    for (let k = 0; k <= st; k++) { const q = lerp(r0, r1, k / st), ww = lerp(w0, w1, k / st) * rr / 0.26 / 2, c = o * (0.012 + gap * (k / st) * 0.5) * rr / 0.26, z = zf(q), edge = ww * (detail ? 0.72 : 1); for (const [e, zz] of [[-ww, z - side * th], [-edge, z], [edge, z], [ww, z - side * th]]) P.push(q * ca - (c + e) * sa, q * sa + (c + e) * ca, zz); }
    for (let k = 0; k < st; k++) for (let j = 0; j < 3; j++) { const p = k * 4 + j, s = p + 4; if (side > 0) I.push(p, s, p + 1, p + 1, s, s + 1); else I.push(p, p + 1, s, p + 1, s + 1, s); }
    let G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); G.setIndex(I); G = G.toNonIndexed(); G.computeVertexNormals(); g.add(new THREE.Mesh(G, rimMat)); }
  { const hub = lathe(side > 0 ? [[rr * 0.21, lip(0.8) - dish - 0.02], [rr * 0.2, lip(0.8) - dish + 0.008], [rr * 0.12, lip(0.8) - dish + 0.014], [0.0005, lip(0.8) - dish + 0.014]] : [[0.0005, lip(0.8) + dish - 0.014], [rr * 0.12, lip(0.8) + dish - 0.014], [rr * 0.2, lip(0.8) + dish - 0.008], [rr * 0.21, lip(0.8) + dish + 0.02]], rimMat, detail ? 20 : 10); g.add(hub);
    if (detail) for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3, bo = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6), MATS.rimDark, Math.cos(a) * rr * 0.15, Math.sin(a) * rr * 0.15, side * (hw * 0.8 - dish + 0.014)); bo.rotation.x = Math.PI / 2; g.add(bo); } }
  const baked = bake(g), pivot = new THREE.Group(); pivot.add(baked); for (const q of fixed) pivot.add(q);   // the brake caliper does not turn
  pivot.userData.spin = baked; return pivot;
}

/* ------------------------------------------------------------------ */
/* Car body builder                                                    */
/* ------------------------------------------------------------------ */
// Build coordinates: x forward, y up, z lateral. Rotated at the end so the
// nose points to -Z (direction of travel).
// The body: a curved skin (carbody.js) with windows, lamps, grilles and wheel openings cut into it, plus the
// parts that stand proud of it. level 3: the player's car, 2: traffic nearby, 1: far traffic.
function buildBody(b, mats, detail, cabin = false) {
  const lv = COARSE || (detail ? 3 : 2), CH = mats.chrome || MATS.chrome, g = new THREE.Group(), S = skin(b, lv), F = S.F, { hl, W2, axF, axR, cy, R, noseT, K } = F, W = b.W, rearX = -hl;
  const probe = skinProbe(S.flat), skinZ = (x, y, s = 1) => probe(0, 1, 2, x, y, s), skinX = (y, z, e) => probe(1, 2, 0, y, z, e), skinY = (x, z) => probe(0, 2, 1, x, z, 1);
  const zAt = (x, y = 0.5) => { const v = skinZ(x, y, 1); return v === null ? F.zw(x) : v; }, flank = W2 * 0.93;
  const trim = b.clad ? 0.1 : 0, sill = b.c + (b.clad ? 0.17 : 0.075);

  // ---- openings and lower trim ----
  for (const ax of [axF, axR]) { const f = (v) => Math.max(Math.hypot(v[0] - ax, v[1] - cy) - R, W2 - 0.46 - Math.abs(v[2])); S.cut(f, 'gone', ['paint'], lv === 3 ? 0.035 : lv > 1 ? 0.09 : 0.12); }
  if (lv > 1) { S.cut((v) => v[1] - sill - (b.clad ? 0 : 0.02 * sm(hl - 0.7, hl - 0.2, Math.abs(v[0]))), 'black', ['paint'], 1);
    if (b.clad) for (const ax of [axF, axR]) S.cut((v) => Math.max(Math.hypot(v[0] - ax, v[1] - cy) - R - 0.065, W2 - 0.3 - Math.abs(v[2])), 'black', ['paint'], 0.09); }

  // ---- glass: side windows inside a dark surround, windscreen, rear window ----
  const est = b.baseR - b.roofR > -0.62, tw = b.panel ? b.pillars[0] + 0.12 : null;
  const cw = est ? (b.pillars.length === 1 ? 0.26 : 0.08) : 0;   // a hatchback has a broad rear pillar
  const xC = (y) => { const t = clamp((y - F.yb(b.roofR)) / (b.H - 0.12 - F.yb(b.roofR))); return b.panel ? tw : lerp(b.baseR + (est ? 0.2 + cw : b.midEngine ? 0.75 : 0.3), b.roofR + (est ? 0.02 + cw : 0.1), t); };
  const dlo = (v) => { if (v[6] < 0) return 1; const [x, y] = v, h = F.yTop(x) - F.yb(x); let f = smax(F.yb(x) + 0.028 - y, y - (F.yTop(x) - F.rc(x) * 0.62 - 0.012), 0.02); f = smax(f, xC(y) - x, 0.05); return Math.max(f, 0.075 - h * 0.7, (4.8 - v[6]) * 0.2, (v[6] - 6.4) * 0.2); };
  S.cut(dlo, 'glass', ['paint'], lv === 3 ? 0.09 : lv === 2 ? 0.16 : lv > 1 ? 0.24 : 0.5);
  const rear = (y0, x1) => (v) => { const zE = Math.max(0.3, F.gz(Math.max(v[0], b.baseR + 0.06), v[1])); return smax(smax(y0 - v[1], Math.max(v[1] - b.H + (b.H > 1.8 ? 0.22 : 0.09), v[0] - x1), 0.04), Math.max(Math.abs(v[2]) - zE + 0.075, v[6] < 0 ? -1 : (5.8 - v[6]) * 0.2), 0.07); };
  const scr = (x0, x1) => (v) => { if (v[6] < 0) return 1; const zE = F.gz(v[0], F.yTop(v[0])); return smax(smax(x0 - v[0], v[0] - x1, 0.03), Math.max(Math.abs(v[2]) - zE + 0.035, (6 - v[6]) * 0.2), 0.05); };
  const wsB = b.cowlX - 0.05, wsT = b.roofF - 0.03; S.cut(scr(Math.min(wsT, wsB - 0.2), wsB), 'glass', ['paint'], lv === 1 ? 0.4 : 0.1);
  if (!b.panel && !b.bed) { const x1 = b.roofR + 0.02, x0 = est ? b.baseR + 0.03 : b.baseR + 0.09; if (b.midEngine) { S.cut(scr(b.baseR + 0.25, x1), 'black', ['paint'], 0.12); S.cut(scr(b.roofR - 0.42, x1 - 0.04), 'glass', ['black'], 0.12); } else S.cut(est ? rear(b.beltR + 0.05, x1) : scr(x0, x1), 'glass', ['paint'], lv === 1 ? 0.4 : 0.1); }
  if (b.bed) S.cut(rear(b.beltR + 0.07, b.roofR + 0.02), 'glass', ['paint'], 0.1);
  if (b.bed) S.cut((v) => (v[6] < 5 ? 1 : Math.max(v[0] - b.baseR + 0.05, rearX + 0.12 - v[0], Math.abs(v[2]) - W2 + 0.2)), 'black', ['paint'], 0.12);   // pickup: load bed under a dark cover
  if (b.pano) S.cut(scr(b.roofR + 0.12, b.roofF - 0.1), 'glass', ['paint'], 0.12);
  if (b.softtop) S.cut((v) => (v[6] < 5.03 ? 1 : Math.max(v[0] - b.roofF + 0.02, b.baseR - 0.02 - v[0])), 'cloth', ['paint'], 0.1);
  if (mats.roof !== mats.paint) S.cut((v) => (v[6] < 5.05 ? 1 : Math.max(v[0] - b.cowlX, b.baseR + 0.02 - v[0])), 'roof', ['paint'], 0.1);

  // ---- lines and parts laid onto the skin ----
  // a narrow band along a path drawn in one of the three views, sitting `off` above the skin
  const band = (view, e, pts, w, off, mat, step = 0.06) => { const pr = view === 'z' ? (p) => skinZ(p[0], p[1], e) : view === 'x' ? (p) => skinX(p[1], p[0], e) : (p) => skinY(p[0], p[1]); const P = [], I = []; const path = [];
    for (let i = 0; i < pts.length - 1; i++) { const n = Math.max(1, Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / step)); for (let k = 0; k < n; k++) path.push([lerp(pts[i][0], pts[i + 1][0], k / n), lerp(pts[i][1], pts[i + 1][1], k / n)]); } path.push(pts[pts.length - 1]);
    let run = false; path.forEach((p, i) => { const a = path[Math.max(0, i - 1)], c = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l * w / 2, ny = (c[0] - a[0]) / l * w / 2, q = [[p[0] - nx, p[1] - ny], [p[0] + nx, p[1] + ny]], d = q.map(pr); if (d.includes(null)) { run = false; return; }
      const m = P.length / 3; for (let k = 0; k < 2; k++) { const v = d[k] + e * off; P.push(...(view === 'z' ? [q[k][0], q[k][1], v] : view === 'x' ? [v, q[k][1], q[k][0]] : [q[k][0], v, q[k][1]])); } if (run) I.push(m - 2, m, m - 1, m - 1, m, m + 1); run = true; });
    if (!I.length) return; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); const N = G.attributes.normal.array; let s = 0; for (let i = view === 'x' ? 0 : view === 'y' ? 1 : 2; i < N.length; i += 3) s += N[i]; if (s * e < 0) { G.index.array.reverse(); G.computeVertexNormals(); } G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.add(new THREE.Mesh(G, mat)); };
  // a flat outline with round corners, laid onto the skin as seen in one of the three views
  const patch = (view, e, pts, r, off, mat, step = lv === 3 ? 0.055 : lv === 2 ? 0.08 : lv > 1 ? 0.14 : 0.25) => { const G = new THREE.ShapeGeometry(roundedPath(pts.map((p) => [p[0], p[1]]), r), lv === 3 ? 5 : 2); subdivide(G, step); const P = G.attributes.position, pr = view === 'z' ? (p, q) => skinZ(p, q, e) : view === 'x' ? (p, q) => skinX(q, p, e) : (p, q) => skinY(p, q), out = [];
    for (let i = 0; i < P.count; i += 3) { const T = []; for (let k = 0; k < 3; k++) { const p = P.getX(i + k), q = P.getY(i + k), d = pr(p, q); if (d === null) break; const v = d + e * off; T.push(view === 'z' ? [p, q, v] : view === 'x' ? [v, q, p] : [p, v, q]); } if (T.length < 3) continue; const [A, B, C] = T, ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2], n = view === 'z' ? ux * vy - uy * vx : view === 'x' ? uy * vz - uz * vy : uz * vx - ux * vz; out.push(...A, ...(n * e >= 0 ? [...B, ...C] : [...C, ...B])); }
    if (!out.length) return; const H = new THREE.BufferGeometry(); H.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); H.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(out.length / 3 * 2), 2)); smoothNormals(H, 60); g.add(new THREE.Mesh(H, mat)); };
  const disc = (e, z, y, r, off, mat, sq = 1) => { const n = lv === 3 ? 18 : lv === 2 ? 12 : 8, P = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P.push([z + Math.cos(a) * r * sq, y + Math.sin(a) * r]); } patch('x', e, P, 0, off, mat, 1); };
  const mir = (P, s) => P.map(([z, y]) => [s * z, y]), both = (e, P, r, off, mat) => { for (const s of [-1, 1]) patch('x', e, mir(P, s), r, off, mat); }, mid = (P) => [...P, ...[...P].reverse().filter((p) => p[0] > 0.001).map(([z, y]) => [-z, y])], loop = (e, P, w, off, mat) => band('x', e, [...P, P[0]], w, off, mat, 0.07);

  // ---- front face, drawn as seen from ahead (z, y) ----
  const ly = noseT - (b.midEngine ? 0.0 : 0.03), lh = b.midEngine ? 0.05 : b.boxy ? 0.08 : 0.06, front = lv > 1, lim = (x, y, d) => (skinZ(x, y, 1) ?? d) - 0.012, zN = Math.min(lim(hl - 0.42, ly, W2 * 0.9), lim(hl - 0.42, ly - lh, W2 * 0.9)) - 0.01, O1 = 0.006, O2 = 0.0095, O3 = 0.0125, HOUSE = MATS.lampHouse;
  const LP = { slim: [[0.52, -0.5], [0.8, -0.9], [1, -0.35], [1, 0.75], [0.54, 0.12]], angular: [[0.54, -0.7], [0.72, -1.35], [1, -0.95], [1, 0.75], [0.54, 0.4]], big: [[0.62, -1.4], [0.94, -1.55], [1, -0.4], [1, 0.75], [0.63, 0.7]], y: [[0.5, -0.5], [0.9, -1.1], [1, 0], [1, 1], [0.7, 0.4]], quad: [[0.46, -0.8], [1, -0.5], [1, 0.75], [0.46, 0.3]], plain: [[0.58, -1.2], [1, -1.1], [1, 0.7], [0.58, 0.68]], bar: [[0.62, -0.75], [1, -0.7], [1, 0.45], [0.62, 0.35]] };
  let lampLow = ly - lh * 1.2;
  if (b.head === 'round') { const rr = b.boxy ? 0.115 : 0.095, lz = Math.min(zN - rr * 1.05, W2 * 0.7), y0 = b.boxy ? noseT - 0.15 : noseT + (b.rearEngine ? 0.01 : -0.07); lampLow = y0 - rr; for (const s of [-1, 1]) { if (front) { disc(1, s * lz, y0, rr + 0.014, O1, b.boxy ? MATS.black : CH); disc(1, s * lz, y0, rr, O2, HOUSE); disc(1, s * lz, y0, rr * 0.82, O3, MATS.head); disc(1, s * lz, y0, rr * 0.62, O3 + 0.003, HOUSE); disc(1, s * lz, y0, rr * 0.36, O3 + 0.006, MATS.head); } else disc(1, s * lz, y0, rr, O1, MATS.head); }
  } else { const P = (LP[b.head] || LP.plain).map(([a, c]) => [a * zN, ly + c * lh]); if (!front) both(1, P, 0.005, O1, MATS.head); else { both(1, P, 0.018, O1, HOUSE);
      const low = [P[0], P[1], P[2]].map(([z, y]) => [z, y + 0.016]), up = [P[4] || P[3], P[3]].map(([z, y]) => [z, y - 0.014]); low[0][0] += 0.015; low[low.length - 1][0] -= 0.012; up[0][0] += 0.02; up[1][0] -= 0.015;
      for (const s of [-1, 1]) { const w = lv === 3 ? 0.011 : 0.016; if (b.head === 'quad') for (const k of [0.13, 0.38, 0.63, 0.88]) { const z = lerp(P[0][0], P[1][0], k), y = lerp(P[0][1] + P[3][1], P[1][1] + P[2][1], k) / 2; patch('x', 1, mir([[z - 0.032, y - 0.024], [z + 0.032, y - 0.022], [z + 0.032, y + 0.026], [z - 0.032, y + 0.024]], s), 0.008, O2, MATS.head); }
        else { band('x', 1, mir(b.head === 'big' || b.head === 'plain' ? up : low, s), w, O2, MATS.head, 0.05); if (b.head === 'y') band('x', 1, mir([[P[1][0], P[1][1] + 0.02], [lerp(P[0][0], P[4][0], 0.6), ly + lh * 0.1]], s), w, O2, MATS.head, 0.05); const cy0 = ly - lh * 0.22; for (const k of b.head === 'plain' ? [0.76] : [0.7, 0.86]) disc(1, s * zN * k, cy0 + (k - 0.7) * lh * 0.8, b.head === 'plain' || b.head === 'big' ? 0.034 : 0.02, O2, MATS.head, 1.15); } } } }
  const lowY = b.c + 0.135, gT = noseT - 0.05, P0 = b.c + 0.2, gr = (P, r = 0.02, mat = MATS.black) => patch('x', 1, mid(P), r, b.midEngine ? 0.02 : 0.009, mat), ringed = (P, r = 0.02) => { gr(P, r); if (front) loop(1, mid(P), 0.017, O2 + 0.002, CH); }, side = (P, r = 0.02) => { if (front) both(1, P, r, b.midEngine ? 0.02 : 0.011, MATS.black); };
  const bars = (z0, z1, y0, y1, n, up, m) => { if (!front) return; if (lv < 3) n = Math.ceil(n / (lv === 2 ? 2 : 3)); const w = m === mats.paint ? 0.034 : 0.011; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; if (up) for (const s of [-1, 1]) band('x', 1, [[s * lerp(z0, z1, t), y0], [s * lerp(z0, z1, t), y1]], w, O2, m, 0.12); else { const y = lerp(y0, y1, t), z = Math.min(z1, z1 * (0.8 + 0.4 * Math.sin(t * Math.PI))); band('x', 1, [[-z, y], [z, y]], w, O2, m, 0.12); } } };
  const intakes = (y1, z0 = 0.6) => { if (!front) return; gr([[0, lowY - 0.01], [zN * z0, lowY - 0.01], [zN * z0 * 0.9, y1], [0, y1]], 0.02); side([[zN * 0.72, lowY], [zN * 0.93, lowY + 0.02], [zN * 0.97, y1 + 0.09], [zN * 0.86, y1 + 0.05]], 0.02); for (const s of [-1, 1]) if (lv === 3) band('x', 1, mir([[zN * 0.7, lowY + 0.0], [zN * 0.83, y1 + 0.05], [zN * 0.96, y1 + 0.1]], s), 0.012, O2, mats.paint); };
  switch (b.grille) {
    case 'kidney': { const k = b.kidney || 1, h = Math.min(0.165 * k, gT - P0 - 0.02), z1 = 0.34 * Math.sqrt(k), P = [[0.035, gT - h * 0.9], [z1 * 0.8, gT - h], [z1, gT - h * 0.4], [z1 * 0.9, gT], [0.03, gT - 0.01]]; for (const s of [-1, 1]) { patch('x', 1, mir(P, s), 0.025, O1, MATS.black); if (front) loop(1, mir(P, s), 0.014, O2 + 0.002, CH); } bars(0.05, z1 * 0.88, gT - h * 0.92, gT - 0.02, 5, true, HOUSE); intakes(Math.min(P0 + 0.01, gT - h - 0.045), 0.62); break; }
    case 'hex': ringed([[0, P0 - 0.02], [zN * 0.3, P0 - 0.02], [zN * 0.45, lerp(P0, gT, 0.55)], [zN * 0.4, gT], [0, gT]]); bars(0, zN * 0.42, P0, gT - 0.01, 6, false, HOUSE); side([[zN * 0.58, lowY], [zN * 0.93, lowY + 0.01], [zN * 0.96, P0 + 0.12], [zN * 0.7, P0 + 0.06]]); break;
    case 'chrome': ringed([[0, P0 + 0.02], [zN * 0.34, P0 + 0.02], [zN * 0.42, gT - 0.05], [zN * 0.38, gT + 0.005], [0, gT + 0.005]], 0.03); bars(0.0, zN * 0.38, P0 + 0.04, gT - 0.015, b.boxy ? 4 : 9, !b.boxy, CH); intakes(P0 - 0.04, 0.6); break;
    case 'intakes': gr([[0, lowY - 0.01], [zN * 0.4, lowY - 0.01], [zN * 0.34, P0 + 0.02], [0, P0 + 0.02]]); side([[zN * 0.5, lowY - 0.005], [zN * 0.95, lowY + 0.03], [zN * 0.97, P0 + 0.13], [zN * 0.62, P0 + 0.05]], 0.03); bars(0, zN * 0.34, lowY, P0 + 0.01, 3, false, HOUSE); break;
    case 'horseshoe': ringed([[0, lowY + 0.02], [0.11, lowY + 0.02], [0.17, gT - 0.12], [0.13, gT - 0.02], [0, gT + 0.01]], 0.05); bars(0, 0.14, lowY + 0.05, gT - 0.03, 5, false, HOUSE); side([[zN * 0.36, lowY], [zN * 0.94, lowY + 0.02], [zN * 0.96, P0 + 0.12], [zN * 0.42, P0 + 0.04]], 0.03); break;
    case 'slats': gr([[0, gT - 0.3], [zN * 0.46, gT - 0.3], [zN * 0.46, gT - 0.02], [0, gT - 0.02]]); bars(0, zN * 0.46, gT - 0.29, gT - 0.03, 4, false, mats.paint); gr([[0, lowY - 0.03], [zN * 0.98, lowY - 0.03], [zN * 0.98, lowY + 0.19], [0, lowY + 0.19]], 0.02); break;
    case 'pana': ringed([[0, P0 - 0.03], [zN * 0.36, P0 - 0.03], [zN * 0.52, lerp(P0, gT, 0.4)], [zN * 0.42, gT], [0, gT]], 0.03); bars(0, zN * 0.42, P0 - 0.01, gT - 0.02, 9, true, CH); side([[zN * 0.64, lowY], [zN * 0.93, lowY + 0.02], [zN * 0.96, P0 + 0.12], [zN * 0.74, P0 + 0.05]]); break;
    case 'vw': gr([[0, gT - 0.055], [zN * 0.53, gT - 0.045], [zN * 0.53, gT - 0.005], [0, gT - 0.008]], 0.008); if (mats.accent && front) band('x', 1, [[-zN * 0.95, gT - 0.075], [0, gT - 0.085], [zN * 0.95, gT - 0.075]], 0.011, O2, mats.accent); intakes(P0 + 0.05, 0.66); bars(0, zN * 0.55, lowY, P0 + 0.04, 4, false, HOUSE); break;
    case 'ev': if (front) band('x', 1, [[-zN * 0.6, ly - 0.005], [0, ly], [zN * 0.6, ly - 0.005]], 0.012, O1, MATS.head); intakes(P0 - 0.05, 0.76); break;
    case 'oval': ringed([[0, gT - 0.13], [0.16, gT - 0.13], [0.23, gT - 0.075], [0.16, gT - 0.015], [0, gT - 0.015]], 0.05); bars(0, 0.2, gT - 0.12, gT - 0.02, 3, false, CH); if (front) band('x', 1, [[-zN * 1.0, lowY + 0.06], [0, lowY + 0.06], [zN * 1.0, lowY + 0.06]], 0.075, 0.03, CH); break;
    default: gr([[0, gT - 0.095], [zN * 0.42, gT - 0.08], [zN * 0.45, gT - 0.02], [0, gT - 0.012]], 0.015); intakes(P0, 0.66); bars(0, zN * 0.42, gT - 0.085, gT - 0.02, 2, false, CH); }

  // ---- rear face ----
  const ty = b.tailH - 0.09 + (est && b.H > 1.55 ? 0.02 : 0), zT = Math.min(lim(rearX + 0.26, ty, W2 * 0.92), lim(rearX + 0.26, ty - 0.08, W2 * 0.92)), LED = lv === 3 ? 0.013 : 0.02, TH = MATS.tailHouse;
  const TP = { L: [[0.46, -0.045], [0.74, -0.05], [0.82, -0.13], [1, -0.115], [1, 0.035], [0.46, 0.015]], bar: [[0.6, -0.035], [0.72, -0.075], [1, -0.065], [1, 0.035], [0.6, 0.015]], y: [[0.42, -0.02], [0.75, -0.06], [1, -0.055], [1, 0.035], [0.42, 0.012]], tall: [[0.8, -0.2], [1, -0.2], [1, 0.1], [0.86, 0.1]], plain: [[0.62, -0.12], [1, -0.115], [1, 0.03], [0.64, 0.025]] };
  if (b.tail === 'round') { for (const s of [-1, 1]) for (const q of [0.6, 0.86]) { if (front) { disc(-1, s * zT * q, ty - 0.03, 0.074, O1, TH); disc(-1, s * zT * q, ty - 0.03, 0.06, O2, mats.tail); disc(-1, s * zT * q, ty - 0.03, 0.036, O3, TH); } else disc(-1, s * zT * q, ty - 0.03, 0.07, O1, mats.tail); } }
  else { const P = (TP[b.tail] || TP.plain).map(([a, y]) => [a * zT, ty + y]); if (!front) both(-1, P, 0.005, O1, mats.tail); else { both(-1, P, 0.016, O1, TH); const n = P.length, u0 = P[n - 1], u1 = P[n - 2], l0 = P[0], l1 = P[n - 3], up = [[u0[0] + 0.012, u0[1] - 0.017], [u1[0] - 0.014, u1[1] - 0.019]], ed = [up[1], [l1[0] - 0.014, l1[1] + 0.018], ...(n > 4 ? [[P[n - 4][0] + 0.012, P[n - 4][1] + 0.018]] : [[l0[0] + 0.012, l0[1] + 0.018]])];
      for (const s of [-1, 1]) { band('x', -1, mir(up, s), LED, O2, mats.tail, 0.05); band('x', -1, mir(ed, s), LED, O2, mats.tail, 0.05); if (b.tail === 'plain' || !b.tail) patch('x', -1, mir([[zT * 0.68, ty - 0.08], [zT * 0.94, ty - 0.08], [zT * 0.94, ty - 0.02], [zT * 0.68, ty - 0.02]], s), 0.012, O2, mats.tail); }
      if (b.tail === 'bar') { patch('x', -1, [[-zT * 0.62, ty - 0.034], [zT * 0.62, ty - 0.034], [zT * 0.62, ty + 0.014], [-zT * 0.62, ty + 0.014]], 0.002, O1, TH); band('x', -1, [[-zT * 0.61, ty - 0.004], [zT * 0.61, ty - 0.004]], LED, O2, mats.tail, 0.1); } } }
  const py = b.plateY ?? (b.midEngine ? b.c + 0.34 : est || b.panel ? b.c + 0.4 : b.c + 0.37);
  if (front) { patch('x', -1, mid([[0, b.c + 0.1], [zT * 0.8, b.c + 0.1], [zT * 0.68, b.c + 0.2], [0, b.c + 0.21]]), 0.02, 0.011, MATS.black); patch('x', -1, mid([[0, py - 0.085], [0.31, py - 0.085], [0.33, py + 0.08], [0, py + 0.08]]), 0.02, O1, MATS.black); if (lv === 3 && b.exhaust !== 'none') for (const k of [-0.33, -0.11, 0.11, 0.33]) band('x', -1, [[k, b.c + 0.06], [k * 0.94, b.c + 0.17]], 0.012, 0.03, HOUSE); }
  if (b.stripe && front) for (const s of [-1, 1]) band('z', s, [[axF + R + 0.1, F.yb(axF) - 0.3], [rearX + 0.35, F.yb(b.baseR) - 0.16]], 0.11, 0.004, MATS.stripe, 0.12);

  // ---- window pillars and bright trim ----
  const pil = (b.pillars || []).filter(() => !b.panel);
  if (front) for (const s of [-1, 1]) for (const p of pil) band('z', s, [[p, F.yb(p) + 0.022], [p - 0.03, F.yTop(p) - F.rc(p) * 0.6 - 0.006]], 0.075, 0.003, MATS.black, 0.12);
  if (front && !b.panel) for (const s of [-1, 1]) { const x0 = xC(F.yb(b.baseR) + 0.03), x1 = b.cowlX - 0.16, Q = []; for (let k = 0; k <= 12; k++) { const x = lerp(x0 + 0.03, x1, k / 12); Q.push([x, F.yb(x) + 0.021]); } band('z', s, Q, b.chromeTrim ? 0.017 : 0.014, 0.004, b.chromeTrim ? CH : MATS.black, 0.2); }

  // ---- meshes of the skin ----
  const MM = { paint: mats.paint, roof: mats.roof, glass: MATS.glass, black: MATS.black, chrome: CH, lampHouse: MATS.lampHouse, head: MATS.head, tailHouse: MATS.tailHouse, tail: mats.tail, accent: mats.accent, cloth: MATS.cloth, stripe: MATS.stripe };
  { const o = S.geos(); for (const k in o) g.add(new THREE.Mesh(o[k], MM[k])); }
  const cg = cabin ? new THREE.Group() : null;
  if (cabin) {   // seen from the driver's seat: bonnet and lower body as they are, pillars and roof lining from the inside
    const up = (t) => t.v[0][6] > 5.02 && t.v[0][0] < b.cowlX - 0.02 && t.v[0][0] > b.baseR; const lo = S.geos((t) => !up(t)); for (const k in lo) cg.add(new THREE.Mesh(lo[k], MM[k])); const hi = S.geos((t) => up(t) && t.m !== 'glass', true); for (const k in hi) cg.add(new THREE.Mesh(hi[k], MATS.black)); }

  // ---- wheel wells ----
  const Rw = R + (lv < 2 ? 0.025 : 0.004);
  for (const ax of [axF, axR]) for (const s of [-1, 1]) { const zi = W2 - 0.44, zo = Math.min(zAt(ax, cy + R + 0.03), zAt(ax - R - 0.03, cy), zAt(ax + R + 0.03, cy)) - 0.012, seg = lv === 3 ? 26 : lv === 2 ? 14 : 8;
    const well = new THREE.CylinderGeometry(Rw, Rw, zo - zi, seg, 1, true, Math.PI / 2 - 0.2, Math.PI + 0.4); well.rotateX(Math.PI / 2); well.translate(ax, cy, s * (zi + zo) / 2);
    { const P = well.attributes.position, m = (zi + zo) / 2; for (let i = 0; i < P.count; i++) if (s * P.getZ(i) > m) { const x = P.getX(i), y = P.getY(i), z = skinZ(ax + (x - ax) * 1.03, Math.max(b.c + 0.09, cy + (y - cy) * 1.03), s); if (z !== null) P.setZ(i, z - s * 0.001); } }
    { const I = well.index.array, N = well.attributes.normal.array; for (let i = 0; i < I.length; i += 3) { const q = I[i]; I[i] = I[i + 1]; I[i + 1] = q; } for (let i = 0; i < N.length; i++) N[i] = -N[i]; }   // seen from inside
    g.add(new THREE.Mesh(well, MATS.wellLiner));
    const back = new THREE.CircleGeometry(Rw, seg, -0.2, Math.PI + 0.4); if (s < 0) back.rotateY(Math.PI); back.translate(ax, cy, s * zi); g.add(new THREE.Mesh(back, MATS.black)); }
  const ind = { l: [], r: [] };
  if (lv === 1) { if (b.wing === 'swan' || b.wing === 'wing') g.add(box(0.3, 0.04, W * 0.86, MATS.black, rearX + 0.28, b.wing === 'swan' ? b.H - 0.02 : b.tailH + 0.2, 0)); if (b.rack) g.add(box((b.roofF - b.roofR) * 0.9, 0.08, W * 0.6, MATS.black, (b.roofF + b.roofR) / 2, b.H + 0.07, 0)); return { g, ind, axF, axR, zAt, skinZ, skinX, skinY }; }

  const gap = MATS.gap, by = (x) => F.yb(x) - 0.012;
  if (lv === 3) { for (const s of [-1, 1]) { const d0 = Math.min(b.cowlX - 0.12, axF - R - 0.07), rear4 = b.pillars.length > 0 && !b.twoDoor && !b.midEngine, xB = b.pillars.length ? b.pillars[0] : Math.max(b.roofR - 0.35, d0 - 1.35), y0 = sill + 0.045;
      band('z', s, [[d0 - 0.06, by(d0)], [d0, by(d0) - 0.12], [d0, y0 + 0.05], [d0 - 0.05, y0], [xB, y0], [xB, by(xB)]], 0.008, 0.0016, gap);
      if (rear4) { const x2 = Math.max(b.pillars[1] !== undefined ? b.pillars[1] - 0.02 : -9, axR + R * 0.4, xB - 1.05); const ex = Math.min(xB - 0.3, axR + R + 0.05); band('z', s, [[xB, y0], [ex, y0], [ex - 0.02, y0 + 0.12], [Math.max(x2, axR + 0.08), cy + R + 0.09], [x2, by(x2)]], 0.008, 0.0016, gap); }
      for (const hx of rear4 ? [xB + 0.17, Math.max(xB - 0.72, axR + 0.24)] : [xB + 0.17]) { const y = F.yb(hx) - 0.1, z = skinZ(hx, y, s); if (z !== null) { const h = mesh(new THREE.CapsuleGeometry(0.013, 0.15, 3, 8), mats.paint, hx, y, z + s * 0.01); h.rotation.z = Math.PI / 2; h.scale.z = 0.8; g.add(h); const k = mesh(new THREE.SphereGeometry(1, 10, 6), gap, hx, y - 0.004, z - s * 0.002); k.scale.set(0.07, 0.022, 0.006); g.add(k); } } 
      const fy = b.beltR - 0.17, fx = axR - 0.12; if (s > 0) band('z', s, [[fx - 0.08, fy], [fx - 0.08, fy + 0.13], [fx + 0.08, fy + 0.13], [fx + 0.08, fy], [fx - 0.08, fy]], 0.006, 0.0016, gap); }
    if (!b.midEngine) { const hz = (x) => F.zw(x) * 0.8, h0 = b.cowlX + 0.03, h1 = hl - 0.27; for (const s of [-1, 1]) band('y', 1, [[h0, s * hz(h0)], [lerp(h0, h1, 0.5), s * hz(0.5) * 0.985], [h1 - 0.1, s * hz(h1) * 0.93], [h1, s * hz(h1) * 0.8]], 0.008, 0.0018, gap); band('y', 1, [[h1, -hz(h1) * 0.8], [h1 + 0.04, 0], [h1, hz(h1) * 0.8]], 0.008, 0.0018, gap); }
    if (!est && !b.midEngine) for (const s of [-1, 1]) band('y', 1, [[b.baseR - 0.02, s * W2 * 0.7], [rearX + 0.13, s * W2 * 0.7]], 0.007, 0.0018, gap);
    if (!b.midEngine) band('x', -1, [[-zT * 0.7, b.c + 0.27], [zT * 0.7, b.c + 0.27]], 0.007, 0.002, gap); }
  if (b.offroad || b.clad) band('x', 1, [[-zN * 0.45, b.c + 0.05], [zN * 0.45, b.c + 0.05]], 0.05, 0.012, CH, 0.15);
  // splitter and skirts: thin blades under the edge
  if (!b.clad && !b.panel && !b.offroad && !b.plain && lv === 3) { const n = 14, P = [], I = []; for (let i = 0; i <= n; i++) { const z = lerp(-zN * 0.9, zN * 0.9, i / n), x = (skinX(b.c + 0.1, z, 1) ?? hl - 0.3); P.push(x + 0.016, b.c + 0.082, z, x - 0.05, b.c + 0.1, z, x + 0.012, b.c + 0.055, z, x - 0.2, b.c + 0.03, z); if (i) { const a = i * 4 - 4, c = i * 4; I.push(a, a + 1, c, a + 1, c + 1, c, a, c, a + 2, c, c + 2, a + 2, a + 2, c + 2, a + 3, c + 2, c + 3, a + 3); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); G.setIndex(I); G.computeVertexNormals(); g.add(new THREE.Mesh(G, MATS.black)); }

  // ---- mirrors ----
  for (const s of [-1, 1]) { const mx = b.cowlX - (b.panel ? 0.42 : 0.42), my = F.yb(mx) + 0.085, mz = (skinZ(mx, my, s) ?? s * W2 * 0.9) * s, mm = b.midEngine || mats.roof !== mats.paint ? MATS.black : mats.paint, big = b.panel ? 1.5 : 1;
    const cap = new THREE.SphereGeometry(1, lv === 3 ? 16 : 8, lv === 3 ? 10 : 5), P = cap.attributes.position; for (let i = 0; i < P.count; i++) if (P.getX(i) < -0.25) P.setX(i, -0.25); cap.computeVertexNormals(); const c = mesh(cap, mm, mx, my + 0.03 * big, s * (mz + 0.14)); c.scale.set(0.085, 0.062 * big, 0.11); g.add(c); const gl = mesh(new THREE.CircleGeometry(1, 12), MATS.glass, mx - 0.0225, my + 0.03 * big, s * (mz + 0.14)); gl.rotation.y = -Math.PI / 2; gl.scale.set(0.095, 0.052 * big, 1); g.add(gl);
    const arm = box(0.05, 0.02, 0.12, MATS.black, mx + 0.01, my - 0.02, s * (mz + 0.04)); arm.rotation.x = -s * 0.25; g.add(arm); }

  // ---- plates, exhausts, wings ----
  const plate = (y, e) => { const x = skinX(y, 0.1, e); if (x === null) return; const up = skinX(y + 0.05, 0.1, e) ?? x, dn = skinX(y - 0.05, 0.1, e) ?? x, m = box(0.014, 0.112, 0.52, mats.plate, x + e * (e > 0 && b.grille === 'oval' ? 0.045 : 0.02), y, 0); m.rotation.z = -Math.atan2(up - dn, 0.1); g.add(m); };
  plate(py, -1); if (!b.midEngine) plate(b.c + 0.17, 1);
  const rx = (skinX(b.c + 0.12, W * 0.25, -1) ?? rearX + 0.08), ex = (z, r, y = b.c + 0.085) => { const x = skinX(y, z, -1) ?? rx, t = new THREE.CylinderGeometry(r, r * 0.96, 0.15, lv === 3 ? 20 : 10, 1, true); t.rotateZ(Math.PI / 2); g.add(mesh(t, CH, x + 0.045, y, z)); const k = new THREE.CircleGeometry(r * 0.99, lv === 3 ? 20 : 10); k.rotateY(-Math.PI / 2); g.add(mesh(k, MATS.black, x - 0.012, y, z)); if (lv === 3) { const o = new THREE.TorusGeometry(r, 0.005, 6, 20); o.rotateY(Math.PI / 2); g.add(mesh(o, CH, x - 0.03, y, z)); } };
  switch (b.exhaust) { case 'quad': for (const z of [-0.62, -0.5, 0.5, 0.62]) ex(z * W / 1.92, 0.047); break; case 'oval': for (const s of [-1, 1]) { ex(s * W * 0.31, 0.05); ex(s * W * 0.27, 0.05); } break; case 'center2': ex(-0.09, 0.06, b.c + 0.12); ex(0.09, 0.06, b.c + 0.12); break; case 'center1': ex(-0.085, 0.055, b.c + 0.17); ex(0.085, 0.055, b.c + 0.17); ex(0, 0.055, b.c + 0.09); break; }
  // an aerofoil swept across the car, thinner and turned down at its ends
  const foil = (x, y, span, chord, thick, tilt, mat, droop = 0) => { const n = lv === 3 ? 14 : 6, m = lv === 3 ? 12 : 6, P = [], I = []; for (let i = 0; i <= n; i++) { const q = -1 + 2 * i / n, k = 1 - 0.25 * Math.pow(Math.abs(q), 4); for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, cx = Math.cos(a) * chord / 2 * k, ct = Math.sin(a) * thick * (0.6 + 0.4 * Math.cos(a)); P.push(x + cx * Math.cos(tilt) - ct * Math.sin(tilt) - 0.05 * q * q * (droop ? -1 : 0), y + cx * Math.sin(tilt) + ct * Math.cos(tilt) - droop * q * q, q * span / 2); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, c = i * m + (j + 1) % m; I.push(a, a + m, c, c, a + m, c + m); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); G.setIndex(I); G.computeVertexNormals(); g.add(new THREE.Mesh(G, mat)); };
  const deckY = skinY(rearX + 0.14, 0) ?? b.tailH;
  if (b.wing === 'lip') foil(rearX + 0.11, deckY + 0.014, W * 0.8, 0.13, 0.013, -0.18, b.midEngine ? MATS.black : mats.paint, 0.035);
  if (b.wing === 'roof') foil(b.roofR - 0.11, b.H - 0.035, W * 0.66, 0.3, 0.018, 0.06, mats.roof, 0.03);
  if (b.wing === 'wing' || b.wing === 'swan') { const sw = b.wing === 'swan', wy = sw ? b.H - 0.02 : b.tailH + 0.22, wx = rearX + (sw ? 0.3 : 0.24); foil(wx, wy, W * 0.9, sw ? 0.34 : 0.28, 0.016, 0.1, MATS.black); for (const s of [-1, 1]) { g.add(box(0.36, sw ? 0.15 : 0.09, 0.012, MATS.black, wx, wy, s * W * 0.45)); const y0 = skinY(wx + 0.12, s * W * 0.2) ?? b.tailH, h = wy + (sw ? 0.05 : 0) - y0, st = box(0.07, h + 0.03, 0.018, MATS.black, wx + 0.07, y0 + h / 2, s * W * 0.2); st.rotation.z = 0.2; g.add(st); if (sw) g.add(box(0.14, 0.02, 0.018, MATS.black, wx + 0.02, wy + 0.045, s * W * 0.2)); } }
  if (b.spare) { const y = b.c + 0.55 + b.wheelR * 0.5, x = (skinX(y, 0, -1) ?? rearX) - 0.12, t = new THREE.TorusGeometry(b.wheelR * 0.7, 0.13, 12, 28); t.rotateY(Math.PI / 2); g.add(mesh(t, MATS.tire, x, y, 0)); const c = mesh(new THREE.CylinderGeometry(b.wheelR * 0.66, b.wheelR * 0.7, 0.2, 28), mats.paint, x - 0.05, y, 0); c.rotation.z = Math.PI / 2; g.add(c); }
  if (b.rack || b.rails) { const rl = b.roofF - b.roofR, rm = (b.roofF + b.roofR) / 2, rz = F.gz(rm, F.yTop(rm)) - 0.1, y = b.H + (b.rack ? 0.075 : 0.035); for (const s of [-1, 1]) { const t = new THREE.CapsuleGeometry(b.rack ? 0.022 : 0.014, rl * 0.86, 3, 8); t.rotateZ(Math.PI / 2); g.add(mesh(t, b.rack ? MATS.black : CH, rm, y, s * rz)); for (const k of [-0.4, 0, 0.4]) g.add(box(0.05, 0.08, 0.025, MATS.black, rm + k * rl, y - 0.035, s * rz)); }
    if (b.rack) { for (let k = 0; k < 5; k++) g.add(box(0.035, 0.03, rz * 2, MATS.black, b.roofR + 0.12 + k * (rl - 0.3) / 4, y, 0)); g.add(box(0.075, 0.075, rz * 1.6, MATS.lampHouse, b.roofF - 0.1, y + 0.03, 0)); g.add(box(0.08, 0.04, rz * 1.5, MATS.head, b.roofF - 0.098, y + 0.03, 0)); } }
  if (b.midEngine) { for (let i = 0; i < 4; i++) { const x = b.roofR - 0.5 - i * 0.14; band('y', 1, [[x, -W * 0.17], [x, W * 0.17]], 0.05, 0.012, MATS.lampHouse, 0.1); }
    const x0 = axR + R + 0.09; for (const s of [-1, 1]) patch('z', s, [[x0, 0.4], [x0 + 0.12, 0.36], [x0 + 0.5, 0.56], [x0 + 0.3, 0.63], [x0 + 0.04, 0.62]], 0.04, 0.004, MATS.black); }
  if (b.cLine) for (const s of [-1, 1]) { const P = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * (0.35 + 1.25 * i / 24); P.push([-0.28 + Math.cos(a) * 0.5, 0.62 + Math.sin(a) * 0.3]); } band('z', s, P, 0.024, 0.006, CH, 0.05); }
  if (b.chromeTrim) for (const s of [-1, 1]) band('z', s, [[axF - R - 0.05, sill + 0.05], [axR + R + 0.05, sill + 0.05]], 0.016, 0.006, CH, 0.2);
  if (lv === 3) { const ax = b.roofR + 0.12, ay = skinY(ax, 0) ?? b.H, fin = mesh(new THREE.ConeGeometry(0.03, 0.06, 10), mats.roof, ax, ay + 0.026, 0); fin.scale.set(2.4, 1, 0.7); g.add(fin); }
  band('x', -1, [[-0.16, est || b.midEngine ? b.H - 0.075 : ty + 0.045], [0.16, est || b.midEngine ? b.H - 0.075 : ty + 0.045]], 0.012, 0.004, mats.tail, 0.08);

  // ---- indicators: laid over the lamps, shown only while they flash ----
  const amber = (view, e, pts, w) => { const n = g.children.length; band(view, e, pts, w, 0.015, MATS.amber, 0.04); return g.children.length > n ? g.children.pop() : null; };
  const lampY = lampLow - 0.02;
  for (const [s, key] of [[-1, 'l'], [1, 'r']]) { const f = amber('x', 1, [[s * zN * 0.72, lampY], [s * zN * 0.96, lampY + 0.012]], 0.03), r = amber('x', -1, [[s * zT * 0.7, ty - 0.055], [s * zT * 0.95, ty - 0.055]], 0.035), mx = b.cowlX - 0.42, m = box(0.02, 0.014, 0.1, MATS.amber, mx + 0.078, F.yb(mx) + 0.115, s * (zAt(mx, F.yb(mx) + 0.085) + 0.15)); for (const q of [f, r, m]) if (q) { q.parent = null; ind[key].push(q); } }
  if (cg) for (const m of [...g.children]) if (m.material === MATS.gap) cg.add(new THREE.Mesh(m.geometry, m.material).copy(m));
  return { g, cg, ind, axF, axR, zAt, skinZ, skinX, skinY };
}
function lineY(a, b, x) { return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }

/** a car from its modelled file, with the same handles as a hand-built one */
function modelCar(b, mats, detail, sporty) {
  const car = assembleModel(b, { ...mats, glass: MATS.glass }, { full: detail, cabin: sporty && detail, ind: MATS.amber, bare: !!mats.bare });
  let pr = null; const probe = () => (pr || (pr = MODELS[b.model].probe || (MODELS[b.model].probe = skinProbe(skinTriangles(b.model)))));
  car.skin = { skinZ: (x, y, s = 1) => probe()(0, 1, 2, x, y, s), skinX: (y, z, e) => probe()(1, 2, 0, y, z, e), skinY: (x, z) => probe()(0, 2, 1, x, z, 1) };
  return car;
}
/** every kind of car that has a modelled file */
export const MODELLED = ['bus', 'c32', 'city', 'classic', 'compact', 'coupe', 'crossover', 'd250', 'dakar', 'drei', 'drei330', 'e46', 'ev', 'g4', 'golfo', 'gt3', 'gtb', 'gti', 'hatch', 'kasten', 'kay', 'koffer', 'limo', 'm3', 'm5b', 'maybach', 'mpv', 'offroad', 'oldie', 'pickup', 'r6', 'roadster', 'rs6', 's4', 'sedan', 'suv', 'truck', 'v10', 'v12', 'van', 'w16', 'wagon', 'xm'];
export async function loadCars(onStep) {
  linkHeads(MATS.head); await loadCarModels(MODELLED, onStep);
  for (const c of CARS) bodyFrom(c.body, c.id);
  for (const k in TRAFFIC_BODIES) bodyFrom(TRAFFIC_BODIES[k], k);
}
function assemble(b, mats, detail, sporty) {
  if (b.model && MODELS[b.model]) return modelCar(b, mats, detail, sporty);
  const { g, cg, ind, axF, axR, zAt, skinZ, skinX, skinY } = buildBody(b, mats, detail, sporty && detail);
  if (sporty && detail) { // the player car also gets a hollow-cabin body for the cockpit view
    const cb = cg; cb.rotation.y = Math.PI / 2; const h = new THREE.Group(); h.add(cb); mats.cabinBody = bake(h); mats.cabinBody.visible = false;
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
    const w = buildWheel(b.wheelR, tw, detail, sporty, s, mats.rim, b.offroad, b.rim);
    const steer = new THREE.Group();
    steer.position.set(s * (b.W / 2 - tw * 0.5 - (sporty ? 0.012 : 0.03)), b.wheelR, -ax);
    w.rotation.y = Math.PI / 2;             // wheel axis: z -> x
    steer.add(w); car.add(steer); wheels.push(w.userData.spin); if (isF) front.push(steer);
  }
  if (mats.cabinBody) car.add(mats.cabinBody);
  car.userData = { wheels, front, ind, body: baked, cabinBody: mats.cabinBody || null, L: b.L, W: b.W, H: b.H, wheelR: b.wheelR };
  car.skin = { skinZ, skinX, skinY };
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
  // hatchbacks, estates and off-roaders carry it on the back of the roof, the others on the boot lid
  const W = b.W, onRoof = b.model && b.roofR < -b.L / 2 + 0.75, z = onRoof ? 0.12 - b.roofR : b.L / 2, y0 = (onRoof && skinTop(b.model, b.roofR + 0.1)) || b.tailH, w = onRoof ? 0.8 : 1;
  if (kind === 1) { const d = box(W * (onRoof ? 0.6 : 0.62), 0.045, onRoof ? 0.26 : 0.2, paint, 0, y0 + (onRoof ? 0.005 : 0.035), z - (onRoof ? 0.04 : 0.22)); d.rotation.x = onRoof ? 0.06 : -0.3; car.add(d); return; }
  const carbon = MATS.black, h = onRoof ? 0.2 : 0.3, y = y0 + h, blade = box(W * 0.9 * w, 0.03, 0.3, carbon, 0, y, z - 0.28); blade.rotation.x = 0.1; car.add(blade);
  for (const sx of [-1, 1]) { car.add(box(0.03, h + 0.06, 0.16, carbon, sx * W * 0.24, y0 + h / 2 - 0.03, z - 0.26)); car.add(box(0.015, 0.1, 0.34, carbon, sx * W * 0.45 * w, y + 0.01, z - 0.28)); }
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
  const u = { uRoof: { value: new THREE.Vector4(1, 1, 1, 99) }, uDmg: { value: 0 }, uHalfL: { value: b.L / 2 }, uLiv: { value: kind }, uLivCol: { value: new THREE.Color(0xf2f2f2) }, uDim: { value: new THREE.Vector4(b.W / 2, b.noseH * 0.92, b.c + (b.beltR - b.c) * 0.5, b.c + 0.36) } };
  paint.userData.livery = u;
  paint.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLivPos;').replace('#include <common>', '#include <common>\nuniform float uDmg; uniform float uHalfL;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLivPos = position;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLivPos; varying float vDent;\nuniform float uLiv; uniform vec4 uRoof; uniform vec3 uLivCol; uniform vec4 uDim; uniform float uDmg; uniform float uHalfL;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vLivPos.y > uRoof.w) diffuseColor.rgb = uRoof.rgb * diffuseColor.rgb / max(diffuse, vec3(0.004));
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
      #ifdef USE_CLEARCOAT
      material.clearcoat *= 1.0 - smoothstep(0.1, 0.5, vDent);
      #endif`);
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
  const plates = { maybach: 'K IM 680', m3: 'M TY 40', rs6: 'DO TS 6', w16: 'AU S 16', r6: 'H WF 600', m5b: 'M NA 750', g4: 'A VK 4', kay: 'B CR 640', xm: 'M KO 748', dakar: 'B RA 70', gt3: 'B RS 525', gtb: 'K RA 730' };
  const mats = { bare: style.wing > 0, paint, roof, tail, plate: plateMat(plates[spec.id] || 'A TR ' + spec.sound.cyl),
    rim: style.club?.rims ? new THREE.MeshStandardMaterial({ color: style.club.col, roughness: 0.3, metalness: 0.8 }) : RIM_MATS[style.rim || 0] || (spec.blackWheels ? RIM_BLACK : MATS.rim), chrome: spec.blackout ? CHROME_BLACK : null,
    accent: spec.id === 'r6' ? new THREE.MeshStandardMaterial({ color: 0x2a6cff, emissive: 0x0a2050, roughness: 0.4 }) : null };
  if (style.club?.paint) { paint.color.setHex(style.club.col); paintFinish(paint, spec, 0); }
  livery(paint, spec.body, style.club?.liv ? 5 : style.liv === 5 ? 6 : style.liv || 0);
  const car = assemble(spec.body, mats, true, true);
  if (style.wing) addWing(car, spec.body, style.wing, paint);
  if (style.roof === 1) addRoofTree(car, spec.body);
  car.add(shadowMesh(spec.body.L, spec.body.W));
  const dmg = paint.userData.livery.uDmg;
  addDents(car, spec.body, [paint, roof, tail, mats.plate, car.userData.head]);
  Object.assign(car.userData, { paint, roof, tail, spec, club: style.club || null, dmg });
  if (car.userData.model && spec.twoTone) { const v = paint.userData.livery.uRoof.value; v.w = spec.body.beltR + 0.02; v.set(roof.color.r, roof.color.g, roof.color.b, v.w); }
  liveryColour(car);
  return car;
}
export function setCarColor(car, spec, i) {
  if (spec.colors[i] === undefined) return;
  car.userData.paint.color.setHex(spec.colors[i]); paintFinish(car.userData.paint, spec, i);
  if (spec.twoTone) { const q = car.userData.roof.color.setHex(spec.twoTone[i]), v = car.userData.paint.userData.livery?.uRoof.value; if (v && car.userData.model) v.set(q.r, q.g, q.b, v.w); }
  liveryColour(car);
}
/** Polizei mode: the patrol car, with the cabin for the cockpit view; returns { car, body } */
export function buildPlayerPolice() { const car = buildPolice(true); car.userData.roof = car.userData.paint; return { car, body: car.userData.policeBody }; }
/** LKW mode: the articulated lorry, with a hollow cab for the cockpit view */
export function buildPlayerTruck(cab = 0xc8281e) { const car = buildTruck(true); car.userData.paint.color.setHex(cab); if (car.userData.model) car.userData.boxM.color.setHex(0xc9cccd); return car; }

// curtain-sider decal: strap lines, the haulier's name and a swoosh, drawn over any trailer colour
const FIRMS = [['NORDFRACHT', 'LOGISTIK · HAMBURG · MÜNCHEN', '#d6281e'], ['FROSTFUCHS', 'TIEFKÜHLKOST · FRISCH VOM NORDEN', '#e8660c'], ['WATTKORN', 'BIOMARKT · AUS DER REGION', '#3f9a4a']], decals = {};
function trailerDecalMat(firm = 0, light = false) {
  const key = firm + (light ? 'l' : 'd'); if (decals[key]) return decals[key]; const [name, line, mark] = FIRMS[firm], ink = light ? '244,245,246' : '14,26,48';
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  for (let x = 18; x < 1024; x += 37) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x, 0, 3, 256); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 3, 0, 2, 256); }   // tensioning straps
  for (let x = 0; x < 1024; x += 9) { g.fillStyle = `rgba(0,0,0,${0.025 + 0.02 * Math.sin(x * 0.7)})`; g.fillRect(x, 0, 5, 256); }   // curtain folds
  g.fillStyle = `rgba(${ink},0.92)`; g.font = 'bold 96px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(name, 300, 118);
  g.font = 'bold 30px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif'; g.fillStyle = `rgba(${ink},0.8)`; g.fillText(line, 304, 186);
  g.lineCap = 'round'; g.strokeStyle = g.fillStyle = mark;
  if (firm === 1) { g.beginPath(); g.moveTo(170, 70); g.lineTo(200, 104); g.lineTo(236, 104); g.lineTo(266, 70); g.lineTo(262, 140); g.lineTo(218, 196); g.lineTo(174, 140); g.fill(); }
  else if (firm === 2) { g.lineWidth = 9; g.beginPath(); g.moveTo(222, 200); g.lineTo(222, 70); g.stroke(); for (const y of [80, 106, 132, 158]) for (const k of [-1, 1]) { g.beginPath(); g.ellipse(222 + k * 20, y, 20, 9, -k * 0.7, 0, 6.3); g.fill(); } }
  else { g.lineWidth = 16; g.beginPath(); g.moveTo(170, 190); g.quadraticCurveTo(220, 60, 290, 56); g.stroke(); g.strokeStyle = `rgba(${ink},0.85)`; g.lineWidth = 10; g.beginPath(); g.moveTo(140, 200); g.quadraticCurveTo(200, 90, 262, 84); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (decals[key] = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
}

// a modern tractor unit (high roof cab, chrome grille, roof lamps, side fairings) pulling a 13.6 m curtain-sider
// with contour markings, side guards and a triple-axle bogie. cockpit = true: the cab's glass is its own
// group (userData.body) that the cockpit view hides, so the driver looks out through open windows.
function buildTruck(cockpit = false) {
  if (MODELS.truck) {
    const g = assembleTruck({ paint: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.36 }), boxM: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), tail: tailProto.clone(), plate: MATS.plate, glass: MATS.glass, ind: MATS.amber, decal: trailerDecalMat() }, cockpit);
    g.add(shadowMesh(g.userData.L, g.userData.W + 0.3)); return g;
  }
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
  const cr = 0.2, corner = (sd, y0, y1, mat) => { const q = new THREE.CylinderGeometry(cr, cr, y1 - y0, 8, 1, true, sd > 0 ? Math.PI / 2 : Math.PI, Math.PI / 2); h.add(mesh(q, mat, sd * (hw - cr), (y0 + y1) / 2, zF + cr)); };
  for (const sd of [-1, 1]) { corner(sd, 0.9, 2.3, paint); corner(sd, 2.3, 3.08, paint); corner(sd, 3.08, 3.72, paint); }
  h.add(box(W - cr * 2, 1.4, 0.08, paint, 0, 1.6, zF + 0.04));                                     // front panel up to the windscreen
  h.add(box(1.8, 0.92, 0.04, MATS.black, 0, 1.62, zF - 0.01));                            // grille
  for (let k = 0; k < 5; k++) h.add(box(1.74, 0.05, 0.05, MATS.chrome, 0, 1.24 + k * 0.19, zF - 0.035));
  h.add(box(0.5, 0.09, 0.05, MATS.chrome, 0, 2.18, zF - 0.03));                           // badge bar
  h.add(box(W - 0.3, 0.42, 0.28, dark, 0, 0.74, zF + 0.06)); for (const sd of [-1, 1]) { const q = new THREE.CylinderGeometry(cr, cr, 0.42, 8, 1, false, sd > 0 ? Math.PI / 2 : Math.PI, Math.PI / 2); h.add(mesh(q, dark, sd * (hw - cr + 0.02), 0.74, zF + cr - 0.08)); h.add(box(0.1, 0.42, 0.3, dark, sd * (hw - 0.03), 0.74, zF + cr + 0.07)); }                            // bumper
  h.add(box(W * 0.7, 0.08, 0.3, MATS.black, 0, 0.5, zF + 0.1));                          // spoiler lip
  for (const sd of [-1, 1]) {
    h.add(box(0.56, 0.2, 0.06, MATS.lampHouse, sd * 0.88, 0.88, zF - 0.09));              // headlight cluster
    h.add(box(0.36, 0.13, 0.03, MATS.head, sd * 0.95, 0.89, zF - 0.115));
    h.add(box(0.5, 0.025, 0.03, MATS.head, sd * 0.88, 0.99, zF - 0.115));                 // daytime running light
    h.add(box(0.14, 0.09, 0.03, MATS.head, sd * 0.98, 0.62, zF - 0.06));                  // fog light
        // side: lower panel, door seams, handle, window, rear quarter
    h.add(box(0.06, 1.15, cabL - cr, paint, sd * (hw - 0.03), 1.725, cz + cr / 2));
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
  glassG.add(box(W - cr * 2, 0.74, 0.04, MATS.glass, 0, 2.65, zF + 0.03));                    // windscreen
  h.add(box(W - 0.1, 0.07, 0.24, MATS.black, 0, 3.04, zF - 0.05));                        // sun visor
  h.add(box(W - cr * 2, 0.12, 0.1, paint, 0, 3.04, zF + 0.05));
  // high roof (bunk + headroom), rounded at the front, roof lamps
  h.add(box(W - cr * 2, 0.66, 0.24, paint, 0, 3.4, zF + 0.12));
  { const c = new THREE.CylinderGeometry(0.22, 0.22, W - cr * 2, 14); c.rotateZ(Math.PI / 2); h.add(mesh(c, paint, 0, 3.71, zF + 0.22)); for (const sd of [-1, 1]) { const q = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); q.scale(cr, 0.22, cr + 0.01); h.add(mesh(q, paint, sd * (hw - cr), 3.71, zF + cr + 0.01)); } }
  h.add(box(W - 0.01, 0.7, cabL - cr, paint, 0, 3.37, cz + cr / 2)); { const c = new THREE.CylinderGeometry(0.22, 0.22, cabL - cr, 10, 1, true); c.rotateX(Math.PI / 2); for (const sd of [-1, 1]) h.add(mesh(c, paint, sd * (hw - 0.225), 3.71, cz + cr / 2)); h.add(box(W - 0.44, 0.22, cabL - cr, paint, 0, 3.82, cz + cr / 2)); }
  h.add(box(W, 0.1, cabL - cr, paint, 0, 3.05, cz + cr / 2));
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
// Things fixed to a finished car, laid on its real skin: a lamp standing on the roof, a strip or lettering that follows the side.
// x runs forward from the middle of the car, z to its side.
function roofLamp(car, x, z, w, h, d, mat) { const lo = Math.min(...[-1, 0, 1].flatMap((i) => [-1, 1].map((j) => car.skin.skinY(x + i * d / 2, z + j * w / 2) ?? 9))); if (lo > 8) return; car.add(box(w, h + 0.03, d, mat, z, lo + h / 2 - 0.005, -x)); }
function noseLamp(car, y, z, w, h, mat) { const x = car.skin.skinX(y, z, 1); if (x != null) car.add(box(w, h, 0.03, mat, z, y, -x - 0.012)); }
function sideSheet(car, x, y, w, h, mat, sd, off = 0.014) {
  const G = new THREE.PlaneGeometry(w, h, Math.max(2, Math.ceil(w / 0.16)), 8), P = G.attributes.position; let last = car.userData.W / 2;
  for (let i = 0; i < P.count; i++) { const cx = x + sd * P.getX(i), cy = y + P.getY(i), z = car.skin.skinZ(cx, cy, 1); if (z != null) last = Math.abs(z); P.setXYZ(i, sd * (last + off), cy, -cx); }
  G.computeVertexNormals(); car.add(new THREE.Mesh(G, mat));
}
function buildSwat() {
  const paint = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.55, metalness: 0.3 }), tail = tailProto.clone();
  const b = { ...TRAFFIC_BODIES.van, grille: 'plain', head: 'slim' };
  const car = assemble(b, { paint, roof: paint, tail, plate: plateMat('NRW 1-110') }, false, false);
  const blueA = new THREE.MeshStandardMaterial({ color: 0x1030ff, emissive: 0x2050ff, emissiveIntensity: 0.2 }), blueB = blueA.clone();
  const hl = b.L / 2, W = b.W;
  roofLamp(car, b.roofF - 0.25, -0.4, 0.5, 0.1, 0.25, blueA); roofLamp(car, b.roofF - 0.25, 0.4, 0.5, 0.1, 0.25, blueB);
  noseLamp(car, b.noseH - 0.05, -0.35, 0.12, 0.05, blueA); noseLamp(car, b.noseH - 0.05, 0.35, 0.12, 0.05, blueB);
  for (const y of [b.c + 0.16, b.c + 0.42]) { const pts = [-1, -0.6, 0, 0.6, 1].map((k) => { const z = k * W * 0.36, x = car.skin.skinX(y, z, 1) ?? hl - 0.2; return new THREE.Vector3(z, y, -x - (Math.abs(k) === 1 ? -0.02 : 0.11)); }); car.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.035, 8), MATS.black, 0, 0, 0)); }   // push bar
  const txt = new THREE.MeshBasicMaterial({ map: textTex('POLIZEI', '#e8ecf2'), transparent: true });
  for (const sd of [-1, 1]) sideSheet(car, -0.5, 1.56, 1.9, 0.36, txt, sd);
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
  roofLamp(car, b.roofF - 0.25, -0.42, 0.5, 0.12, 0.25, blueA); roofLamp(car, b.roofF - 0.25, 0.42, 0.5, 0.12, 0.25, blueB);
  roofLamp(car, b.roofR + 0.2, -0.5, 0.3, 0.12, 0.2, blueB); roofLamp(car, b.roofR + 0.2, 0.5, 0.3, 0.12, 0.2, blueA);
  noseLamp(car, b.noseH - 0.05, -0.35, 0.12, 0.05, blueA); noseLamp(car, b.noseH - 0.05, 0.35, 0.12, 0.05, blueB);
  for (const sd of [-1, 1]) sideSheet(car, -0.1, 1.08, b.L * 0.8, 0.2, band, sd, 0.006);
  const txt = new THREE.MeshBasicMaterial({ map: textTex('RETTUNGSDIENST', '#d8201a', 768), transparent: true });
  for (const sd of [-1, 1]) sideSheet(car, -0.7, 1.52, 2.4, 0.28, txt, sd);
  car.add(shadowMesh(b.L, b.W));
  Object.assign(car.userData, { paint, tail, blue: [blueA, blueB], isPolice: true });
  return car;
}

// farm tractor (green, big rear wheels, glass cab, orange beacon), for the country roads
function buildTractor() {
  const g = new THREE.Group(), h = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x2f7a35, roughness: 0.5, metalness: 0.3 }), tail = tailProto.clone();
  const L = 4.6, W = 2.3, front = -L / 2;
  // a rounded block: w × h seen from the front, d long, edges rounded by r
  const soft = (w, hh, d, r, mat, x, y, z) => { const q = new THREE.ExtrudeGeometry(roundedPath([[-w / 2 + r / 2, -hh / 2 + r / 2], [w / 2 - r / 2, -hh / 2 + r / 2], [w / 2 - r / 2, hh / 2 - r / 2], [-w / 2 + r / 2, hh / 2 - r / 2]], r), { depth: d - r, bevelEnabled: true, bevelSize: r / 2, bevelThickness: r / 2, bevelSegments: 3, curveSegments: 5 }); q.translate(0, 0, -(d - r) / 2); return mesh(q, mat, x, y, z); };
  h.add(soft(0.9, 0.92, 2.2, 0.22, paint, 0, 1.27, front + 1.2));               // bonnet
  h.add(box(0.7, 0.3, 2.3, MATS.black, 0, 0.72, front + 1.3));
  h.add(soft(0.72, 0.6, 0.12, 0.08, MATS.black, 0, 1.27, front + 0.09));       // grille
  for (let k = 0; k < 4; k++) h.add(box(0.012, 0.09, 1.1, MATS.black, 0.452, 1.06 + k * 0.14, front + 1.1), box(0.012, 0.09, 1.1, MATS.black, -0.452, 1.06 + k * 0.14, front + 1.1));   // cooling slots
  { const q = new THREE.CylinderGeometry(0.045, 0.045, 1.1, 10); h.add(mesh(q, MATS.black, 0.5, 2.0, front + 2.1)); const c = new THREE.CylinderGeometry(0.075, 0.075, 0.5, 12); h.add(mesh(c, MATS.chrome, 0.5, 1.95, front + 2.1)); }   // exhaust
  h.add(soft(1.5, 1.6, 1.5, 0.16, MATS.glass, 0, 2.35, 0.75));                 // glass cab
  for (const x of [-0.72, 0.72]) for (const z of [0.05, 1.45]) h.add(box(0.07, 1.6, 0.07, MATS.black, x, 2.35, z));
  h.add(soft(1.7, 0.16, 1.75, 0.14, paint, 0, 3.2, 0.75));                      // roof
  { const q = new THREE.CylinderGeometry(0.06, 0.07, 0.14, 10); h.add(mesh(q, MATS.amber, 0.5, 3.34, 0.75)); }   // beacon
  h.add(soft(1.5, 0.55, 0.9, 0.12, paint, 0, 1.2, 1.85));                       // rear body
  for (const sd of [-1, 1]) { h.add(box(0.2, 0.08, 0.05, MATS.head, sd * 0.22, 1.43, front + 0.035)); h.add(box(0.12, 0.08, 0.06, tail, sd * 0.7, 1.2, L / 2 - 0.1));
    const sh = new THREE.CylinderGeometry(0.93, 0.93, 0.6, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76); sh.rotateZ(Math.PI / 2); const two = sh.clone(); { const I = two.index.array, N = two.attributes.normal.array; for (let i = 0; i < I.length; i += 3) { const k = I[i]; I[i] = I[i + 1]; I[i + 1] = k; } for (let i = 0; i < N.length; i++) N[i] = -N[i]; } h.add(mesh(sh, paint, sd * 0.88, 0.86, 1.45), mesh(two, MATS.black, sd * 0.88, 0.86, 1.45)); }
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
// Built on the big estate (lowered, wider arches, carbon aero).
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
  const y0 = 0.3, y1 = 0.92, z0 = -hl * (b.model ? 0.84 : 0.97), z1 = hl * 0.97, len = z1 - z0;
  const SK = car.skin;
  for (const sd of [-1, 1]) {
    const nu = detail ? 60 : 32, nv = detail ? 8 : 5, pos = [], uv = [], idx = [], ok = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const z = z0 + len * i / nu, y = y0 + (y1 - y0) * j / nv, k = SK.skinZ(-z, y, sd); ok.push(k !== null); pos.push(sd * Math.abs(k ?? W / 2) + sd * 0.005, y, z); uv.push(sd < 0 ? i / nu : 1 - i / nu, j / nv); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, bq = a + nv + 1; if (ok[a] && ok[bq] && ok[a + 1] && ok[bq + 1]) idx.push(a, bq, a + 1, bq, bq + 1, a + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const liv = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: liveryTexture(sd < 0, b, len, y0, y1), transparent: true, roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); liv.userData.beacon = true; car.add(liv);
  }
  // bonnet lettering, tailgate band, roof number
  const hood = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.2, 10, 3), new THREE.MeshStandardMaterial({ map: textTex('POLIZEI', '#1f4aa8'), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  { const hp = hood.geometry.attributes.position; hood.geometry.rotateX(-Math.PI / 2); for (let i = 0; i < hp.count; i++) hp.setY(i, (SK.skinY(hl - 0.62 - hp.getZ(i), hp.getX(i)) ?? b.hoodH) + 0.006); hood.position.set(0, 0, -(hl - 0.62)); hood.geometry.computeVertexNormals(); } car.add(hood);
  const band = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = '#1f4aa8'; g.fillRect(0, 16, 512, 80); g.fillStyle = '#d6f000'; g.fillRect(0, 4, 512, 8);
    g.fillStyle = '#fff'; g.font = 'bold 52px "DIN Alternate","Bahnschrift","Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLIZEI', 256, 58);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const bg = new THREE.PlaneGeometry(W * (b.model ? 0.46 : 0.8), 0.15, 14, 2), bp = bg.attributes.position, by = b.model ? 0.93 : b.tailH - 0.215; for (let i = 0; i < bp.count; i++) { const x = SK.skinX(by + bp.getY(i), bp.getX(i), -1); bp.setZ(i, (x === null ? hl : -x) + 0.006); }
  const back = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: band, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })); back.position.set(0, by, 0); car.add(back);
  const roofNo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshStandardMaterial({ map: textTex('14-2', '#13306e', 256, 128), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
  roofNo.rotation.set(-Math.PI / 2, 0, Math.PI); roofNo.position.set(0, b.H + 0.018, roofZ + 0.35); car.add(roofNo);
  // slim LED light bar: blue ends, rear message display
  car.add(box(1.18, 0.06, 0.26, MATS.black, 0, b.H + 0.045, roofZ - 0.2));
  car.add(box(0.36, 0.07, 0.24, blueA, -0.4, b.H + 0.06, roofZ - 0.2), box(0.36, 0.07, 0.24, blueB, 0.4, b.H + 0.06, roofZ - 0.2));
  car.add(box(0.42, 0.07, 0.22, new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.3, metalness: 0.4 }), 0, b.H + 0.06, roofZ - 0.2));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.062), new THREE.MeshBasicMaterial({ map: POLICE_SIGN.texture, toneMapped: false })); sign.position.set(0, b.H + 0.062, roofZ - 0.2 + 0.112); car.add(sign);
  // flashers in the grille and the front bumper
  for (const [x, y, w, m] of [[-0.24, b.hoodH - 0.2, 0.12, blueA], [0.24, b.hoodH - 0.2, 0.12, blueB], [-0.62, b.c + 0.28, 0.08, blueB], [0.62, b.c + 0.28, 0.08, blueA]]) if (SK.skinX(y, x, 1) !== null) car.add(box(w, 0.035, 0.04, m, x, y, -(SK.skinX(y, x, 1) ?? hl) - 0.012));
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
    if (m === MATS.wellLiner) { const N = g.attributes.normal.array; for (let i = 0; i < N.length; i += 3) { N[i] = N[i + 2] = 0; N[i + 1] = -1; } c.setHex(0x020202); }   // the wheel well must not mirror the sky
    const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); (lamp ? by.lamps : by.rest).push(g);
  });
  // exact: the full car merged as it is (middle distance: same look, a few draw calls instead of ~40)
  if (exact) { const j = (l) => (l.length ? mergeGeometries(l) : null); return { paint: j(by.paint), rest: j(by.rest), lamps: j(by.lamps), tail: j(by.tail) }; }
  const m = (l, cell) => l.length ? cluster(mergeGeometries(l), cell) : null;
  const j = (g, w) => (g && w ? mergeGeometries([g, w]) : g || w);
  return { paint: m(by.paint, 0.05), rest: j(m(by.rest, 0.05), plainWheels(t, 14)), lamps: m(by.lamps, 0.03), paint2: m(by.paint, 0.22), rest2: j(m(by.rest, 0.3), plainWheels(t, 10)) };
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
      let src = t, midT = null;
      const sport = CARS.find((c) => c.id === kind), b = sport ? sport.body : TRAFFIC_BODIES[kind];
      if (b && !t.userData.model) { COARSE = 1; try { src = assemble(b, { paint: u.paint, roof: u.roof || u.paint, tail: u.tail, plate: MATS.plate }, false, false); COARSE = 1.5; midT = assemble(b, { paint: u.paint, roof: u.roof || u.paint, tail: u.tail, plate: MATS.plate, rim: t.rimM }, false, !!sport); } finally { COARSE = 0; } }
      if (u.model) { const q = modelLods(u.model.id); u.lod = q.lod; u.mid = q.mid; } else u.lod = lodGeometry(src, u.paint, u.roof || u.paint);
      if (midT) u.midT = midT;
    }
    // middle distance: the whole car merged exactly as it is, wheels standing still (too far to see them turn)
    if (u.lod && !u.mid) { u.mid = lodGeometry(u.midT || t, u.paint, u.roof || u.paint, true, u.tail); delete u.midT; }
    castShadows(t);   // only drawn into the shadow map on High
    if (u.L) addWetStreaks(t, u.L, u.W);   // lamp reflections on a wet road (hidden while it is dry)
    return (this.templates[kind] = t);
  }
  create(kind, rng = Math.random, colour = null) {
    const t = this._template(kind), u = t.userData;
    const paint = u.paint.clone(), tail = u.tail.clone(), boxM = u.boxM ? u.boxM.clone() : null;
    if (u.isTruck) { paint.color.setHex(TRUCK_COLORS[(rng() * TRUCK_COLORS.length) | 0]); boxM.color.setHex(rng() < 0.5 ? 0xe9e9e6 : TRUCK_COLORS[(rng() * TRUCK_COLORS.length) | 0]); }
    else if (u.colors) paint.color.setHex(u.colors[(rng() * u.colors.length) | 0]);
    else if (kind === 'kasten' || kind === 'koffer') paint.color.setHex(LKW_COLORS[(rng() * LKW_COLORS.length) | 0]);
    else if (!u.isPolice) paint.color.setHex(TRAFFIC_COLORS[(rng() * TRAFFIC_COLORS.length) | 0]);
    if (colour !== null) paint.color.setHex(colour);
    const blue = u.blue ? u.blue.map((m) => m.clone()) : null;
    // Object3D.clone() deep-copies userData through JSON, which would serialise
    // every mesh we keep handles to, so stash the handles while cloning.
    const stash = []; t.traverse((o) => { stash.push([o, o.userData]); o.userData = {}; });
    const car = t.clone(true);
    for (const [o, d] of stash) o.userData = d;
    const base = u.isTruck && trailerDecalMat(), sign = base && trailerDecalMat((rng() * FIRMS.length) | 0, boxM.color.getHSL({}).l < 0.42);   // whose trailer it is, in letters that show on its colour
    const wheels = [], ind = { l: [], r: [] };
    car.traverse((o) => {
      if (o.isMesh) {
        if (base && o.material === base) o.material = sign;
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
      const one = (pg, rg, bg) => { const g = bakePaint(pg, bg ? bakePaint(bg, rg, boxM.color) : rg, paint.color); return g ? new THREE.Mesh(g, LOD_MATS.rest) : null; };
      const lamp = () => { const m = new THREE.Mesh(u.lod.lamps, LOD_MATS.lamps); m.userData.lamp = true; return m; };
      { const m = one(u.lod.paint, u.lod.rest, u.lod.box); if (m) lo.add(m); }
      if (u.lod.lamps) lo.add(lamp());
      lo.visible = false; car.add(lo);
      // very far: a coarser shell of the same car (a few pixels wide), lamps kept for the night
      const lo2 = new THREE.Group(); lo2.name = 'lod2'; lo2.visible = false;
      { const m = one(u.lod.paint2, u.lod.rest2, u.lod.box2); if (m) lo2.add(m); }
      if (u.lod.lamps) lo2.add(lamp());
      car.add(lo2);
      const shadow = hi.filter((o) => o.isMesh && ((o.material.transparent && o.material.map) || o.userData.beacon));   // the blob shadow, and a patrol car's stripes and lights: seen from afar too
      car.userData.lo = lo; car.userData.lo2 = lo2; car.userData.shadowM = shadow; car.userData.hi = hi.filter((o) => !shadow.includes(o)); car.userData.far = false; car.userData.lv = 0;
      if (u.mid) { const mid = new THREE.Group(); mid.name = 'mid'; mid.visible = false;
        if (u.mid.paint) mid.add(new THREE.Mesh(u.mid.paint, paint));
        if (u.mid.box) mid.add(new THREE.Mesh(u.mid.box, boxM));
        if (u.mid.rest) mid.add(new THREE.Mesh(u.mid.rest, u.restM || LOD_MATS.rest));
        if (u.mid.lamps) mid.add(new THREE.Mesh(u.mid.lamps, u.head || LOD_MATS.lamps));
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
export const TRAFFIC_KINDS = ['compact', 'sedan', 'wagon', 'suv', 'van', 'city', 'hatch', 'mpv', 'crossover', 'bus', 'coupe', 'pickup', 'roadster', 'classic', 'oldie', 'offroad', 'limo', 'ev'];
// how common each everyday car is (vans and trucks are picked separately)
export const EVERYDAY = [['hatch', 4], ['sedan', 3], ['wagon', 3], ['compact', 2], ['suv', 2], ['crossover', 3], ['city', 1.5], ['mpv', 1.2], ['coupe', 0.8], ['bus', 0.5], ['pickup', 0.6], ['roadster', 0.6], ['classic', 0.35], ['oldie', 0.8], ['offroad', 0.7], ['limo', 0.6], ['ev', 1.8]];
