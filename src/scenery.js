// What lies around each circuit, modelled on the real place: the Ardennes spruce and steep valley at
// Spa, the royal park at Monza with its old banking, Silverstone's open ex-airfield farmland, Suzuka's
// wheel and the mountains and bay either side, the Eifel with Nürburg castle, Hockenheim's pine forest,
// Zandvoort's dunes and the North Sea, the Styrian mountains round Spielberg.
// Coordinates: x east, s north (the TUMFTM layouts are in a local metric frame).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { courseMats, canvasTex, clamp, lerp, rng } from './course.js';

const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash(i, j, k) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, y, k) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** fractal noise, 0..1 */
function fbm(x, y, k = 0, oct = 4) { let s = 0, a = 0.5, f = 1, t = 0; for (let o = 0; o < oct; o++) { s += a * noise(x * f, y * f, k + o * 31); t += a; a *= 0.5; f *= 2.03; } return s / t; }
const ridge = (x, y, k) => 1 - Math.abs(fbm(x, y, k, 3) * 2 - 1);
const col = (h) => new THREE.Color(h);

/* ------------------------------ per-circuit environments ------------------------------ */
// relief: metres above the circuit's mean height (on top of the tilt the circuit itself has);
// wood: 0..1 how wooded; e = relief there (for tree lines on mountains)
const ENV = {
  spa: {
    grass: '#56803b', floor: '#26391f', canopy: '#2b4a28', canopyH: 25, kinds: [[1, 0.82], [0, 0.18]], treeH: [20, 31], solo: 0.003,
    fields: { size: [260, 170], rot: 0.5, share: 0.3, cols: ['#6c8f44', '#86984f', '#5d873c'] },
    relief: (x, s, c) => 62 * (fbm(x / 820, s / 820, 3) - 0.5) * 2 + 18 * (fbm(x / 260, s / 260, 4) - 0.5) + 85 * sst(c.R + 250, c.R + 2600, c.dc(x, s)),
    wood: (x, s) => sst(0.33, 0.47, fbm(x / 480, s / 480, 5)),
    sky: { col: '#3c5640', amp: 0.8 },
    towns: [{ dir: 120, dist: 1.0, r: 260, n: 26, style: 'eifel' }],
  },
  monza: {
    grass: '#5c8a3e', floor: '#30432a', canopy: '#365a2b', canopyH: 22, kinds: [[0, 0.88], [2, 0.12]], treeH: [15, 25], solo: 0.006,
    fields: { size: [210, 140], rot: 0.25, share: 1, cols: ['#7a9a4a', '#98a65a', '#6a8c40', '#a6955d', '#88a24e'], where: (x, s, c) => c.dc(x, s) > c.R + 450 },
    relief: (x, s) => 3 * (fbm(x / 420, s / 420, 3) - 0.5),
    wood: (x, s, c) => sst(0.2, 0.34, fbm(x / 330, s / 330, 5)) * (1 - sst(c.R + 250, c.R + 600, c.dc(x, s))),
    sky: { col: '#8fa2b6', amp: 1.7, snow: true, from: 40, to: 150 },
    towns: [{ dir: 235, dist: 1.25, r: 520, n: 80, style: 'brick' }, { dir: 300, dist: 1.4, r: 320, n: 30, style: 'brick' }],
  },
  silverstone: {
    grass: '#5d8b3f', floor: '#33462a', canopy: '#3a5a30', canopyH: 17, kinds: [[0, 1]], treeH: [11, 19], solo: 0.003, hedges: true,
    fields: { size: [240, 160], rot: 0.35, share: 1, cols: ['#6c9443', '#84a24d', '#b7a75e', '#8b7a52', '#cbbb48', '#5d873b', '#9fae58'], where: (x, s, c, d, lim) => d > lim + 55 },
    relief: (x, s) => 5 * (fbm(x / 600, s / 600, 3) - 0.5),
    wood: (x, s) => 0.95 * sst(0.66, 0.73, fbm(x / 380, s / 380, 5)),
    sky: { col: '#5d7258', amp: 0.22 },
    towns: [{ dir: 20, dist: 1.5, r: 300, n: 28, style: 'brick' }],
  },
  suzuka: {
    grass: '#5a8a3c', floor: '#283c24', canopy: '#2e4f2b', canopyH: 21, kinds: [[1, 0.5], [0, 0.5]], treeH: [13, 24], solo: 0.004, sea: -9,
    fields: { size: [80, 55], rot: -0.3, share: 0.5, cols: ['#7fa449', '#6c9a3e', '#9bb35a', '#86a34b'] },
    relief: (x, s, c) => 16 * (fbm(x / 450, s / 450, 3) - 0.5) * 2 + 520 * sst(600, 3600, c.cx - x - c.R * 0.4) * (0.45 + 0.6 * fbm(x / 900, s / 900, 6)) - 30 * sst(2300, 2900, x - c.cx - c.R * 0.3),
    wood: (x, s, c, e) => Math.max(sst(0.38, 0.5, fbm(x / 420, s / 420, 5)), 0.95 * sst(30, 90, e)),
    sky: { col: '#596e86', amp: 1.1, from: 110, to: 250 },
    towns: [{ dir: 20, dist: 1.2, r: 380, n: 50, style: 'jp' }, { dir: 300, dist: 1.0, r: 250, n: 22, style: 'jp' }],
  },
  nuerburgring: {
    grass: '#58833b', floor: '#2b3d25', canopy: '#2c4b29', canopyH: 23, kinds: [[1, 0.62], [0, 0.38]], treeH: [17, 28], solo: 0.004,
    fields: { size: [230, 150], rot: 0.8, share: 0.6, cols: ['#6c9244', '#88a04f', '#a49a5b', '#5f8a3e'] },
    relief: (x, s, c) => 45 * (fbm(x / 760, s / 760, 3) - 0.5) * 2 + 14 * (fbm(x / 240, s / 240, 4) - 0.5) + 70 * sst(c.R + 200, c.R + 2400, c.dc(x, s)) + c.hill(x, s),
    wood: (x, s, c) => sst(0.4, 0.52, fbm(x / 520, s / 520, 5)) * (1 - 0.9 * c.hillCore(x, s)),
    sky: { col: '#42604a', amp: 0.9 },
    castle: true,
  },
  hockenheim: {
    grass: '#5b863d', floor: '#3e3d27', canopy: '#30502b', canopyH: 23, kinds: [[2, 0.85], [0, 0.15]], treeH: [19, 27], solo: 0.002,
    fields: { size: [220, 150], rot: 0.1, share: 0.8, cols: ['#7d9a4a', '#a5a05c', '#6c8f42'], where: (x, s, c) => c.dc(x, s) > c.R + 500 },
    relief: (x, s) => 2.5 * (fbm(x / 500, s / 500, 3) - 0.5),
    wood: (x, s, c) => 0.97 * sst(0.14, 0.24, fbm(x / 500, s / 500, 5)) * sst(300, 460, c.dStart(x, s)) * (1 - sst(c.R + 300, c.R + 700, c.dc(x, s)) * 0.7),
    sky: { col: '#7a8da0', amp: 0.55, from: -50, to: 40 },
    towns: [{ dir: 175, dist: 1.2, r: 450, n: 70, style: 'brick' }],
  },
  zandvoort: {
    grass: '#86915c', floor: '#4f5636', canopy: '#3d5733', canopyH: 10, kinds: [[2, 0.55], [3, 0.45]], treeH: [6, 11], solo: 0.01, sea: -3, dunes: true,
    relief: (x, s, c) => {
      const dune = 17 * Math.pow(ridge(x / 120, s / 85, 3), 1.6) * (0.4 + fbm(x / 500, s / 500, 4)) + 5 * (fbm(x / 200, s / 200, 5) - 0.5);
      const xb = c.x0 - 330 + 60 * (fbm(s / 700, 0, 6) - 0.5);
      return lerp(lerp(dune, -1.2, sst(xb, xb - 70, x)), -13, sst(xb - 150, xb - 240, x));
    },
    wood: (x, s, c) => 0.75 * sst(0.6, 0.7, fbm(x / 260, s / 260, 5)) * sst(c.x0 - 250, c.x0 - 120, x),
    sky: { col: '#6f7d68', amp: 0.2, from: -70, to: 70 },
    towns: [{ dir: 110, dist: 1.15, r: 360, n: 46, style: 'flats', toward: { x: -0.55, s: 1 } }, { dir: 60, dist: 1.4, r: 350, n: 40, style: 'brick' }],
  },
  spielberg: {
    grass: '#64983f', floor: '#283c23', canopy: '#2b4b29', canopyH: 25, kinds: [[1, 0.86], [0, 0.14]], treeH: [19, 31], solo: 0.004, alps: true,
    fields: { size: [190, 120], rot: 0.4, share: 0.35, cols: ['#78a94b', '#8db556', '#a6b363'] },
    relief: (x, s, c) => {
      const d = c.dc(x, s), a = Math.atan2(s - c.cs, x - c.cx), valley = 0.5 + 0.5 * Math.abs(Math.sin(a));
      return 1150 * sst(c.R + 250, c.R + 3500, d) * valley * (0.45 + 0.75 * fbm(x / 1200, s / 1200, 3)) + 280 * ridge(x / 650, s / 650, 4) ** 2 * sst(c.R, c.R + 1600, d) + 14 * (fbm(x / 300, s / 300, 5) - 0.5);
    },
    wood: (x, s, c, e) => Math.max(0.6 * sst(0.42, 0.56, fbm(x / 450, s / 450, 6)), sst(80, 200, e) * (1 - sst(640, 820, e)) * sst(0.24, 0.38, fbm(x / 600, s / 600, 7))),
    towns: [{ scatter: 34, style: 'alpine' }, { dir: 200, dist: 1.25, r: 300, n: 30, style: 'alpine' }],
  },
};

/* ------------------------------ materials ------------------------------ */
// far things fade into the haze at a gentler rate than the default, so mountains stay readable
function thinFog(m) {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth * 0.3 );
  #else
    float fogFactor = smoothstep( fogNear, fogFar * 2.0, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`); };
  m.customProgramCacheKey = () => 'thinfog'; return m;
}
let MAT = null;
function mats() {
  if (MAT) return MAT;
  const detail = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) { const v = 190 + Math.random() * 65 | 0; g.fillStyle = `rgba(${v},${v},${v},0.6)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2 + Math.random() * 3); } });
  const fence = canvasTex(32, 32, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(60,64,68,0.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); });
  const tyres = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#1c1d1f'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = r === 0 ? '#e9e9e6' : '#2a2b2e'; g.fillRect(c * 32 + 2, r * 16 + 2, 28, 12); g.fillStyle = '#121314'; g.fillRect(c * 32 + 2, r * 16 + 7, 28, 2); } });
  MAT = {
    detail,
    ground: new THREE.MeshLambertMaterial({ vertexColors: true, map: detail }),
    far: thinFog(new THREE.MeshLambertMaterial({ vertexColors: true, map: detail })),
    canopy: new THREE.MeshLambertMaterial({ vertexColors: true, map: detail }),
    tree: new THREE.MeshLambertMaterial({ vertexColors: true }),
    built: new THREE.MeshLambertMaterial({ vertexColors: true }),
    sea: thinFog(new THREE.MeshStandardMaterial({ color: 0x2f5a73, roughness: 0.3, metalness: 0.05 })),
    fence: new THREE.MeshLambertMaterial({ map: fence, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    tyres: new THREE.MeshLambertMaterial({ map: tyres }),
    rubber: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  MAT.fence.map.repeat.set(1, 1);
  return MAT;
}

/* ------------------------------ merged static geometry ------------------------------ */
const UPV = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _sc = new THREE.Vector3();
const UNIT = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10), roof: roofGeo() };
function roofGeo() {   // a gable: 1 wide (x), 1 long (z), 1 high, ridge along z
  const p = [-0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5, -0.5, 0, -0.5, 0, 1, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, 0, 1, 0.5, 0, 1, -0.5,
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, 0.5];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
class Merger {
  constructor() { this.parts = []; }
  /** add a geometry with one colour, placed by position/yaw/pitch/scale */
  add(geo, color, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0, 'YXZ')), _sc.set(sx, sy, sz)));
    const c = col(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  box(color, x, y, z, w, h, d, ry = 0, rx = 0) { return this.add(UNIT.box, color, x, y, z, ry, w, h, d, rx); }   // y is the base
  mesh(mat) { if (!this.parts.length) return null; const m = new THREE.Mesh(mergeGeometries(this.parts), mat); this.parts.forEach((p) => p.dispose()); return m; }
}
// a box standing on y, placed in the frame of a point on the path (lat to the right, up, along)
function boxAt(B, P, i, lat, along, up, w, h, d, color, ry = 0, rx = 0) {
  const x = P.X[i] + P.TS[i] * lat + P.TX[i] * along, s = P.S[i] - P.TX[i] * lat + P.TS[i] * along;
  B.add(UNIT.box, color, x, up + h / 2, -s, -P.heading(i) + ry, w, h, d, rx);
}

/* ------------------------------ trees ------------------------------ */
// unit-height trees with their own colours; kinds: 0 broadleaf, 1 spruce, 2 pine (tall bare trunk), 3 bush
function treeGeos() {
  const B = () => new Merger();
  const ico = new THREE.IcosahedronGeometry(1, 0), cone = new THREE.ConeGeometry(1, 1, 7, 1, true), trunk = new THREE.CylinderGeometry(0.5, 0.7, 1, 5, 1, true);
  const t0 = B().add(trunk, '#5b4632', 0, 0.22, 0, 0, 0.06, 0.45, 0.06).add(ico, '#3d6a2c', 0, 0.62, 0, 0, 0.3, 0.27, 0.3).add(ico, '#46732f', 0.1, 0.8, 0.05, 0, 0.2, 0.18, 0.2).add(ico, '#37632a', -0.12, 0.72, -0.08, 0, 0.19, 0.17, 0.19);
  const t1 = B().add(trunk, '#4a3a2c', 0, 0.1, 0, 0, 0.05, 0.2, 0.05).add(cone, '#1f3b22', 0, 0.36, 0, 0, 0.21, 0.5, 0.21).add(cone, '#224125', 0, 0.6, 0, 0, 0.16, 0.42, 0.16).add(cone, '#264628', 0, 0.82, 0, 0, 0.1, 0.36, 0.1);
  const t2 = B().add(trunk, '#8a5a3c', 0, 0.38, 0, 0, 0.05, 0.76, 0.05).add(ico, '#2d4a29', 0, 0.82, 0, 0, 0.22, 0.12, 0.22).add(ico, '#335230', 0.09, 0.9, 0.04, 0, 0.13, 0.08, 0.13);
  const t3 = B().add(ico, '#41662f', 0, 0.42, 0, 0, 0.6, 0.45, 0.6).add(ico, '#4a7034', 0.3, 0.35, 0.2, 0, 0.4, 0.33, 0.4);

  return [t0, t1, t2, t3].map((b) => mergeGeometries(b.parts));
}
let TREEG = null;
function treesMesh(list) {
  TREEG = TREEG || treeGeos();
  const out = new THREE.Group(), m = mats(), c = new THREE.Color();
  for (let k = 0; k < 4; k++) {
    const l = list.filter((t) => t.kind === k); if (!l.length) continue;
    const im = new THREE.InstancedMesh(TREEG[k], m.tree, l.length);
    l.forEach((t, i) => { const w = t.h * t.w; im.setMatrixAt(i, _m.compose(_v.set(t.x, t.y - 0.4, -t.s), _q.setFromAxisAngle(UPV, t.r), _sc.set(w, t.h, w)));
      im.setColorAt(i, c.setRGB(t.b, t.b * (1.02 - t.t * 0.06), t.b * (0.95 + t.t * 0.1))); });
    im.frustumCulled = false; out.add(im);
  }
  return out;
}

/* ------------------------------ the build ------------------------------ */
export function surroundings(T) {
  const P = T.path, n = P.n, def = T.def, env = ENV[def.id] || ENV.spa, g = T.group, M = mats(), R = rng(n * 131 + 7);
  const add = (o) => { if (o) g.add(o); return o; };
  // extents of the circuit
  let x0 = Infinity, x1 = -Infinity, s0 = Infinity, s1 = -Infinity, hs = 0, hMin = Infinity, hMax = -Infinity;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, P.X[i]); x1 = Math.max(x1, P.X[i]); s0 = Math.min(s0, P.S[i]); s1 = Math.max(s1, P.S[i]); hs += P.H[i]; hMin = Math.min(hMin, P.H[i]); hMax = Math.max(hMax, P.H[i]); }
  const cx = (x0 + x1) / 2, cs = (s0 + s1) / 2, Rt = Math.hypot(x1 - x0, s1 - s0) / 2, hRef = hs / n;
  // the circuit's overall tilt, continued outwards a little way (valley sides)
  let sxx = 0, sss = 0, sxs = 0, sxh = 0, ssh = 0;
  for (let i = 0; i < n; i++) { const dx = P.X[i] - cx, ds = P.S[i] - cs, dh = P.H[i] - hRef; sxx += dx * dx; sss += ds * ds; sxs += dx * ds; sxh += dx * dh; ssh += ds * dh; }
  const det = sxx * sss - sxs * sxs || 1, gx = (sxh * sss - ssh * sxs) / det, gs = (ssh * sxx - sxh * sxs) / det;
  const tilt = (x, s) => clamp(gx * (x - cx) + gs * (s - cs), hMin - hRef - 25, hMax - hRef + 25);
  const C = { cx, cs, R: Rt, x0, x1, s0, s1, dc: (x, s) => Math.hypot(x - cx, s - cs), dStart: (x, s) => Math.hypot(x - P.X[0], s - P.S[0]), hill: () => 0, hillCore: () => 0 };
  // Nürburg: the castle sits on a hill of its own above the circuit
  if (env.castle) {
    const i = P.idx(Math.round(n * 0.3)); let hx = P.X[i] + P.TS[i] * 520, hz = P.S[i] - P.TX[i] * 520;
    C.castleAt = { x: hx, s: hz }; C.hill = (x, s) => 75 * Math.exp(-((x - hx) ** 2 + (s - hz) ** 2) / (230 * 230)); C.hillCore = (x, s) => Math.exp(-((x - hx) ** 2 + (s - hz) ** 2) / (120 * 120));
  }
  const relief = (x, s) => env.relief(x, s, C);
  const farH = (x, s) => hRef + tilt(x, s) + relief(x, s);

  // nearest-points lookup
  const CELL = 50, bucket = new Map();
  for (let i = 0; i < n; i++) { const k = Math.floor(P.X[i] / CELL) + ',' + Math.floor(P.S[i] / CELL); let l = bucket.get(k); if (!l) bucket.set(k, (l = [])); l.push(i); }
  const near = (x, s, r) => { const out = [], m = Math.ceil(r / CELL), bx = Math.floor(x / CELL), bs = Math.floor(s / CELL); for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) { const l = bucket.get((bx + a) + ',' + (bs + b)); if (l) for (const i of l) out.push(i); } return out; };
  T.nearIdx = near;
  const ps = T.pitSide, inPit = (i) => { const d = P.D[i] > P.length / 2 ? P.D[i] - P.length : P.D[i]; return d > -200 && d < 120; };

  // ground: follows the circuit close in (never above the run-off, never far below it), then the land
  const RR = 300, w0 = 0.15 / (RR * RR);
  const probe = (x, s, o) => {
    let ws = 0, hsum = 0, dmin = 1e9, hn = hRef, bi = -1, dlo = 1e9, hlo = 0;
    for (const i of near(x, s, RR)) { const d = Math.hypot(P.X[i] - x, P.S[i] - s); if (d > RR) continue;
      const w = clamp((RR - d) / 110, 0, 1) / (d * d + 300); ws += w; hsum += w * P.H[i];
      if (d < dmin) { dmin = d; hn = P.H[i]; bi = i; }
      if (!T.bridge[i] && d < dlo) { dlo = d; hlo = P.H[i]; } }
    const E = farH(x, s), far = sst(30, 360, dmin);
    let h = lerp((hsum + w0 * E) / (ws + w0), E, far), lim = 0, side = 0, pad = false;
    if (bi >= 0) {
      side = (x - P.X[bi]) * P.TS[bi] - (s - P.S[bi]) * P.TX[bi] > 0 ? 1 : -1; lim = side > 0 ? T.barR[bi] : T.barL[bi];
      if (dmin < lim + 30) {
        h = Math.min(h, hn - 0.4 + Math.max(0, dmin - lim - 4) * 0.3);
        if (dlo < 1e8) h = Math.max(h, hlo - 2.6 - Math.max(0, dlo - lim - 2) * 0.7);
      }
      // the paddock behind the pit garages: flat and paved
      if (side === ps && inPit(bi) && dmin > lim + 26 && dmin < lim + 105) { pad = true; h = lerp(h, hn - 0.35, 1 - sst(lim + 95, lim + 120, dmin)); }
    }
    o.h = h; o.d = dmin; o.lim = lim; o.i = bi; o.pad = pad; o.e = E - hRef - tilt(x, s); return h;
  };
  const tmp = {}; T.groundAt = (x, s) => probe(x, s, tmp);

  // keep-outs: buildings, stands, the start area
  T.keep = T.keep || [];
  const kept = (x, s, pad = 0) => { for (const k of T.keep) if ((x - k.x) ** 2 + (s - k.s) ** 2 < (k.r + pad) ** 2) return true; return false; };

  // the near grid
  const pad = 760; const gx0 = x0 - pad, gx1 = x1 + pad, gs0 = s0 - pad, gs1 = s1 + pad, cell = 18;
  const nx = Math.ceil((gx1 - gx0) / cell), ns = Math.ceil((gs1 - gs0) / cell), NV = (nx + 1) * (ns + 1);
  const GH = new Float32Array(NV), GD = new Float32Array(NV), GL = new Float32Array(NV), GE = new Float32Array(NV), GP = new Uint8Array(NV);
  for (let a = 0; a <= ns; a++) for (let b = 0; b <= nx; b++) { const k = a * (nx + 1) + b; probe(gx0 + b * cell, gs0 + a * cell, tmp); GH[k] = tmp.h; GD[k] = tmp.d; GL[k] = tmp.lim; GE[k] = tmp.e; GP[k] = tmp.pad ? 1 : 0; }
  const sample = (A, x, s) => { const fx = clamp((x - gx0) / cell, 0, nx - 1e-6), fs = clamp((s - gs0) / cell, 0, ns - 1e-6), b = fx | 0, a = fs | 0, u = fx - b, v = fs - a, k = a * (nx + 1) + b;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + nx + 1] * (1 - u) + A[k + nx + 2] * u) * v; };
  C.dist = (x, s) => sample(GD, x, s); C.ground = (x, s) => sample(GH, x, s);

  // landmarks first: they claim their ground
  const B = new Merger();
  T.keep.push({ x: P.X[0], s: P.S[0], r: 0 });
  pitBuildings(T, B, def.id);
  landmarks(T, B, C, def.id, env, R);
  towns(T, B, C, env, R, probe);
  trackside(T, B, R);

  // how wooded each place is, with the circuit cleared (a margin past the barriers, the start area)
  const startR = def.id === 'hockenheim' ? 0 : 260;
  const woodAt = (x, s, d, lim, e, padk) => {
    if (padk) return 0;
    let w = env.wood(x, s, C, e) * sst(lim + 20, lim + 46, d) * sst(startR, startR + 120, C.dStart(x, s));
    if (w > 0.01 && kept(x, s, 25)) w = 0;
    return w;
  };
  // ground colour
  const cGrass = col(env.grass), cFloor = col(env.floor), cRun = col('#5b8a41'), cPad = col('#77787a'), cSand = col('#d2c194'), cBeach = col('#ddcb9e'), cMarram = col('#8f9a63');
  const cRock = col('#827b70'), cSnow = col('#eef1f4'), cRunway = col('#8f8c84'), fieldCols = env.fields ? env.fields.cols.map(col) : [];
  const fieldAt = (x, s, d, lim, out) => {
    const F = env.fields; if (!F) return false; if (F.where && !F.where(x, s, C, d, lim)) return false; if (!F.where && d < lim + 70) return false;
    const cr = Math.cos(F.rot), sr = Math.sin(F.rot), u = (x * cr - s * sr) / F.size[0], v = (x * sr + s * cr) / F.size[1];
    const iu = Math.floor(u), iv = Math.floor(v), hsh = hash(iu, iv, 77); if (hsh > F.share) return false;
    out.lerp(fieldCols[(hash(iu, iv, 78) * fieldCols.length) | 0], 0.85);
    const fu = u - iu, fv = v - iv; if (fu < 0.02 || fu > 0.98 || fv < 0.03 || fv > 0.97) out.lerp(cGrass, 0.6);   // field margins
    return true;
  };
  const runways = def.id === 'silverstone' ? [0.18, 1.2, 2.25].map((a) => ({ a, cx: cx + Math.cos(a + 1.6) * 120, cs: cs + Math.sin(a + 1.6) * 120 })) : [];
  const paint = (x, s, e, d, lim, w, padk, out) => {
    const v = fbm(x / 140, s / 140, 91, 3) - 0.5;
    out.copy(cGrass).multiplyScalar(1 + v * 0.32);
    fieldAt(x, s, d, lim, out);
    if (env.dunes) { const sm = fbm(x / 70, s / 70, 92, 3); out.copy(cSand).lerp(cMarram, sst(0.35, 0.65, sm)).multiplyScalar(0.95 + v * 0.2); if (e < 1.5 && x < C.x0 - 250) out.copy(cBeach).multiplyScalar(e < -1 ? 0.82 : 1); }
    if (env.alps) { const rl = 650 + 160 * (fbm(x / 300, s / 300, 93) - 0.5); out.lerp(cRock, sst(rl, rl + 80, e)); out.lerp(cSnow, sst(rl + 260, rl + 330, e)); }
    if (def.id === 'suzuka' && e < -1) out.copy(cBeach);
    for (const r of runways) { const dl = Math.abs((x - r.cx) * Math.sin(r.a) - (s - r.cs) * Math.cos(r.a)), al = Math.abs((x - r.cx) * Math.cos(r.a) + (s - r.cs) * Math.sin(r.a));
      if (dl < 23 && al < 900 && d > lim + 30) out.lerp(cRunway, 0.85 * (0.7 + 0.6 * fbm(x / 40, s / 40, 94, 2)) * sst(lim + 30, lim + 40, d)); }
    if (d < lim + 34) out.lerp(cRun, 1 - sst(lim + 6, lim + 34, d));
    if (padk) out.copy(cPad).multiplyScalar(0.95 + v * 0.1);
    out.lerp(cFloor, clamp(w * 1.4, 0, 1) * 0.85);
  };

  // near ground mesh + the canopy over the woods
  {
    const pos = new Float32Array(NV * 3), cl = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), W = new Float32Array(NV), c = new THREE.Color();
    for (let a = 0; a <= ns; a++) for (let b = 0; b <= nx; b++) {
      const k = a * (nx + 1) + b, x = gx0 + b * cell, s = gs0 + a * cell;
      pos[k * 3] = x; pos[k * 3 + 1] = GH[k]; pos[k * 3 + 2] = -s; uv[k * 2] = x / 9; uv[k * 2 + 1] = s / 9;
      W[k] = woodAt(x, s, GD[k], GL[k], GE[k], GP[k]);
      paint(x, s, GE[k], GD[k], GL[k], W[k], GP[k], c); cl[k * 3] = c.r; cl[k * 3 + 1] = c.g; cl[k * 3 + 2] = c.b;
    }
    const idx = []; for (let a = 0; a < ns; a++) for (let b = 0; b < nx; b++) { const k = a * (nx + 1) + b; idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cl, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const gm = add(new THREE.Mesh(geo, M.ground)); gm.receiveShadow = true;
    // canopy: a rolling roof of treetops over the woods, its edges hidden behind a line of whole trees
    const cp = new Float32Array(NV * 3), cc = new Float32Array(NV * 3), cg = col(env.canopy), cidx = [];
    for (let k = 0; k < NV; k++) {
      const x = pos[k * 3], s = -pos[k * 3 + 2], nv = fbm(x / 60, s / 60, 95, 3);
      cp[k * 3] = x; cp[k * 3 + 2] = pos[k * 3 + 2]; cp[k * 3 + 1] = GH[k] - 1 + env.canopyH * sst(0.05, 0.75, W[k]) * (0.78 + 0.4 * nv);
      c.copy(cg).multiplyScalar(0.78 + 0.5 * nv); c.offsetHSL((fbm(x / 200, s / 200, 96, 2) - 0.5) * 0.05, 0, 0); cc[k * 3] = c.r; cc[k * 3 + 1] = c.g; cc[k * 3 + 2] = c.b;
    }
    for (let a = 0; a < ns; a++) for (let b = 0; b < nx; b++) { const k = a * (nx + 1) + b; if (Math.max(W[k], W[k + 1], W[k + nx + 1], W[k + nx + 2]) > 0.06) cidx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
    if (cidx.length) { const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cgeo.setAttribute('color', new THREE.BufferAttribute(cc, 3)); cgeo.setAttribute('uv', new THREE.BufferAttribute(uv.slice(), 2)); cgeo.setIndex(cidx); cgeo.computeVertexNormals(); add(new THREE.Mesh(cgeo, M.canopy)); }

    // whole trees: along the edges of the woods, and single trees and hedgerows out in the fields
    const trees = [], sp = 7.5, kinds = env.kinds, kw = kinds.reduce((a, k) => a + k[1], 0);
    const pick = () => { let r = R() * kw; for (const k of kinds) { r -= k[1]; if (r <= 0) return k[0]; } return kinds[0][0]; };
    const F = env.fields, hedge = (x, s) => { if (!env.hedges || !F) return 0; const cr = Math.cos(F.rot), sr = Math.sin(F.rot), u = (x * cr - s * sr) / F.size[0], v = (x * sr + s * cr) / F.size[1];
      const fu = u - Math.floor(u), fv = v - Math.floor(v); return (fu < 0.03 || fu > 0.97 || fv < 0.045 || fv > 0.955) ? 1 : 0; };
    for (let s = gs0 + sp; s < gs1 - sp; s += sp) for (let x = gx0 + sp; x < gx1 - sp; x += sp) {
      const tx = x + (R() - 0.5) * sp * 0.9, ts = s + (R() - 0.5) * sp * 0.9, d = sample(GD, tx, ts), lim = sample(GL, tx, ts);
      if (d < lim + 10) continue;
      const pd = sample(GP, tx, ts) > 0.1, e = sample(GE, tx, ts), w = woodAt(tx, ts, d, lim, e, pd);
      let p, kind = -1, hh = 1;
      if (w > 0.8) p = 0.012; else if (w > 0.05) p = 0.85;
      else { if (pd || d > 1400) continue; const hg = hedge(tx, ts) && d > lim + 40; p = hg ? 0.55 : env.solo * (d < 500 ? 1 : 0.5); if (hg) { kind = R() < 0.6 ? 3 : 0; hh = 0.45; } }
      if (R() > p) continue;
      if (kept(tx, ts, 4)) continue;
      if (kind < 0) kind = pick();
      const [h0, h1] = env.treeH, th = (h0 + (h1 - h0) * R()) * hh * (kind === 3 ? 0.35 : 1);
      trees.push({ x: tx, s: ts, y: sample(GH, tx, ts), h: th, w: 0.85 + R() * 0.35, r: R() * 6.28, b: 0.8 + R() * 0.35, t: R(), kind });
    }
    const CAP = 9000; let list = trees; if (list.length > CAP) { const f = CAP / list.length; list = list.filter(() => R() < f); }
    T.treeCount = list.length;
    add(treesMesh(list));
  }

  // the land beyond: a ring out to the haze, with the same relief, woods, fields and mountains
  {
    const hx = (gx1 - gx0) / 2, hz = (gs1 - gs0) / 2, mx = (gx0 + gx1) / 2, mz = (gs0 + gs1) / 2;
    const rin = Math.min(hx, hz) * 0.9, rout = rin + 5600, A = 200, K = 56, c = new THREE.Color();
    const pos = [], cl = [], uv = [], idx = [];
    for (let k = 0; k <= K; k++) {
      const r = rin + (rout - rin) * Math.pow(k / K, 1.7);
      for (let a = 0; a < A; a++) {
        const t = a / A * Math.PI * 2, x = mx + Math.cos(t) * r, s = mz + Math.sin(t) * r;
        const depth = Math.min(hx - Math.abs(x - mx), hz - Math.abs(s - mz)), inside = sst(0, 30, depth);
        const E = farH(x, s), e = E - hRef - tilt(x, s), w = env.wood(x, s, C, e) * (1 - inside);
        const y = E - inside * 1.2 + env.canopyH * 0.85 * sst(0.1, 0.7, w);
        pos.push(x, y, -s); uv.push(x / 9, s / 9);
        paint(x, s, e, 1e9, 0, 0, false, c); c.lerp(col(env.canopy).multiplyScalar(0.85 + 0.3 * fbm(x / 300, s / 300, 97, 2)), sst(0.1, 0.6, w));
        cl.push(c.r, c.g, c.b);
        if (k < K) { const p = k * A + a, q = k * A + (a + 1) % A; idx.push(p, q, p + A, q, q + A, p + A); }
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const ring = add(new THREE.Mesh(geo, M.far)); ring.frustumCulled = false;
    if (env.sea !== undefined) { const sea = add(new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), M.sea)); sea.rotation.x = -Math.PI / 2; sea.position.set(cx, hRef + env.sea, -cs); }
    if (env.sky) skyline(T, env.sky, cx, cs, Rt, hRef);
  }
  add(B.mesh(M.built));
  T.center = { x: cx, s: cs, r: Rt };
}

/* far silhouette on the horizon (the Alps from Monza, the Odenwald from Hockenheim...) */
function skyline(T, sky, cx, cs, Rt, hRef) {
  const tex = canvasTex(2048, 256, (q, w, h) => {
    q.clearRect(0, 0, w, h);
    const amp = sky.amp, top = (x) => { const a = x / w * Math.PI * 2; return h - 30 - amp * (34 + 30 * Math.sin(a * 3 + 1) + 20 * Math.sin(a * 7 + 2) + 11 * Math.sin(a * 17) + 6 * Math.sin(a * 41 + 0.5) + (sky.snow ? 14 * Math.abs(Math.sin(a * 23)) : 0)); };
    const shape = (dy) => { q.beginPath(); q.moveTo(0, h); for (let x = 0; x <= w; x += 4) q.lineTo(x, top(x) + dy); q.lineTo(w, h); q.closePath(); q.fill(); };
    q.fillStyle = sky.col; shape(0);
    if (sky.snow) { q.save(); q.beginPath(); q.moveTo(0, h); for (let x = 0; x <= w; x += 4) q.lineTo(x, top(x)); q.lineTo(w, h); q.closePath(); q.clip();
      q.fillStyle = '#eef2f6'; q.fillRect(0, 0, w, h); q.fillStyle = sky.col; q.beginPath(); q.moveTo(0, h); for (let x = 0; x <= w; x += 4) { const t = top(x); q.lineTo(x, t + 10 + 26 * Math.max(0, (h - 30 - t) / (amp * 100) - 0.35) * 2 + 8 * Math.sin(x * 0.11)); } q.lineTo(w, h); q.closePath(); q.fill(); q.restore(); }
  }, false);
  const from = sky.from ?? 0, to = sky.to ?? 360, rad = clamp(5650 - Rt, 3600, 5200);
  const m = thinFog(new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.BackSide, depthWrite: false }));
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 900, 64, 1, true, (from + 90) * Math.PI / 180, (to - from) * Math.PI / 180), m);
  cyl.position.set(cx, hRef + 380, -cs); cyl.renderOrder = -5; cyl.frustumCulled = false; T.group.add(cyl);
}

/* ------------------------------ pit buildings ------------------------------ */
function pitBuildings(T, B, id) {
  const P = T.path, ps = T.pitSide, glass = '#3b5064', white = '#e9e9e5', W = (i) => (ps > 0 ? P.WR[i] : P.WL[i]);
  for (let k = -28; k < 16; k += 4) {
    const i = P.idx(k), y = P.H[i], lat = ps * (W(i) + 22);
    if (id === 'silverstone') {   // the Wing: three glazed floors under a long swept roof
      boxAt(B, P, i, lat + ps * 2, 0, y + 7, 14, 10, 24.6, glass, Math.PI / 2);
      boxAt(B, P, i, lat - ps * 1, 0, y + 17.2, 24, 0.7, 25, white, -ps * Math.PI / 2, -0.2);
    } else {
      boxAt(B, P, i, lat + ps * 1, 0, y + 7, 12, 4.2, 24.6, glass, Math.PI / 2);
      boxAt(B, P, i, lat, 0, y + 11.2, 15, 0.6, 25, white, Math.PI / 2);
      if (id === 'spa' || id === 'nuerburgring') boxAt(B, P, i, lat + ps * 2, 0, y + 11.8, 10, 3.6, 24.6, glass, Math.PI / 2);
    }
    // paddock: team trucks and hospitality in rows behind
    for (const r of [0, 1]) if ((k / 4 + r) % 2 === 0) boxAt(B, P, i, ps * (W(i) + 46 + r * 22), 0, y - 0.3, 16.5, 4, 2.6, r ? '#dfe3e8' : ['#20262e', '#c9ccd0', '#8a1c1c', '#1d3c78'][((k + 40) / 4) % 4], Math.PI / 2);
    T.keep.push({ x: P.X[i] + P.TS[i] * lat, s: P.S[i] - P.TX[i] * lat, r: 30 });
  }
  if (id === 'monza') {   // the podium hangs out over the start straight
    const i = P.idx(-8), y = P.H[i], wa = W(i), wb = ps > 0 ? P.WL[i] : P.WR[i];
    const a = ps * (wa + 16), b = -ps * (wb * 0.6), mid = (a + b) / 2, len = Math.abs(a - b);
    boxAt(B, P, i, mid, 0, y + 10.5, len, 1.3, 14, white);
    boxAt(B, P, i, mid, 6.6, y + 11.8, len, 1.1, 0.15, '#b9c4cc');
    boxAt(B, P, i, mid, -6.6, y + 11.8, len, 1.1, 0.15, '#b9c4cc');
    boxAt(B, P, i, b, 0, y + 9.6, len * 0.15, 0.9, 13, '#c8102e');
  }
}

/* ------------------------------ the landmarks ------------------------------ */
function landmarks(T, B, C, id, env, R) {
  const P = T.path, n = P.n, ks = T.ks;
  const farFrom = (k, d) => { const i = P.idx(k); return { i, x: P.X[i] + P.TS[i] * d, s: P.S[i] - P.TX[i] * d }; };
  // a quiet spot `d` metres from the circuit: search outwards from point k on side sd
  const spot = (k, sd, d) => { for (let e = d; e < d + 600; e += 40) { const p = farFrom(k, sd * e); if (C.dist(p.x, p.s) > d * 0.9) return p; } return farFrom(k, sd * d); };
  if (id === 'spa') {   // grandstands at La Source and down at Eau Rouge
    let ie = 0, hm = Infinity; for (let i = 0; i < n * 0.2; i++) if (P.H[i] < hm) { hm = P.H[i]; ie = i; }
    T._stand(P.idx(ie - 6), ks[ie] > 0 ? 1 : -1, 46, 1.2); T._stand(P.idx(ie + 14), ks[ie] > 0 ? 1 : -1, 30, 1);
  }
  if (id === 'suzuka') {
    const p = spot(-60, -T.pitSide, 160); T._ferris(p); T.keep.push({ x: p.x, s: p.s, r: 45 });
    coaster(T, B, C, spot(-90, -T.pitSide, 200), R);
  }
  if (id === 'nuerburgring' && C.castleAt) { const p = C.castleAt; T._castle({ x: p.x, s: p.s }, C.ground(p.x, p.s)); T.keep.push({ x: p.x, s: p.s, r: 40 });
    env.towns = [{ at: { x: p.x, s: p.s }, r: 330, rin: 80, n: 46, style: 'eifel' }]; }
  if (id === 'nuerburgring' || id === 'spielberg') {   // the big stands opposite the pits
    for (const k of [-24, -10, 4]) T._stand(P.idx(k), -T.pitSide, 30, 1.25);
  }
  if (id === 'hockenheim') { for (let k = Math.round(n * 0.84); k < n - 4; k += 22) { const sd = ks[k] > 0 ? -1 : 1; T._stand(k, sd, 40, 1.25); T._stand(k, -sd, 32, 1.1); } }
  if (id === 'zandvoort') { for (const k of [6, 12]) T._stand(P.idx(k), ks[P.idx(k + 4)] > 0 ? -1 : 1, 34, 1.3); }
  if (id === 'monza') { banking(T, B, C); T._stand(P.idx(-20), -T.pitSide, 40, 1.3); T._stand(P.idx(-6), -T.pitSide, 40, 1.3); }
  // grandstands at the big corners
  const corners = []; for (let i = 0; i < n; i++) if (Math.abs(ks[i]) > 1 / 60 && Math.abs(ks[i]) >= Math.abs(ks[P.idx(i - 1)]) && Math.abs(ks[i]) >= Math.abs(ks[P.idx(i + 1)])) corners.push(i);
  for (const i of corners.slice(0, 6)) { const sd = ks[i] > 0 ? -1 : 1; if ((sd < 0 ? T.barL[i] : T.barR[i]) > 14 && !T.bridge[i]) T._stand(i, sd, 26, 1); }
}

// Monza's old high-speed banking, left standing in the park: a steep concrete curve on a wall
function banking(T, B, C) {
  const Rb = 290, span = 1.7, N = 48, rows = 7, wid = 24;
  let best = null;
  for (let a = 0; a < 16; a++) for (let r = 0; r < 12; r++) {
    const ang = a / 16 * Math.PI * 2, dd = C.R * 0.4 + r * 120, ox = C.cx + Math.cos(ang) * dd, os = C.cs + Math.sin(ang) * dd;
    for (let rot = 0; rot < 8; rot++) {
      const a0 = rot / 8 * Math.PI * 2; let m = Infinity;
      for (let j = 0; j <= 12; j++) { const t = a0 + span * j / 12; m = Math.min(m, C.dist(ox + Math.cos(t) * Rb, os + Math.sin(t) * Rb), C.dist(ox + Math.cos(t) * (Rb + wid), os + Math.sin(t) * (Rb + wid))); }
      if (m > 45 && (!best || m < best.m)) best = { m, ox, os, a0 };
    }
  }
  if (!best) return;
  const pos = [], { ox, os, a0 } = best, pt = (j, k) => { const t = a0 + span * j / N, u = k / rows, r = Rb + wid * u; const x = ox + Math.cos(t) * r, s = os + Math.sin(t) * r; return [x, C.ground(x, s) + 0.4 + 15 * u ** 1.9, -s]; };
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let j = 0; j < N; j++) {
    for (let k = 0; k < rows; k++) { quad(pt(j, k), pt(j + 1, k), pt(j + 1, k + 1), pt(j, k + 1)); quad(pt(j, k), pt(j, k + 1), pt(j + 1, k + 1), pt(j + 1, k)); }
    const a = pt(j, rows), b = pt(j + 1, rows); const a2 = [a[0], a[1] - 16, a[2]], b2 = [b[0], b[1] - 16, b[2]]; quad(a, b, b2, a2); quad(a, a2, b2, b);
    const a3 = [a[0], a[1] + 1.1, a[2]], b3 = [b[0], b[1] + 1.1, b[2]]; quad(a, b, b3, a3); quad(a, a3, b3, b);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  B.add(geo, '#aaa69b', 0, 0, 0);
  for (let j = 0; j <= 8; j++) { const t = a0 + span * j / 8; T.keep.push({ x: ox + Math.cos(t) * (Rb + wid / 2), s: os + Math.sin(t) * (Rb + wid / 2), r: 22 }); }
}

// a roller coaster beside Suzuka's wheel
function coaster(T, B, C, p, R) {
  const pts = []; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, r = 55 + 18 * Math.sin(a * 3); pts.push(new THREE.Vector3(p.x + Math.cos(a) * r, C.ground(p.x, p.s) + 8 + 14 * (0.5 + 0.5 * Math.sin(a * 2 + 1)) + (k === 4 ? 18 : 0), -(p.s + Math.sin(a) * r * 0.6))); }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  B.add(new THREE.TubeGeometry(curve, 160, 0.7, 5, true), '#d6332f', 0, 0, 0);
  for (let k = 0; k < 48; k++) { const q = curve.getPointAt(k / 48), gy = C.ground(q.x, -q.z); B.box('#e6e6e2', q.x, gy, q.z, 0.5, q.y - gy, 0.5); }
  T.keep.push({ x: p.x, s: p.s, r: 85 });
}

/* ------------------------------ houses and towns ------------------------------ */
const STYLE = {
  eifel: { wall: ['#ece7dc', '#e3ddd0', '#f1eee6'], roof: ['#3a3f47', '#2f343b'], w: [8, 12], d: [8, 11], h: [5, 7], rh: 0.55 },
  alpine: { wall: ['#f0ebe1', '#ebe4d6'], upper: '#7a5233', roof: ['#4a3a30', '#5a4636'], w: [11, 16], d: [10, 14], h: [6, 7.5], rh: 0.32, eave: 1.25 },
  brick: { wall: ['#9b5a43', '#a8664b', '#8e5240', '#d8cbb4'], roof: ['#7b3b2a', '#8a4430', '#5d5a58'], w: [8, 12], d: [8, 10], h: [5, 8], rh: 0.5 },
  jp: { wall: ['#e8e6e0', '#d9d6cf', '#c9c3b8'], roof: ['#4b5563', '#3f4a59', '#5b5148'], w: [8, 11], d: [7, 10], h: [5, 6.5], rh: 0.35 },
  flats: { wall: ['#e4e1da', '#d5d2cb', '#ebe7de'], w: [26, 44], d: [12, 16], h: [14, 34], flat: true },
};
function house(B, x, y, s, ry, st, R) {
  const pk = (a) => a[(R() * a.length) | 0], rr = (a) => a[0] + (a[1] - a[0]) * R();
  const w = rr(st.w), d = rr(st.d), h = rr(st.h), wall = pk(st.wall);
  if (st.flat) {
    B.add(UNIT.box, wall, x, y - 1 + (h + 1) / 2, -s, ry, w, h + 1, d);
    for (let f = 3; f < h - 1; f += 3) B.add(UNIT.box, '#5c6670', x, y + f, -s, ry, w + 0.1, 1.1, d + 0.1);
    return Math.max(w, d) / 2 + 4;
  }
  if (st.upper) { B.add(UNIT.box, wall, x, y - 1 + (h * 0.55 + 1) / 2, -s, ry, w, h * 0.55 + 1, d); B.add(UNIT.box, st.upper, x, y + h * 0.55 + h * 0.225, -s, ry, w, h * 0.45, d); }
  else B.add(UNIT.box, wall, x, y - 1 + (h + 1) / 2, -s, ry, w, h + 1, d);
  const e = st.eave || 1.08; B.add(UNIT.roof, pk(st.roof), x, y + h, -s, ry, d * e + 0.6, w * st.rh * (st.eave ? 0.9 : 1), w * e + 0.4);
  return Math.max(w, d) / 2 + 3;
}
function towns(T, B, C, env, R, probe) {
  const o = {};
  for (const t of env.towns || []) {
    const st = STYLE[t.style]; let cx, cs;
    if (t.at) { cx = t.at.x; cs = t.at.s; }
    else if (t.dir !== undefined) { const a = t.dir * Math.PI / 180; cx = C.cx + Math.cos(a) * C.R * t.dist; cs = C.cs + Math.sin(a) * C.R * t.dist; }
    const grid = R() * Math.PI;
    for (let k = 0, placed = 0; k < (t.n || t.scatter) * 6 && placed < (t.n || t.scatter); k++) {
      let x, s;
      if (t.scatter) { const a = R() * Math.PI * 2, r = C.R * (0.8 + R() * 1.1); x = C.cx + Math.cos(a) * r; s = C.cs + Math.sin(a) * r; }
      else { const a = R() * Math.PI * 2, r = (t.rin || 0) + Math.sqrt(R()) * (t.r - (t.rin || 0)); x = cx + Math.cos(a) * r; s = cs + Math.sin(a) * r; }
      const h = probe(x, s, o); if (o.d < o.lim + 55 || o.pad) continue;
      if (env.wood(x, s, C, o.e) > 0.5 && !t.scatter) continue;
      if (env.sea !== undefined && o.e < 0.5 + (env.dunes ? 1 : 0)) continue;
      if (t.scatter && (o.e > 500 || env.wood(x, s, C, o.e) > 0.3)) continue;
      // keep clear of other houses
      let clash = false; for (const kp of T.keep) if ((kp.x - x) ** 2 + (kp.s - s) ** 2 < (kp.r + 8) ** 2) { clash = true; break; } if (clash) continue;
      const ry = grid + (R() < 0.5 ? 0 : Math.PI / 2) + (R() - 0.5) * 0.25;
      const r = house(B, x, h, s, ry, st, R); T.keep.push({ x, s, r }); placed++;
      if (t.scatter && t.style === 'alpine' && R() < 0.7) { const bx = x + Math.cos(ry) * 20, bs = s - Math.sin(ry) * 20; house(B, bx, probe(bx, bs, o), bs, ry, { ...st, wall: ['#7a5233', '#6b4a2f'], upper: null, w: [12, 16], d: [9, 12], h: [5, 6] }, R); T.keep.push({ x: bx, s: bs, r: 10 }); }
    }
  }
}

/* ------------------------------ trackside ------------------------------ */
// debris fences, tyre walls, rubber on the racing line, braking boards, marshal posts
function trackside(T, B, R) {
  const P = T.path, n = P.n, M = mats(), g = T.group, ps = T.pitSide;
  const inPit = (i) => { const d = P.D[i] > P.length / 2 ? P.D[i] - P.length : P.D[i]; return d > -180 && d < 108; };
  const off = (sd) => (i) => sd * ((sd < 0 ? T.barL[i] : T.barR[i]) + 0.7);
  const yb = (top) => (i, lat) => P.yAt(i, lat) + top;
  // fence
  for (const sd of [-1, 1]) {
    const geo = P.strip(0, n, off(sd), off(sd), { yA: yb(0.9), yB: yb(4.2), vScale: 0.3, skip: (i) => T.bridge[i] || (sd === ps && inPit(i)) });
    const uv = geo.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setX(q, (q % 2) * 11);
    const m = new THREE.Mesh(geo, M.fence); g.add(m);
    for (let i = 0; i < n; i += 3) { if (T.bridge[i] || (sd === ps && inPit(i))) continue; const lat = off(sd)(i), v = P.at(i, lat, _v); B.box('#6b7076', v.x, v.y, v.z, 0.12, 4.3, 0.12); }
  }
  // tyre walls in front of the rail where there's a gravel trap
  for (const sd of [-1, 1]) {
    const grav = sd < 0 ? T.gravL : T.gravR, o = (i) => sd * ((sd < 0 ? T.barL[i] : T.barR[i]) - 0.08);
    const skip = (i) => !grav[i] || T.bridge[i] || (sd < 0 ? T.barL[i] - P.WL[i] : T.barR[i] - P.WR[i]) < 5;
    g.add(new THREE.Mesh(P.strip(0, n, o, o, { yA: yb(0), yB: yb(1.05), vScale: 2.4, skip }), M.tyres));
    const o2 = (i) => o(i) + sd * 1.1;
    g.add(new THREE.Mesh(P.strip(0, n, o, o2, { yA: yb(1.05), yB: yb(1.05), vScale: 2.4, skip }), M.tyres));
  }
  // rubber laid down along the racing line
  if (T.race) {
    const q = {}; let hint = -1; const rl = new Float32Array(n);
    for (let i = 0; i < n; i++) { T.race.locate(P.X[i], P.S[i], hint, q); hint = q.i; rl[i] = clamp(-q.lat, -P.WL[i] + 1, P.WR[i] - 1); }
    for (let k = 0; k < 3; k++) { const sm = rl.slice(); for (let i = 0; i < n; i++) rl[i] = (sm[P.idx(i - 1)] + sm[i] + sm[P.idx(i + 1)]) / 3; }
    g.add(new THREE.Mesh(P.strip(0, n, (i) => rl[i] - 0.85, (i) => rl[i] + 0.85, { dy: 0.004 }), M.rubber));
  }
  // braking boards before the slow corners at the end of straights
  const boardM = ['3', '2', '1'].map((t) => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(64, 64, (q, w, h) => { q.fillStyle = '#f4f4f0'; q.fillRect(0, 0, w, h); q.fillStyle = '#11305e'; q.fillRect(4, 4, w - 8, h - 8); q.fillStyle = '#fff'; q.font = 'bold 44px system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, w / 2, h / 2 + 2); }, false) }));
  const step = P.length / n, ks = T.ks;
  for (let i = 0; i < n; i++) {
    if (Math.abs(ks[i]) < 1 / 90 || Math.abs(ks[i]) < Math.abs(ks[P.idx(i - 1)]) || Math.abs(ks[i]) < Math.abs(ks[P.idx(i + 1)])) continue;
    let e = i; while (Math.abs(ks[P.idx(e - 1)]) > 1 / 350 && i - e < 60) e--;
    let straight = true; for (let j = 1; j < 320 / step; j++) if (Math.abs(ks[P.idx(e - j)]) > 1 / 250) { straight = false; break; } if (!straight) continue;
    const sd = ks[i] > 0 ? -1 : 1;
    [300, 200, 100].forEach((dist, k) => {
      const j = P.idx(e - Math.round((dist - 30) / step)); if (T.bridge[j]) return;
      const lat = sd * ((sd < 0 ? T.barL[j] : T.barR[j]) + 1.6), m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), boardM[k]);
      P.at(j, lat, m.position, 2.3); m.rotation.y = -P.heading(j); g.add(m);
      const v = P.at(j, lat, _v); B.box('#d9d9d4', v.x, v.y, v.z, 0.12, 1.6, 0.12);
    });
  }
  // marshal posts
  for (let i = 30; i < n - 30; i += Math.round(300 / step)) {
    if (T.bridge[i] || inPit(i)) continue;
    const sd = T.barL[i] - P.WL[i] > T.barR[i] - P.WR[i] ? -1 : 1, lat = sd * ((sd < 0 ? T.barL[i] : T.barR[i]) + 3.2);
    boxAt(B, P, i, lat, 0, P.yAt(i, lat) - 0.2, 2.6, 2.8, 2.2, '#f2f2ee'); boxAt(B, P, i, lat, 0, P.yAt(i, lat) + 1.9, 2.7, 0.35, 2.3, '#f07a12');
    const v = P.at(i, lat, _v); T.keep.push({ x: v.x, s: -v.z, r: 5 });
  }
}
