// Loads the modelled cars (assets/cars/*.car, made by tools/cars/build.py from licensed models; authors in the credits)
// and puts them together for cars.js: body, own wheels, lamps, and the simpler versions for the distance.
import * as THREE from 'three';

export const MODELS = {};
const HEADS = new Set();
const RIM = new THREE.MeshStandardMaterial({ color: 0xc4c7cc, metalness: 0.9, roughness: 0.28 });
const CHROME = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.95, roughness: 0.14 });
const INSIDE = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.95, side: THREE.BackSide });

function geometry(buf, p, uv = true) {
  const g = new THREE.BufferGeometry(), al = (n) => (n + 3) & ~3; let o = p.o;
  const P = new Int16Array(buf, o, p.n * 3); o += al(p.n * 6); const N = new Int8Array(buf, o, p.n * 3); o += al(p.n * 3);
  const pos = new Float32Array(p.n * 3), k = p.s / 32767; for (let i = 0; i < pos.length; i++) pos[i] = P[i] * k;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const nor = new Float32Array(p.n * 3); for (let i = 0; i < nor.length; i++) nor[i] = N[i] / 127; g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (p.k === 'c') { const C = new Uint8Array(buf, o, p.n * 3), c = new Float32Array(p.n * 3); for (let i = 0; i < c.length; i++) c[i] = C[i] / 255; g.setAttribute('color', new THREE.BufferAttribute(c, 3)); o += al(p.n * 3); }
  else { if (uv) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o, p.n * 2), 2, true)); o += al(p.n * 4); }
  g.setIndex(new THREE.BufferAttribute(p.n < 65536 ? new Uint16Array(buf, o, p.i) : new Uint32Array(buf, o, p.i), 1));
  return g;
}
const plain = (g) => { const f = g.toNonIndexed(); return f; };

async function loadOne(id) {
  const r = await fetch(`assets/cars/${id}.car`); if (!r.ok) throw new Error(`car ${id}: ${r.status}`);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const hl = new Uint32Array(buf, 0, 1)[0], M = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at = 4 + hl, data = buf.slice(at);
  const map = new THREE.Texture(await createImageBitmap(new Blob([new Uint8Array(data, M.img[0], M.img[1])], { type: 'image/webp' })));
  map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.needsUpdate = true;
  const rest = new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.15 }), chrome = CHROME.clone(); chrome.map = map;
  const lv = {}; for (const [l, ps] of Object.entries(M.parts)) { const far = l === 'lo' || l === 'lo2'; lv[l] = {}; for (const [k, p] of Object.entries(ps)) lv[l][k] = geometry(data, p, !far); }
  // the far versions are merged per car colour, so they are kept without an index, like the hand-built ones
  for (const l of ['lo', 'lo2']) for (const k in lv[l]) lv[l][k] = plain(lv[l][k]);
  MODELS[id] = { id, M, map, rest, chrome, lv };
}
/** load every car file; a car that fails keeps its hand-built body */
export async function loadCarModels(ids, onStep) {
  let n = 0; const q = [...ids], run = async () => { for (let id; (id = q.shift());) { try { await loadOne(id); } catch (e) { console.warn('car model', id, e.message); } onStep?.(++n / ids.length); } };
  await Promise.all([run(), run(), run(), run(), run(), run()]);
}
/** the dimensions the cockpit, lettering and liveries use, measured on the model */
export function bodyFrom(b, id) {
  const m = MODELS[id]; if (!m) return; const M = m.M;
  Object.assign(b, { model: id, L: M.L, W: M.W, H: M.H, c: M.c, wheelR: M.F[2], wb: M.F[1] - M.R[1], fo: M.L / 2 - M.F[1] });
  for (const k of ['cowlX', 'cowlH', 'roofF', 'roofR', 'baseR', 'beltR', 'tailH', 'noseH', 'hoodH']) if (M[k] !== undefined) b[k] = M[k];
}
const lampLevel = (v) => 0.12 + Math.max(0, v - 0.6) * 0.8;
/** headlamps follow the one brightness the game sets for all cars */
export function linkHeads(head) {
  let v = head.emissiveIntensity; Object.defineProperty(head, 'emissiveIntensity', { get: () => v, set: (x) => { v = x; for (const m of HEADS) m.emissiveIntensity = lampLevel(x); }, configurable: true, enumerable: true });
  linkHeads.get = () => v;
}
function headMat(m) { const h = new THREE.MeshStandardMaterial({ map: m.map, emissiveMap: m.map, emissive: 0xfff2dc, emissiveIntensity: lampLevel(linkHeads.get?.() ?? 0.6), roughness: 0.18, metalness: 0.1 }); HEADS.add(h); return h; }
export function tailMat(m) { return new THREE.MeshStandardMaterial({ map: m.map, emissiveMap: m.map, emissive: 0xff5040, emissiveIntensity: 0.5, roughness: 0.25 }); }

/** build one car; mats: paint, tail, plate, rim (or none), blackout; cabin: also the hollow body for the cockpit view */
/** what the driver sees of the car from inside: bonnet, wings, the doors' outer skin and the roof. Seats, dashboard,
 *  mirrors and window frames come from cockpit.js, so the model's own must not show through */
function outsideOnly(g, b, slot) {
  const P = g.attributes.position, I = g.index, out = [], n = I ? I.count : P.count, at = (i) => (I ? I.getX(i) : i);
  for (let i = 0; i < n; i += 3) { let x = 0, y = 0, z = 0, top = -9; const t = [at(i), at(i + 1), at(i + 2)]; for (const q of t) { x += P.getX(q) / 3; y += P.getY(q) / 3; z += P.getZ(q) / 3; top = Math.max(top, P.getY(q)); } x = Math.abs(x);
    const ahead = -z > b.cowlX - 0.12, keep = ahead ? top < b.cowlH + 0.08 || (slot === 'paint' && x > b.W / 2 - 0.34 && top < b.cowlH + 0.3) : slot === 'paint' && (x > b.W / 2 - 0.12 && top < b.cowlH); if (keep) out.push(...t); }
  const r = g.clone(); r.setIndex(out); return r;
}
const ROOF = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.95 });
export function assembleModel(b, mats, { full = false, cabin = false, ind: indMat, bare = false }) {
  const m = MODELS[b.model], M = m.M, P = (full && m.lv.hi) || m.lv.tr || m.lv.hi, car = new THREE.Group(), body = new THREE.Group();
  mats.paint.map = m.map; mats.tail.map = mats.tail.emissiveMap = m.map; mats.tail.color.setHex(0xffffff); mats.tail.emissive.setHex(0xff5040); mats.tail.roughness = 0.25;
  if (!m.head) m.head = headMat(m); if (full) { if (m.headP) { HEADS.delete(m.headP); m.headP.dispose(); } m.headP = headMat(m); }
  const head = full ? m.headP : m.head, black = !!mats.chrome, chrome = black ? mats.chrome : m.chrome;
  const of = { paint: mats.paint, rest: m.rest, chrome, glass: mats.glass, lh: head, lt: mats.tail, plate: mats.plate, ...(bare ? {} : { sp_paint: mats.paint, sp_rest: m.rest }) };
  for (const k in of) if (P[k]) { const q = new THREE.Mesh(P[k], of[k]); body.add(q); }
  car.add(body);
  const ind = { l: [], r: [] }, ih = new THREE.Group(); for (const [k, a] of [['l', P.il], ['r', P.ir]]) if (a) { const q = new THREE.Mesh(a, indMat); q.visible = false; ind[k].push(q); ih.add(q); } car.add(ih);
  const wheels = [], front = [], wm = { rest: m.rest, tyre: m.rest, chrome: m.chrome, rim: mats.rim || RIM, paint: mats.paint };
  for (const [nm, isF] of [['F', true], ['R', false]]) {
    const [fx, fy, r] = M[nm], own = Object.keys(P).filter((k) => k.startsWith('w' + nm + '_')); let w = 0; for (const k of own) { if (!P[k].boundingBox) P[k].computeBoundingBox(); w = Math.max(w, -P[k].boundingBox.min.x); }
    for (const s of [-1, 1]) {
      const steer = new THREE.Group(), axle = new THREE.Group(), spin = new THREE.Group(); steer.position.set(s * (fx - w / 2), r, -fy); axle.rotation.y = Math.PI / 2; steer.add(axle); axle.add(spin); spin.userData.spin = spin; axle.userData.spin = spin;
      const turn = new THREE.Group(); turn.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; spin.add(turn);
      for (const k of own) { const q = new THREE.Mesh(P[k], wm[k.slice(3)] || m.rest); q.position.x = w / 2; turn.add(q); }
      car.add(steer); wheels.push(spin); if (isF) front.push(steer);
    }
  }
  let cabinBody = null;
  if (cabin) { cabinBody = new THREE.Group(); for (const k of ['paint', 'rest', 'chrome']) if (P[k]) { const g = outsideOnly(P[k], b, k); cabinBody.add(new THREE.Mesh(g, of[k])); if (k === 'paint') cabinBody.add(new THREE.Mesh(g, INSIDE)); } { const l = Math.max(0.9, b.roofF - b.roofR + 0.25), r = new THREE.Mesh(new THREE.BoxGeometry(b.W * 0.74, 0.03, l), INSIDE); r.material = ROOF; r.position.set(0, b.H - 0.03, l / 2 - b.roofF - 0.05); cabinBody.add(r); } cabinBody.visible = false; car.add(cabinBody); }
  car.userData = { wheels, front, ind, body, cabinBody, L: b.L, W: b.W, H: b.H, wheelR: M.F[2], head, model: m, restM: m.rest };
  return car;
}
/** the articulated lorry: cab and trailer have a colour each, five axles, lettering on the trailer's sides.
 *  look: true for the lorry you drive, whose cab is hidden in the cockpit view (the trailer stays, for the mirrors) */
export function assembleTruck({ paint, boxM, tail, plate, glass, ind: indMat, decal }, look = false) {
  const m = MODELS.truck, M = m.M, P = m.lv.hi, car = new THREE.Group(), body = new THREE.Group(), add = (to, g, mat) => { const q = new THREE.Mesh(g, mat); to.add(q); return q; };
  paint.map = m.map; boxM.map = m.map; tail.map = tail.emissiveMap = m.map; tail.color.setHex(0xffffff); tail.emissive.setHex(0xff5040);
  if (!m.head) m.head = headMat(m);
  const of = { paint, rest: m.rest, chrome: m.chrome, glass, lh: m.head, plate }; for (const k in of) if (P[k]) add(body, P[k], of[k]);
  car.add(body); add(car, P.box, boxM); add(car, P.lt, tail);
  const [bx, y0, y1, z0, z1] = M.box; for (const s of [-1, 1]) { const q = add(car, new THREE.PlaneGeometry(y1 - y0 - 0.3, z1 - z0 - 0.24), decal); q.rotation.y = s * Math.PI / 2; q.position.set(s * (bx + 0.008), (z0 + z1) / 2, -(y0 + y1) / 2); }
  const ind = { l: [], r: [] }; for (const [k, g] of [['l', P.il], ['r', P.ir]]) if (g) { const q = add(car, g, indMat); q.visible = false; ind[k].push(q); }
  const wheels = [], front = []; M.axles.forEach(([y, kind, x], i) => { for (const s of [-1, 1]) {
    const steer = new THREE.Group(), axle = new THREE.Group(), spin = new THREE.Group(), turn = new THREE.Group(); steer.position.set(s * (x - 0.16), M.F[2], -y); axle.rotation.y = Math.PI / 2; turn.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; steer.add(axle); axle.add(spin); spin.add(turn); spin.userData.spin = axle.userData.spin = spin;
    for (const k of ['rest', 'chrome']) if (P[`w${kind}_${k}`]) add(turn, P[`w${kind}_${k}`], k === 'rest' ? m.rest : m.chrome).position.x = 0.16;
    car.add(steer); wheels.push(spin); if (!i && look) front.push(steer); } });
  let cabinBody = null; if (look) { cabinBody = new THREE.Group(); cabinBody.visible = false; car.add(cabinBody); }
  car.userData = { wheels, front, ind, L: M.L, W: M.W, H: M.H, wheelR: M.F[2], paint, boxM, tail, isTruck: true, head: m.head, model: m, restM: m.rest, ...(look ? { body, cabinBody } : {}) };
  return car;
}
/** triangles of the painted skin in build axes (x forward, y up, z right), for lettering and stripes that follow the body */
export function skinTriangles(id) {
  const m = MODELS[id]; if (m.flat) return m.flat; const out = [], P = m.lv.tr || m.lv.hi;
  for (const k of ['paint', 'glass']) { const g = P[k]; if (!g) continue; const p = g.attributes.position.array, ix = g.index.array; for (let i = 0; i < ix.length; i++) { const j = ix[i] * 3; out.push(-p[j + 2], p[j + 1], p[j]); } }
  return (m.flat = Float32Array.from(out));
}
/** height of the skin over the middle of the car at x (metres ahead of the centre) */
export function skinTop(id, x) { const P = skinTriangles(id); let y = 0; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i] - x) < 0.07 && Math.abs(P[i + 2]) < 0.6 && P[i + 1] > y) y = P[i + 1]; return y; }
/** the stand-ins for the distance, in the form cars.js uses */
export function modelLods(id) {
  const { mid, lo, lo2 } = MODELS[id].lv;
  return { lod: { paint: lo.paint, rest: lo.rest, lamps: lo.lamps || null, paint2: lo2.paint, rest2: lo2.rest, box: lo.box || null, box2: lo2.box || null }, mid: { paint: mid.paint, box: mid.box || null, rest: mid.rest, lamps: mid.lh || null, tail: mid.lt || null } };
}
