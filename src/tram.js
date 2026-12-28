// The trams of the game's Hamburg (the real ones stopped in 1978): three-part trains on fixed runs through real streets
// (tools/hamburg/extras.py lays the lines, Net.track() makes the curve). They stop at stops and red lights, wait for
// whatever stands on the rails and ring their bell. Only trains close to the car are drawn; the rest are just numbers.
import * as THREE from 'three';
import { canvasTex, clamp } from './course.js';

const CAR = 8.7, PARTS = 3, LONG = CAR * PARTS;
/** everything a car needs on one picture (side, front, roof, dark parts), so that a whole car is one mesh */
function livery(no) {
  return canvasTex(1024, 256, (g) => { { const w = 512, h = 256; g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3201f'; g.fillRect(0, h * 0.6, w, h * 0.17); g.fillStyle = '#7d1716'; g.fillRect(0, h * 0.77, w, 5); g.fillStyle = '#3a3d40'; g.fillRect(0, h * 0.93, w, h * 0.07); g.fillStyle = '#d8d0bb'; g.fillRect(0, 0, w, h * 0.08);
    g.fillStyle = '#1a2126'; g.fillRect(10, h * 0.14, w - 20, h * 0.4); for (let i = 0; i < 6; i++) { const x = 16 + i * (w - 32) / 6; const y = g.createLinearGradient(0, h * 0.15, 0, h * 0.53); y.addColorStop(0, '#6f8793'); y.addColorStop(0.5, '#2c3a42'); y.addColorStop(1, '#1c262c'); g.fillStyle = y; g.fillRect(x, h * 0.16, (w - 32) / 6 - 8, h * 0.36); }
    for (const x of [w * 0.2, w * 0.66]) { g.fillStyle = '#cfc6b0'; g.fillRect(x, h * 0.12, 66, h * 0.8); g.fillStyle = '#24313a'; g.fillRect(x + 6, h * 0.17, 25, h * 0.6); g.fillRect(x + 35, h * 0.17, 25, h * 0.6); }
    g.fillStyle = '#fff'; g.font = '800 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HAMBURG', w * 0.49, h * 0.69); }
    g.save(); g.translate(528, 48); { const w = 128, h = 160; g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3201f'; g.fillRect(0, h * 0.62, w, h * 0.2); g.fillStyle = '#17202a'; g.fillRect(8, h * 0.2, w - 16, h * 0.4); g.fillStyle = 'rgba(150,180,195,0.35)'; g.fillRect(12, h * 0.22, w - 24, h * 0.14); g.fillStyle = '#101010'; g.fillRect(16, 4, w - 32, 25); g.fillStyle = '#ffb52e'; g.font = '800 24px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(no, w / 2, 17); g.fillStyle = '#3a3d40'; g.fillRect(0, h * 0.92, w, h * 0.08); g.fillStyle = '#fff6d8'; for (const x of [22, w - 22]) { g.beginPath(); g.arc(x, h * 0.74, 9, 0, 7); g.fill(); } } g.restore();
    g.fillStyle = '#9da2a4'; g.fillRect(700, 0, 120, 256); g.fillStyle = '#26292b'; g.fillRect(850, 0, 174, 256); }, false);
}
const AREA = { side: [0, 0, 512, 256], front: [528, 48, 128, 160], roof: [720, 40, 80, 170], dark: [880, 40, 100, 170] };
function car(i) {   // part i of the train: 0 in front
  const P = [], N = [], U = [], I = []; const box = (w, h, l, y, z, sk, rx = 0) => { const g = new THREE.BoxGeometry(w, h, l); if (rx) g.rotateX(rx); g.translate(0, y, z); const b = P.length / 3, uv = g.attributes.uv; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let k = 0; k < uv.count; k++) { const a = AREA[sk[k >> 2]]; U.push((a[0] + 1 + uv.getX(k) * (a[2] - 2)) / 1024, 1 - (a[1] + 1 + (1 - uv.getY(k)) * (a[3] - 2)) / 256); } for (const k of g.index.array) I.push(b + k); };
  const all = (m) => [m, m, m, m, m, m]; box(2.4, 2.75, CAR - 0.35, 1.78, 0, ['side', 'side', 'roof', 'dark', i === PARTS - 1 ? 'front' : 'dark', i === 0 ? 'front' : 'dark']);
  box(1.9, 0.3, CAR * 0.55, 3.3, 0, all('roof')); box(2.1, 0.42, 2.2, 0.28, 0, all('dark')); if (i < PARTS - 1) box(2.1, 2.5, 0.6, 1.75, CAR / 2, all('dark'));
  if (i === 1) { box(0.07, 0.07, 1.5, 4.1, 0.05, all('dark'), 0.62); box(0.07, 0.07, 1.5, 4.95, 0.05, all('dark'), -0.62); box(1.5, 0.05, 0.12, 5.52, 0.5, all('dark')); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

export class Trams {
  constructor(city) {
    this.c = city; this.l = []; this.near = []; this.pool = []; this.bell = 0; const N = city.net; this.tr = N.trams.map((_, i) => N.track(i));
    this.tr.forEach((T, line) => { const n = Math.round(T.len / 850); for (let i = 0; i < n; i++) this.l.push({ line, T, d: (i + 0.3) / n * T.len, v: 8, wait: 0, i: 0, sec: null, no: T.no, stop: -1 }); });
  }
  /** a new start at (x, s): no train within sight of the bumper */
  clear(x, s) { const o = {}; for (const t of this.l) { this._hide(t); t.hold = 0; for (let k = 0; k < 6 && Math.hypot(this._at(t.T, t.d - LONG / 2, o).x - x, o.s - s) < 75; k++) t.d = (t.d + 60) % t.T.len; } this.near.length = 0; }
  _hide(t) { if (t.mesh) { this.c.group.remove(t.mesh); this.pool.push(t.mesh); t.mesh = null; t.sec = null; } }
  _model(no) {
    const k = this.pool.findIndex((m) => m.userData.no === no); if (k >= 0) return this.pool.splice(k, 1)[0];
    this.mat = this.mat || {}; this.geo = this.geo || [...Array(PARTS)].map((_, i) => car(i)); const m = this.mat[no] || (this.mat[no] = new THREE.MeshStandardMaterial({ map: livery(no), roughness: 0.5, metalness: 0.1 }));
    const G = new THREE.Group(); G.userData.no = no; for (const g of this.geo) { const q = new THREE.Mesh(g, m); q.castShadow = true; G.add(q); } return G;
  }
  /** place at distance d on the line */
  _at(T, d, o, hint = 0) { d = ((d % T.len) + T.len) % T.len; let i = hint; if (i >= T.n || T.D[i] > d || T.D[Math.min(T.n, i + 40)] < d) { let a = 0, b = T.n; while (b - a > 1) { const m = a + b >> 1; if (T.D[m] <= d) a = m; else b = m; } i = a; } else while (i < T.n - 1 && T.D[i + 1] <= d) i++; const j = (i + 1) % T.n, l = T.D[i + 1] - T.D[i] || 1, u = (d - T.D[i]) / l; o.i = i; o.x = T.X[i] + (T.X[j] - T.X[i]) * u; o.s = T.S[i] + (T.S[j] - T.S[i]) * u; o.h = T.Y[i] + (T.Y[j] - T.Y[i]) * u; return o; }
  update(dt, veh, cars) {
    const N = this.c.net, o = this._o || (this._o = {}), q = this._q || (this._q = {}); this.near.length = 0; this.bell = Math.max(0, this.bell - dt); let ring = false;
    for (const t of this.l) {
      const T = t.T; this._at(T, t.d, o, t.i); t.i = o.i; const x = o.x, s = o.s, dist = Math.hypot(x - veh.x, s - veh.s), close = dist < 420; let vt = 13.5;
      // the next stop, and the bends ahead
      { let k = -1, g = 1e9; for (let i = 0; i < T.stops.length; i++) { const a = (T.stops[i].d - t.d + T.len) % T.len; if (a < g && i !== t.stop) { g = a; k = i; } } if (g < 90) vt = Math.min(vt, Math.sqrt(2 * 1.1 * Math.max(0, g - 0.3))); if (g < 0.9) { t.stop = k; t.wait = 9 + (k * 7 % 5); } }
      if (t.wait > 0) { t.wait -= dt; vt = 0; }
      if (close) {
        const a0 = Math.atan2(T.X[(o.i + 1) % T.n] - T.X[o.i], T.S[(o.i + 1) % T.n] - T.S[o.i]); this._at(T, t.d + 9 + t.v, q, o.i); const j = q.i; let b = Math.atan2(T.X[(j + 1) % T.n] - T.X[j], T.S[(j + 1) % T.n] - T.S[j]) - a0; b = Math.abs(b - Math.round(b / 6.28318) * 6.28318); if (b > 0.25) vt = Math.min(vt, Math.max(4, 11 - b * 6)); if (t.sec) { let c = t.sec[0].psi - t.sec[PARTS - 1].psi; c = Math.abs(c - Math.round(c / 6.28318) * 6.28318); if (c > 0.3) vt = Math.min(vt, 5); }
        for (const [d, n, e] of T.lights) { const g = (d - t.d + T.len) % T.len; if (g < 60 && g > 0.2) { const ph = this.c.phase(n, e); if (ph >= 2 || (ph === 1 && g > t.v * t.v / 3)) vt = Math.min(vt, Math.sqrt(2 * 1.3 * Math.max(0, g - 1.2))); } }
        // anything on the rails
        for (let g = 1.5; g < 10 + t.v * t.v / 2.6; g += 2.2) { this._at(T, t.d + g, q, o.i); const y = q.h; const on = (c, L) => Math.abs(c.x - q.x) < 6 && Math.abs(c.s - q.s) < 6 && hitBox(c, q.x, q.s, L); let hit = Math.abs((this.c.y || 0) - y) < 2 && on(veh, veh.L); if (!hit) for (const c of cars) if (Math.abs(c.h - N.H(c.x, c.s) - y) < 2 && on(c, c.L)) { hit = true; break; } if (hit) { vt = Math.min(vt, Math.sqrt(2 * 2 * Math.max(0, g - 2.4))); if (dist < 90 && t.v > 1 && g < 14) ring = true; break; } }
      }
      for (const u of this.l) if (u !== t && u.line === t.line) { const g = (u.d - t.d + T.len) % T.len; if (g < 90) vt = Math.min(vt, Math.sqrt(2 * Math.max(0, g - LONG - 9))); }
      t.v += clamp(vt - t.v, -2.6 * dt, 1.1 * dt); if (t.v < 0.02) t.v = 0; if (t.hold > 0) { t.hold -= dt; t.v = 0; } t.d = (t.d + t.v * dt) % T.len; if (t.stop >= 0 && t.wait <= 0) { const g = (t.d - T.stops[t.stop].d + T.len) % T.len; if (g > 30 && g < T.len / 2) t.stop = -1; }
      if (dist > 460) { this._hide(t); continue; } if (dist > 420 && !t.mesh) continue;
      if (!t.mesh) { t.mesh = this._model(t.no); this.c.group.add(t.mesh); t.sec = [...Array(PARTS)].map((_, k) => ({ kind: 'tram', x: 0, s: 0, psi: 0, h: 0, L: CAR - 0.3, W: 2.4, m: 38000, I: 4e5, vx: 0, vs: 0, r: 0, v: 0, t, mesh: t.mesh.children[k] })); }
      this.near.push(t); for (let k = 0; k < PARTS; k++) { const c = t.sec[k], f = this._at(T, t.d - k * CAR - 1.5, o, Math.max(0, t.i - 40)), fx = f.x, fs = f.s, fh = f.h, r = this._at(T, t.d - (k + 1) * CAR + 1.5, q, Math.max(0, t.i - 60)); c.x = (fx + r.x) / 2; c.s = (fs + r.s) / 2; c.psi = Math.atan2(fx - r.x, fs - r.s); const ha = fh + N.H(fx, fs), hb = r.h + N.H(r.x, r.s); c.h = (ha + hb) / 2; c.v = t.v; c.vx = Math.sin(c.psi) * t.v; c.vs = Math.cos(c.psi) * t.v; c.r = 0; const g = c.mesh; g.position.set(c.x, c.h, -c.s); g.rotation.order = 'YXZ'; g.rotation.y = -c.psi; g.rotation.x = Math.atan2(ha - hb, CAR - 3); }
    }
    if (ring && this.bell <= 0) { this.bell = 2.4; return true; } return false;
  }
}
function hitBox(c, x, s, L) { const dx = x - c.x, ds = s - c.s, sn = Math.sin(c.psi), cs = Math.cos(c.psi); return Math.abs(dx * sn + ds * cs) < L / 2 + 1 && Math.abs(dx * cs - ds * sn) < (c.W || 1.9) / 2 + 1.15; }
