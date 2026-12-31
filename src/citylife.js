// Hamburg, part three: what makes it a town. People on the pavements, at bus stops and in the parks, the sign sheet,
// fences, power lines and the yellow signs where a village begins. No game rules in here: people always step aside.
import * as THREE from 'three';
import { canvasTex, clamp, rng } from './course.js';
import { SIGN } from './hamburg-build.js';

/* ------------------------------ the sign sheet: 8 x 8 pictures, German road signs ------------------------------ */
export function signSheet() {
  return canvasTex(1024, 1024, (g) => {
    g.clearRect(0, 0, 1024, 1024); const at = (k, f) => { g.save(); g.translate((k % 8) * 128 + 64, (k >> 3) * 128 + 64); g.beginPath(); g.rect(-63, -63, 126, 126); g.clip(); f(); g.restore(); };
    const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }, box = (w, h, c) => { g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); }, poly = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    const txt = (t, size, c, y = 0, w = 120, st = 800) => { g.fillStyle = c; g.font = `${st} ${size}px "Barlow Condensed", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, y + size * 0.06, w); };
    const ring = (n, f = n) => (r = 60) => { void r; disc(61, '#fff'); disc(59, '#c1121f'); disc(45, '#fff'); txt(String(f), String(f).length > 2 ? 48 : 62, '#111', 0, 82); }, oct = (r) => [...Array(8)].map((_, i) => [Math.cos((i + 0.5) * Math.PI / 4) * r, Math.sin((i + 0.5) * Math.PI / 4) * r]);
    at(SIGN.bus, () => { disc(61, '#1b7a3d'); disc(52, '#f7d117'); g.strokeStyle = '#1b7a3d'; g.lineWidth = 7; txt('H', 80, '#1b7a3d'); });
    at(SIGN.table, () => { box(86, 122, '#e8e8e4'); box(78, 112, '#fff'); g.fillStyle = '#c1121f'; g.fillRect(-39, -56, 78, 16); g.fillStyle = '#444'; for (let y = 0; y < 9; y++) for (let x = 0; x < 4; x++) if ((x * 7 + y * 3) % 5) g.fillRect(-34 + x * 18, -30 + y * 9, 12, 3); });
    at(SIGN.park, () => { box(122, 122, '#fff'); box(114, 114, '#14509b'); txt('P', 96, '#fff'); });
    at(SIGN.zebra, () => { box(122, 122, '#fff'); box(114, 114, '#14509b'); poly([[0, -48], [50, 42], [-50, 42]], '#fff'); g.fillStyle = '#111'; g.beginPath(); g.arc(2, -16, 6, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.moveTo(1, -8); g.lineTo(0, 12); g.lineTo(-10, 32); g.moveTo(0, 12); g.lineTo(12, 32); g.moveTo(-10, 6); g.lineTo(0, -4); g.lineTo(11, 6); g.stroke(); });
    at(SIGN.cross, () => { for (const a of [0.62, -0.62]) { g.save(); g.rotate(a); g.fillStyle = '#c1121f'; g.fillRect(-62, -11, 124, 22); g.fillStyle = '#fff'; g.fillRect(-40, -11, 80, 22); g.restore(); } });
    at(SIGN.stop, () => { poly(oct(64), '#fff'); poly(oct(58), '#c1121f'); txt('STOP', 48, '#fff', 0, 104); });
    at(SIGN.yield, () => { poly([[-62, -52], [62, -52], [0, 56]], '#c1121f'); poly([[-40, -39], [40, -39], [0, 30]], '#fff'); });
    at(SIGN.prio, () => { const d = (r) => [[0, -r], [r, 0], [0, r], [-r, 0]]; poly(d(62), '#fff'); poly(d(56), '#111'); poly(d(53), '#fff'); poly(d(38), '#f5c211'); });
    at(SIGN.noentry, () => { disc(61, '#fff'); disc(58, '#c1121f'); box(84, 22, '#fff'); });
    at(SIGN.oneway, () => { box(124, 50, '#fff'); box(118, 44, '#14509b'); poly([[-54, -14], [28, -14], [28, -21], [56, 0], [28, 21], [28, 14], [-54, 14]], '#fff'); txt('Einbahnstraße', 19, '#14509b', 0, 86, 700); });
    at(SIGN.round, () => { disc(61, '#fff'); disc(58, '#14509b'); g.strokeStyle = '#fff'; g.lineWidth = 9; for (let i = 0; i < 3; i++) { const a = i * 2.094 - 0.5; g.beginPath(); g.arc(0, 0, 30, a, a - 1.35, true); g.stroke(); g.save(); g.rotate(a - 1.35); g.translate(30, 0); poly([[-13, 3], [13, 3], [0, -19]], '#fff'); g.restore(); } });
    at(SIGN.exit, () => { box(124, 92, '#fff'); box(116, 84, '#14509b'); txt('Ausfahrt', 31, '#fff', -20, 104); g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.moveTo(-22, 34); g.lineTo(20, 6); g.stroke(); poly([[34, -3], [10, 0], [24, 20]], '#fff'); });
    at(SIGN.zone, () => { box(112, 122, '#fff'); g.save(); g.translate(0, -14); g.scale(0.68, 0.68); ring(30)(); g.restore(); txt('ZONE', 32, '#111', 44); });
    for (const [k, d] of [[SIGN.left, -1], [SIGN.right, 1]]) at(k, () => { box(122, 122, '#fff'); g.strokeStyle = '#c1121f'; g.lineWidth = 30; g.beginPath(); g.moveTo(-26 * d, -70); g.lineTo(24 * d, 0); g.lineTo(-26 * d, 70); g.stroke(); });
    at(SIGN.fuel, () => { box(122, 126, '#1d2023'); [['Super', '1.75⁹'], ['E10', '1.69⁹'], ['Diesel', '1.62⁹']].forEach(([a, b], i) => { g.font = '700 21px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#eee'; g.fillText(a, -54, -38 + i * 38, 52); g.textAlign = 'right'; g.fillStyle = '#ffcf40'; g.fillText(b, 56, -38 + i * 38, 60); }); });
    [['MOIN', 'Hamburg', '#0d5c8c', '#fff'], ['DOM', 'dreimal im Jahr', '#b3261e', '#ffe9b0'], ['HAFEN', 'Rundfahrt', '#e8b41c', '#14304a']].forEach(([a, b, c, f], i) => at(SIGN.ad + i, () => { box(126, 126, c); txt(a, 44, f, -16); txt(b, 21, f, 26, 112, 600); }));
    for (const n of [10, 20, 30, 40, 50, 60, 70, 80, 100, 120, 130]) at(SIGN.lim[n], ring(n));
    const G = '#9aa0a3'; for (const k of [63, 57]) at(k, () => disc(60, G)); at(62, () => poly(oct(63), G)); at(61, () => poly([[-62, -52], [62, -52], [0, 56]], G)); at(60, () => poly([[0, -61], [61, 0], [0, 61], [-61, 0]], G)); at(59, () => { for (const a of [0.62, -0.62]) { g.save(); g.rotate(a); g.fillStyle = G; g.fillRect(-62, -11, 124, 22); g.restore(); } }); at(58, () => box(120, 60, G));
  }, false);
}
/** three bands: wire mesh, garden fence, crash barrier (from the bottom up) */
export const fenceSheet = () => canvasTex(256, 384, (g, w, H) => { g.clearRect(0, 0, w, H); const band = (k, f) => { g.save(); g.translate(0, H - (k + 1) * 128); f(); g.restore(); };
  band(0, () => { g.fillStyle = 'rgba(96,112,102,0.2)'; g.fillRect(0, 0, w, 128); g.strokeStyle = 'rgba(104,122,110,1)'; g.lineWidth = 2; for (let x = -256; x < w + 128; x += 21.333) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 124, 128); g.moveTo(x + 124, 4); g.lineTo(x, 128); g.stroke(); } g.fillStyle = '#4b5a50'; g.fillRect(0, 2, w, 7); for (const x of [0, 128]) g.fillRect(x, 0, 9, 128); });
  band(1, () => { g.fillStyle = 'rgba(130,100,66,0.2)'; g.fillRect(0, 20, w, 108); for (let x = 0; x < w; x += 32) { g.fillStyle = ['#8a6844', '#94724c', '#7e5e3c'][(x / 32) % 3]; g.beginPath(); g.moveTo(x + 3, 128); g.lineTo(x + 3, 18); g.lineTo(x + 13, 6); g.lineTo(x + 23, 18); g.lineTo(x + 23, 128); g.fill(); } g.fillStyle = '#6d5236'; g.fillRect(0, 38, w, 9); g.fillRect(0, 92, w, 9); });
  band(2, () => { g.fillStyle = 'rgba(140,148,152,0.2)'; g.fillRect(0, 0, w, 128); g.fillStyle = '#757c80'; for (const x of [6, 134]) g.fillRect(x, 20, 12, 108); const y = g.createLinearGradient(0, 8, 0, 62); y.addColorStop(0, '#d5d9db'); y.addColorStop(0.3, '#8f979b'); y.addColorStop(0.5, '#c9ced1'); y.addColorStop(0.75, '#868e92'); y.addColorStop(1, '#b7bdc0'); g.fillStyle = y; g.fillRect(0, 8, w, 54); }); });

/* ------------------------------ people ------------------------------ */
// one figure in a few boxes; which: 0 skin, 1 top, 2 trousers, 3 shoes and hair, 4 umbrella. limb: 0 body, 1/2 legs, 3/4 arms
function figure() {
  const p = [], n = [], w = [], ix = []; const add = (g, which, limb) => { const b = p.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); w.push(which, limb); } for (const i of g.index.array) ix.push(b + i); };
  const cyl = (r0, r1, h, x, y, z, s = 6) => new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y, z), bx = (a, b, c, x, y, z) => new THREE.BoxGeometry(a, b, c).translate(x, y, z);
  add(cyl(0.13, 0.17, 0.3, 0, 1.36, 0).scale(1.25, 1, 0.8), 1, 0); add(cyl(0.17, 0.155, 0.32, 0, 1.06, 0).scale(1.18, 1, 0.8), 1, 0); add(new THREE.SphereGeometry(0.108, 7, 6).translate(0, 1.665, 0.005), 0, 0); add(cyl(0.05, 0.055, 0.1, 0, 1.54, 0), 0, 0); add(new THREE.SphereGeometry(0.118, 7, 4, 0, 6.29, 0, 1.75).translate(0, 1.69, -0.018), 3, 0);
  for (const s of [-1, 1]) { const L = s < 0 ? 1 : 2, A = s < 0 ? 3 : 4; add(cyl(0.085, 0.06, 0.84, s * 0.095, 0.5, 0), 2, L); add(bx(0.09, 0.08, 0.25, s * 0.095, 0.05, 0.045), 3, L); add(cyl(0.05, 0.04, 0.56, s * 0.235, 1.18, 0, 5), 1, A); add(bx(0.06, 0.1, 0.07, s * 0.235, 0.87, 0), 0, A); }
  add(new THREE.ConeGeometry(0.55, 0.26, 8, 1, true).translate(0.1, 2.1, 0.08), 4, 0); add(cyl(0.012, 0.012, 0.95, 0.1, 1.62, 0.12, 4), 4, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(ix); return g;
}
const SKIN = [0xf0c8a8, 0xe2b08c, 0xc68c64, 0x8a5a3c, 0x5e3c28, 0xf4d4bc], TOP = [0x26344e, 0x3b3f44, 0x7c2d2a, 0x4d6048, 0xb9a98a, 0xd8d5cc, 0x1f2124, 0x8a6d3b, 0x5a7893, 0xc9952c, 0x6b4a63, 0x9aa3a8], LEG = [0x2b3852, 0x1e2023, 0x4a4b4f, 0x6d624f, 0x35475e, 0x8a8375], HAIR = [0x2a1d14, 0x5a3c22, 0x15120f, 0xa88448, 0x8d8a86, 0x6e3218];

export class People {
  constructor(city, max = 170) {
    this.c = city; this.max = max; this.l = []; const g = figure(), I = (n) => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); this.at = { aA: I(4), c0: I(3), c1: I(3), c2: I(3), c3: I(3) }; for (const k in this.at) g.setAttribute(k, this.at[k]); this.at.aA.setUsage(THREE.DynamicDrawUsage);
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); this.uRain = { value: 0 };
    m.onBeforeCompile = (sh) => { sh.uniforms.uBrolly = this.uRain;
      sh.vertexShader = sh.vertexShader.replace('void main() {', `attribute vec2 aW; attribute vec4 aA; attribute vec3 c0, c1, c2, c3; uniform float uBrolly; varying vec3 vTone; float gA;
        vec3 swing(vec3 q, float y, float a) { float c = cos(a), s = sin(a); q.y -= y; q = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c); q.y += y; return q; }
        void main() { gA = aW.y < 0.5 ? 0.0 : aW.y < 2.5 ? (aW.y < 1.5 ? 1.0 : -1.0) * sin(aA.x) * aA.y : (aW.y < 3.5 ? -0.8 : 0.8) * sin(aA.x) * aA.y; float gS = step(0.5, aA.z) * step(aA.z, 1.5); if (gS > 0.5 && aW.y > 0.5 && aW.y < 2.5) gA = -1.45; if (aA.z > 1.5 && aW.y > 2.5) { if (aA.z < 2.5) gA = -2.75 + 0.3 * sin(aA.x * 2.0 + aW.y); else if (aW.y > 3.5) gA = aA.z < 3.5 ? -1.5 : -2.5 + 0.55 * sin(aA.x * 2.4); } vTone = aW.x < 0.5 ? c0 : aW.x < 1.5 ? c1 : aW.x < 2.5 ? c2 : aW.x < 3.5 ? c3 : c1 * 0.7 + 0.05;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); if (aW.y > 0.5) objectNormal = swing(objectNormal, 0.0, gA);')
        .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); if (aW.y > 0.5) transformed = swing(transformed, aW.y < 2.5 ? 0.9 : 1.42, gA); if (aW.x > 3.5 && (uBrolly < 0.5 || aA.w > 0.6 || aA.z > 0.5)) transformed = vec3(0.0, 1.2, 0.0); transformed.y += abs(cos(aA.x)) * 0.035 * aA.y - gS * 0.42 + (aA.z > 1.5 && aA.z < 2.5 ? abs(sin(aA.x)) * 0.2 : 0.0);');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vTone;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vTone;'); };
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.count = 0; city.group.add(this.mesh); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.U = new THREE.Vector3(0, 1, 0); this.V = new THREE.Vector3(); this.S = new THREE.Vector3(); this.o = {}; this.col = new THREE.Color();
  }
  clear() { this.l.length = 0; this.mesh.count = 0; }
  _pave(e) { return e.cls === 2 || e.cls === 3 ? 3.2 : 2.2; }
  /** the carriageway this place is in, or null: people have no business there except on a crossing */
  _street(x, s, m = 0) { const N = this.c.net, l = N.near(x, s, this._sl || (this._sl = [])), P = this._sp || (this._sp = {}); let b = null, d0 = -m; for (const k of l) { const e = N.edges[k]; N.proj(e, x, s, P); const d = P.dist - e.w / 2; if (d < d0 && P.h < 2) { d0 = d; b = e; this.sLat = P.lat; this.sTx = P.tx; this.sTs = P.ts; } } return b; }
  /** the strip between two carriageways or beside the tram: road on both sides, no place to stand about */
  _mid(x, s) { for (let a = 0; a < 4; a++) { const c = Math.cos(a * 0.785) * 6.5, d = Math.sin(a * 0.785) * 6.5; if (this._street(x + c, s + d) && this._street(x - c, s - d)) return true; } return false; }
  /** how far it is to the far pavement, over every carriageway and the strips between them */
  _wide(x, s, ux, us) { let L = 0; for (let d = 1; d < 34; d++) { if (this._street(x + ux * d, s + us * d)) L = d; else if (d - L > 7) break; } return L; }
  /** may somebody walk across here: a zebra crossing, or a light that is red for the cars; and nobody is coming */
  _cross(e, x, s, veh) {
    const N = this.c.net, near = (o, v) => { const dx = x - o.x, ds = s - o.s, d = Math.hypot(dx, ds); return d < 9 + v * 2.6 && v > 1 && (d < 9 || dx * Math.sin(o.psi) + ds * Math.cos(o.psi) > 0); }; if (near(veh, Math.hypot(veh.vx || 0, veh.vs || 0)) || this.c.cars.some((o) => near(o, o.v))) return false;
    const T = this.c._tileAt(x, s); if (T?.zebra) for (let i = 0; i < T.zebra.length; i += 2) if (Math.hypot(T.zebra[i] - x, T.zebra[i + 1] - s) < e.w / 2 + 3) return true;
    for (const n of [e.a, e.b]) if (N.sig.has(n) && Math.hypot(N.NX[n] - x, N.NS[n] - s) < 16 && this.c.phase(n, e) === 2) return true; return e.cls > 4 && e.w < 7 && e.busy < 3;
  }
  /** where somebody walking along street e (direction dir, side sd: +1 the right hand) should be */
  _aim(p, o) { const N = this.c.net; N.at(p.e, p.dir > 0 ? p.d : p.e.len - p.d, o); const lat = p.sd * (p.e.w / 2 + p.off), tx = o.tx * p.dir, ts = o.ts * p.dir; o.X = o.x + ts * lat; o.S = o.s - tx * lat; return o; }
  /** round the corner without stepping on the road: the next street on the side one walks */
  _corner(p) {
    const N = this.c.net, n = p.dir > 0 ? p.e.b : p.e.a, o = N.at(p.e, p.dir > 0 ? p.e.len - 1 : 1, this.o), h = Math.atan2(o.tx * p.dir, o.ts * p.dir); let best = null, b = 99;
    for (const k of N.adj[n]) { const f = N.edges[k]; if ((f === p.e && N.adj[n].length > 1) || (f.rb && N.adj[n].some((q) => q !== k && !N.edges[q].rb && N.edges[q] !== p.e))) continue; for (const d of [1, -1]) { if ((d > 0 ? f.a : f.b) !== n) continue; const q = N.at(f, d > 0 ? 1 : f.len - 1, this.o), a = Math.atan2(q.tx * d, q.ts * d) - h, t = (((Math.PI - p.sd * a) % 6.28318) + 6.28318) % 6.28318; if (t < b) { b = t; best = { e: f, d }; } } }
    if (!best || best.e.up || !best.e.urban || best.e.cls < 2 || (best.e === p.e)) { p.dir = -p.dir; p.sd = -p.sd; p.d = Math.max(0, p.e.len - p.d); return; }
    { const f = best.e, q = N.at(f, f.len / 2, this.o), z = p.sd * best.d * (f.w / 2 + 1.2); if (this._mid(q.x + q.ts * z, q.s - q.tx * z)) { p.dir = -p.dir; p.sd = -p.sd; p.d = Math.max(0, p.e.len - p.d); return; } }
    p.e = best.e; p.dir = best.d; p.d = Math.min(p.e.len * 0.45, N.trim(p.e, n)); p.off = this._off(p.e, p.z);
  }
  _turn(p) { p.dir = -p.dir; p.sd = -p.sd; p.d = p.e.len - p.d; p.tn = true; }
  _off(e, z) { const w = this._pave(e); return w > 3 ? 1.5 + z * 1.4 : 1.55 + z * 0.5; }
  _wall(x, s) { const t = this.c._tileAt(x, s); if (!t) return true; const l = t.grid.get(this.c._ck(x, s)); if (!l) return false; const S = t.S; for (const q of l) { if (S[q + 4] === 1) continue; const ax = S[q], as = S[q + 1], vx = S[q + 2] - ax, vs = S[q + 3] - as, u = clamp(((x - ax) * vx + (s - as) * vs) / (vx * vx + vs * vs || 1), 0, 1); if (Math.hypot(x - ax - vx * u, s - as - vs * u) < (S[q + 4] === 2 ? 0.95 : 0.35)) return true; } return false; }
  /** somebody who ended up on the road (jumped, or a crossing that turned green) walks straight to the nearer kerb */
  _off2(p, dt) {
    if (p.go > 0) { p.go -= dt; return false; } if ((p.rc = (p.rc ?? Math.random() * 0.3) - dt) <= 0) { p.rc = 0.3; const e = this._street(p.x, p.s, 0.15); p.on = !!e && !p.home; if (e) { const q = this.sLat >= 0 ? 1 : -1; p.ox = this.sTs * q; p.os = -this.sTx * q; } }
    if (!p.on) return false; p.x += p.ox * 2.6 * dt; p.s += p.os * 2.6 * dt; p.psi = Math.atan2(p.ox, p.os); p.sit = 0; if (p.st) { p.phw = 1; } return true;
  }
  /** farm hands: green overalls, straw hat */
  _farmer(p) { p.c1 = [0.24, 0.32, 0.5]; p.c2 = [0.16, 0.3, 0.16]; p.c3 = [0.72, 0.58, 0.28]; p.st = true; p.sit = 0; return p; }
  /** depot staff: orange high-visibility jacket and helmet */
  _hand(p) { p.c1 = [0.9, 0.32, 0.03]; p.c2 = [0.08, 0.1, 0.16]; p.c3 = [0.86, 0.74, 0.1]; p.st = true; p.sit = 0; p.big = 0.98; return p; }
  _look(p) { const r = Math.random, C = (k, l, v = 0.25) => { this.col.setHex(l[r() * l.length | 0]); const m = 1 - v / 2 + r() * v; p[k] = [this.col.r * m, this.col.g * m, this.col.b * m]; }; C('c0', SKIN, 0.1); C('c1', TOP); C('c2', LEG); C('c3', HAIR); p.big = 0.9 + r() * 0.17; if (r() < 0.1) p.big = 0.62 + r() * 0.16; p.z = r(); p.ph = r() * 6; p.um = r(); return p; }
  _spawn(veh, first) {
    const N = this.c.net, r = Math.random, a = r() * 6.283, R = first ? 12 + r() * 150 : 95 + r() * 75, x = veh.x + Math.sin(a) * R, s = veh.s + Math.cos(a) * R, T = this.c._tileAt(x, s); if (!T) return; let k = r();
    if (k < 0.22 && T.spots.length) { const i = (r() * T.spots.length / 4 | 0) * 4, X = T.spots[i], S = T.spots[i + 1]; if (T.spots[i + 3] < 2 && Math.hypot(X - veh.x, S - veh.s) < 170 && !this.l.some((q) => Math.hypot(q.x - X, q.s - S) < 0.6)) return void this.l.push(this._look({ x: X, s: S, psi: T.spots[i + 2], st: true, sit: T.spots[i + 3], v: 0 })); }
    if (k < 0.5 && T.walks.length) { const w = T.walks[r() * T.walks.length | 0], i = r() * (w.length / 2) | 0, X = w[i * 2], S = w[i * 2 + 1]; if (w.length > 5 && Math.hypot(X - veh.x, S - veh.s) < 170 && !this._street(X, S, -0.4) && !this._mid(X, S)) return void this.l.push(this._look({ x: X, s: S, psi: 0, way: w, i, di: r() < 0.5 ? 1 : -1, v: r() < 0.12 ? 2.9 : 1.05 + r() * 0.5 })); }
    const l = N.near(x, s); let e = null, w = 0; for (const q of l) { const f = N.edges[q]; if (!f.urban || f.rb || f.up || f.cls < 2 || f.len < 16 || f.link) continue; const z = 0.35 + f.busy; w += z; if (r() * w < z) e = f; } if (!e || r() * 5 > 0.7 + e.busy) return;
    const p = this._look({ e, dir: r() < 0.5 ? 1 : -1, sd: r() < 0.5 ? 1 : -1, d: r() * e.len, v: 1.05 + r() * 0.55, psi: 0 }); p.off = this._off(e, p.z); const o = this._aim(p, this.o); if (this._street(o.X, o.S, -0.3) || this._mid(o.X, o.S) || this._wall(o.X, o.S) || Math.hypot(o.X - veh.x, o.S - veh.s) < 10) return; p.x = o.X; p.s = o.S; p.psi = Math.atan2(o.tx * p.dir, o.ts * p.dir); this.l.push(p);
  }
  /** the horn or a crash: who is near turns round, some shake a fist, some film it. Returns how many noticed */
  react(kind, x, s, psi = 0) {
    let n = 0; const R = kind === 'crash' ? 48 : kind === 'bump' ? 22 : 30; for (const p of this.l) { const dx = p.x - x, ds = p.s - s, d = Math.hypot(dx, ds); if (d > R || p.fl > 0 || (kind === 'horn' && (p.rt > 0 || (d > 11 && dx * Math.sin(psi) + ds * Math.cos(psi) < d * 0.35)))) continue;
      const q = Math.random(); p.rx = x; p.rs = s; p.rt = kind === 'crash' ? 5 + q * 5 : 1.3 + q * 1.6; const z = Math.random(); p.rp = kind === 'crash' ? (z < 0.4 ? 3 : z < 0.55 ? 4 : 0) : z < 0.35 ? 4 : 0; p.rd = q * 0.5; n++; } return n;
  }
  update(dt, veh, sky, low) {
    const e0 = this.c.loc.e, night = sky?.night || 0, rain = sky?.cur?.rain || 0; this.uRain.value = rain > 0.25 ? 1 : 0; this.bz = (this.bz ?? 3) + ((e0 ? (e0.urban ? 2.2 + e0.busy : 0.6) : 1) - (this.bz ?? 3)) * Math.min(1, dt * 0.3);
    const cap = Math.min(this.max, (low ? 50 : 165) * clamp(0.24 + this.bz * 0.12, 0.2, 1) * (this.c.pulse?.people ?? 1 - 0.6 * night) * (1 - 0.45 * Math.min(1, rain))) | 0, first = !this.l.length;
    if ((this.ft = (this.ft || 0) - dt) < 0) { this.ft = 1; for (const T of this.c.tiles.values()) if (Math.abs(T.cx - veh.x) < 420 && Math.abs(T.cs - veh.s) < 420) for (let i = 0; i < T.spots.length; i += 4) if (T.spots[i + 3] > 1) { const X = T.spots[i], S = T.spots[i + 1]; if (Math.hypot(X - veh.x, S - veh.s) < 175 && this.l.length < this.max - 4 && !this.l.some((q) => q.home === X)) this.l.push((T.spots[i + 3] === 3 ? this._hand : this._farmer)(this._look({ x: X, s: S, psi: T.spots[i + 2], home: X, v: 0 }))); } }
    for (let i = 0; i < (first ? cap * 6 : 4) && this.l.length < cap; i++) this._spawn(veh, first); const vs = Math.hypot(veh.vx || 0, veh.vs || 0), O = this.o; let n = 0; const A = this.at;
    for (const p of this.l) {
      const dx = p.x - veh.x, ds = p.s - veh.s, dist = Math.hypot(dx, ds); if (dist > 185) { p.gone = true; continue; } let mv = 0;
      // somebody about to be run over jumps clear, whatever they were doing
      if (dist < 6 + vs * 0.9 && vs > 1.2) { const f = (dx * veh.vx + ds * veh.vs) / vs, la = (dx * veh.vs - ds * veh.vx) / vs; if (f > -2.5 && f < 5 + vs * 0.9 && Math.abs(la) < 1.7) { const g = la >= 0 ? 1 : -1, k = Math.max(4.2, (1.9 - Math.abs(la)) / Math.max(0.12, (f - 2.4) / vs)); p.fl = 1.2; p.fx = veh.vs / vs * g; p.fs = -veh.vx / vs * g; p.fv = Math.min(k, 9); if (this._street(p.x + p.fx * 1.5, p.s + p.fs * 1.5)) { const q = (this.sLat >= 0 ? 1 : -1), ax = this.sTs * q, as = -this.sTx * q, c = ax * p.fx + as * p.fs; if (c > -0.2 || f > 9) { p.fx = ax; p.fs = as; } } } }
      if (p.fl > 0) { p.fl -= dt; const q = p.fv * dt; p.x += p.fx * q; p.s += p.fs * q; p.psi = Math.atan2(p.fx, p.fs); p.fv *= Math.exp(-dt * 2.2); mv = 3.6; if (p.st) { p.sit = 0; } }
      else if (!p.to && this._off2(p, dt)) mv = p.st ? 0 : 2.6;
      else if (p.to) { const tx = p.to[0] - p.x, ts = p.to[1] - p.s, l = Math.hypot(tx, ts); if (l > 0.3) { mv = p.v; const q = Math.min(l, mv * dt); p.x += tx / l * q; p.s += ts / l * q; p.psi = Math.atan2(tx, ts); } else if (p.end) p.gone = true; }   // on an errand: out of a door to the car, or back
      else if (p.rt > 0) { p.rt -= dt; if (p.rd > 0) p.rd -= dt; else { const h = Math.atan2(p.rx - p.x, p.rs - p.s); p.bk ??= p.psi; p.psi += (h - p.psi - Math.round((h - p.psi) / 6.28318) * 6.28318) * Math.min(1, dt * 6); } if (p.rt <= 0) { if (p.st) p.psi = p.bk; p.bk = undefined; } }
      else if (!p.st) { let tx, ts;
        if (p.way) { const w = p.way; tx = w[p.i * 2]; ts = w[p.i * 2 + 1]; if (Math.hypot(tx - p.x, ts - p.s) < 0.7) { p.i += p.di; if (p.i < 0 || p.i >= w.length / 2) { p.di = -p.di; p.i += p.di * 2; p.i = clamp(p.i, 0, w.length / 2 - 1); } } tx += Math.sin(p.z * 9) * 0.45; ts += Math.cos(p.z * 9) * 0.45; mv = p.v;
          if (!(p.go > 0)) { if ((p.kc = (p.kc || 0) - dt) <= 0) { p.kc = 0.25; const l = Math.hypot(tx - p.x, ts - p.s) || 1, e = this._street(p.x + (tx - p.x) / l * 1.1, p.s + (ts - p.s) / l * 1.1); p.kerb = !!e; if (e) { p.kw = (p.kw || 0) + 0.25; const L = this._wide(p.x, p.s, (tx - p.x) / l, (ts - p.s) / l); if (L > 0 && L < 20 && this._cross(e, p.x, p.s, veh)) { p.go = (L + 2) / 1.75; p.kerb = false; p.kw = 0; } else if (p.kw > 6) { p.kw = 0; p.di = -p.di; p.i = clamp(p.i + p.di, 0, w.length / 2 - 1); } } else p.kw = 0; } if (p.kerb) mv = 0; } else mv = 1.75; }
        else { const end = p.e.len - Math.min(p.e.len * 0.45, this.c.net.trim(p.e, p.dir > 0 ? p.e.b : p.e.a)); this._aim(p, O); tx = O.X; ts = O.S; const lag = Math.hypot(tx - p.x, ts - p.s); if (lag < 1.6) p.d += p.v * dt; if ((p.chk = (p.chk || 0) - dt) < 0) { p.chk = 0.7; const d0 = p.d; p.d += 1.6; this._aim(p, O); if (this._street(O.X, O.S, 0.05)) { p.d = d0; this._turn(p); p.bad = (p.bad || 0) + 1; if (p.bad > 3) p.gone = true; } else if (this._wall(O.X, O.S)) { p.off = p.off > 1.2 ? 0.75 : 2.2; p.bad = (p.bad || 0) + 1; if (p.bad > 5) p.gone = true; } else p.bad = 0; if (p.e.len - p.d !== d0 && !p.tn) p.d = d0; p.tn = false; } if (p.d >= end) this._corner(p); mv = lag > 0.05 ? p.v * (lag > 2.5 ? 1.35 : 1) : 0; }
        const l = Math.hypot(tx - p.x, ts - p.s); if (l > 0.02) { const q = Math.min(l, mv * dt); p.x += (tx - p.x) / l * q; p.s += (ts - p.s) / l * q; const h = Math.atan2(tx - p.x, ts - p.s); if (l > 0.12) p.psi += (h - p.psi - Math.round((h - p.psi) / 6.28318) * 6.28318) * Math.min(1, dt * 7); } }
      const pose = p.rt > 0 && !(p.fl > 0) ? (p.rd > 0 ? 0 : p.rp) : p.pose || 0; p.ph += dt * (mv > 0.1 ? 3.2 + mv * 2.6 : pose ? 5 : 0); if (n >= this.max) continue;
      this.M.compose(this.V.set(p.x, this.c.net.H(p.x, p.s) + (p.way ? 0.03 : 0.13), -p.s), this.Q.setFromAxisAngle(this.U, Math.PI - p.psi), this.S.set(p.big, p.big, p.big)); this.mesh.setMatrixAt(n, this.M); A.aA.setXYZW(n, p.ph, mv > 0.1 ? Math.min(0.95, 0.36 + mv * 0.16) : 0, p.sit && !pose ? 1 : pose, p.um); if (p.slot !== n) { p.slot = n; for (const k of ['c0', 'c1', 'c2', 'c3']) { A[k].setXYZ(n, ...p[k]); A[k].needsUpdate = true; } } n++;
    }
    if (this.l.some((p) => p.gone)) this.l = this.l.filter((p) => !p.gone); if (this.l.length > cap + 6) { const i = this.l.findIndex((p) => !p.home && Math.hypot(p.x - veh.x, p.s - veh.s) > 110); if (i >= 0) this.l.splice(i, 1); }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; A.aA.needsUpdate = true;
  }
}

/* ------------------------------ things seen from afar ------------------------------ */
/** pylons and the wires between them */
export function powerLines(H, net) {
  const G = new THREE.Group(), ix = [], pos = [], bar = (a, b, w) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.BoxGeometry(w, w, A.distanceTo(B)), m = new THREE.Matrix4().lookAt(A, B, new THREE.Vector3(0.01, 1, 0.02)); g.applyMatrix4(m).translate(...A.add(B).multiplyScalar(0.5).toArray()); const b0 = pos.length / 3; pos.push(...g.attributes.position.array); for (const i of g.index.array) ix.push(b0 + i); };
  const W = (y) => (y < 22 ? 3.2 - y * 0.105 : 0.89 - (y - 22) * 0.06), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], lv = [0, 8, 15, 22, 28, 34]; for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const [a, b] = C[k], [c, d] = C[(k + 1) % 4], y0 = lv[i], y1 = lv[i + 1], w0 = W(y0), w1 = W(y1); bar([a * w0, y0, b * w0], [a * w1, y1, b * w1], 0.22); bar([a * w0, y0, b * w0], [c * w1, y1, d * w1], 0.12); }
  for (const [y, w] of [[23, 7], [29, 9.5]]) for (const s of [-1, 1]) { bar([0, y, 0], [s * w, y, 0], 0.26); bar([0, y + 1.8, 0], [s * w, y, 0], 0.14); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const mat = new THREE.MeshLambertMaterial({ color: 0x8d9698 }), wire = new THREE.LineBasicMaterial({ color: 0x3a3f42, transparent: true, opacity: 0.6 }), T = H.towers || [], cells = new Map();
  const line = H.power || [], dirAt = (x, s) => { let b = 60, r = 0; for (const l of line) for (let i = 0; i < l.length; i++) { const d = Math.hypot(l[i][0] - x, l[i][1] - s); if (d < b) { const p = l[Math.max(0, i - 1)], q = l[Math.min(l.length - 1, i + 1)]; b = d; r = Math.atan2(q[0] - p[0], q[1] - p[1]); } } return r; };
  for (const [x, s] of T) { const k = Math.floor(x / 2500) + ',' + Math.floor(s / 2500); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push([x, s, dirAt(x, s)]); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  for (const c of cells.values()) { const im = new THREE.InstancedMesh(g, mat, c.length); c.forEach(([x, s, r], i) => im.setMatrixAt(i, m.compose(v.set(x, net.H(x, s), -s), q.setFromAxisAngle(up, -r), one))); im.computeBoundingSphere(); im.userData.r = 2600; G.add(im); }
  for (const l of line) { const p = []; for (let i = 1; i < l.length; i++) { const [ax, as] = l[i - 1], [bx, bs] = l[i], L = Math.hypot(bx - ax, bs - as); if (L < 60 || L > 700) continue; const nx = (bs - as) / L, ns = -(bx - ax) / L, ha = net.H(ax, as), hb = net.H(bx, bs), n = 7; for (const [o, y] of [[-7, 22], [7, 22], [-9.5, 28], [9.5, 28], [0, 34]]) { let P = null; for (let t = 0; t <= n; t++) { const u = t / n, sag = L * 0.03 * 4 * u * (1 - u), Q = [ax + (bx - ax) * u + nx * o, ha + (hb - ha) * u + y - sag, -(as + (bs - as) * u + ns * o)]; if (P) p.push(...P, ...Q); P = Q; } } }
    if (!p.length) continue; const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const o = new THREE.LineSegments(b, wire); b.computeBoundingSphere(); o.userData.r = 1300; G.add(o); }
  for (const o of G.children) { const b = o.boundingSphere || o.geometry.boundingSphere; o.userData.c = b.center.clone(); o.userData.r += b.radius; } return G;
}
/** the yellow sign at the edge of a village: made when it comes near */
export function townSign(name, net, [x, s, a]) {
  const face = (exit) => { const t = canvasTex(384, 256, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#f7c600'; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 74px "Barlow Condensed", system-ui, sans-serif'; g.fillText(name, w / 2, exit ? h / 2 : 100, w - 40); if (!exit) { g.font = '600 34px "Barlow Condensed", system-ui, sans-serif'; g.fillText('Freie und Hansestadt Hamburg', w / 2, 186, w - 40); } else { g.strokeStyle = '#c1121f'; g.lineWidth = 15; g.beginPath(); g.moveTo(14, h - 14); g.lineTo(w - 14, 14); g.stroke(); } }, false); return new THREE.MeshLambertMaterial({ map: t }); };
  const G = new THREE.Group(), p = new THREE.PlaneGeometry(1.5, 1), f = new THREE.Mesh(p, face(false)), b = new THREE.Mesh(p, face(true)); f.position.set(0, 1.9, 0.03); b.position.set(0, 1.9, -0.03); b.rotation.y = Math.PI; G.add(f, b); for (const q of [-0.6, 0.6]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), new THREE.MeshLambertMaterial({ color: 0x9aa0a3 })); m.position.set(q, 1.2, 0); G.add(m); }
  G.position.set(x, net.H(x, s), -s); G.rotation.y = -a; return G;   // looks back down the road, at whoever arrives
}
