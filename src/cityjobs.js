// Work in Hamburg, from the depot to the door: the taxi (start at the company, drive to the caller, take them where
// they want to go), the courier (load at the depot, deliver round the city) and the sights to find in free driving.
// The sat-nav lives here too: the way over the real streets, the next turn and the line on the road.
import * as THREE from 'three';
import { person, beamOnly, FARES, MOB_FARE } from './modes.js';
import { clamp } from './course.js';

const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
export const BASES = { taxi: [1420, -330, 'TAXI-ZENTRALE', 'Hammerbrook'], courier: [5830, -1700, 'KURIER-DEPOT', 'Billbrook'], '': [-1390, -455, '', 'Landungsbrücken'] };
/** other places to begin a free drive: the same world, another corner of it */
export const PLACES = { a7: [-4600, -10900], hills: [-4706, -11181], dyke: [7215, -12103], port: [-4149, -2694] };
export const startAt = (variant, sub) => (!variant && PLACES[sub]) || BASES[BASES[variant] ? variant : ''];
// sights: places in the city a passenger would name (game map metres, from the real coordinates)
export const SIGHTS = [['Rathaus', 95, 75], ['St. Michaelis', -800, -270], ['Elbphilharmonie', -430, -960], ['Landungsbrücken', -1450, -480], ['Hauptbahnhof', 1090, 330], ['Chilehaus', 640, -170], ['Speicherstadt', 80, -620], ['St. Nikolai', -40, -350], ['Reeperbahn', -2050, -80], ['Fernsehturm', -980, 1400], ['Schanzenviertel', -1990, 1400], ['Altonaer Rathaus', -3700, -500], ['Fischmarkt', -2500, -620], ['Planetarium', 1080, 5080], ['Köhlbrandbrücke', -3000, -3150], ['Museum der Arbeit', 3560, 3900], ['Wandsbek Markt', 5150, 2450], ['Alsterdorf', 800, 5000]];
const OUT = [['Bergedorf', 15522, -7172], ['Curslack', 15680, -11257], ['Neuengamme', 15482, -12498], ['Ochsenwerder', 9300, -10000], ['Moorfleet', 7600, -4300], ['Harburg', -900, -10200], ['Wilhelmsburg', 700, -5900]];
const PARCELS = ['a wedding cake', 'spare parts', 'fresh fish', 'a cello', 'blood samples', 'flowers', 'a chandelier', 'film reels', 'old wine', 'a parrot (alive)'];

/** the way to a place: follows the car along it, plans again when it leaves it */
export class Nav {
  constructor(city) { this.c = city; this.route = null; this.t = 0; this.left = 0; this.turn = null; this.mesh = null; }
  to(x, s) { this.x = x; this.s = s; this.route = null; this.t = 0; this.plan(); }
  stop() { this.route = null; this.x = undefined; if (this.mesh) this.mesh.visible = false; }
  plan() { this.route = this.c.route(this.x, this.s); this.i = 0; this.t = 1.5; this._turns(); this._measure(); }
  /** every corner of the route, judged over 30 m, so that one made of several small kinks counts too */
  _turns() {
    const R = this.route, N = this.c.net; this.corners = []; if (!R) return; const at = [0]; for (const { e } of R) at.push(at[at.length - 1] + e.len);
    const head = (d, k) => { while (k < R.length - 1 && d > at[k + 1]) k++; while (k > 0 && d < at[k]) k--; const { e, dir } = R[k], q = clamp(d - at[k], 0, e.len), o = N.at(e, dir > 0 ? q : e.len - q); return Math.atan2(o.tx * dir, o.ts * dir); };
    for (let k = 0; k < R.length - 1; k++) { const { e, dir } = R[k], d = at[k + 1]; if (N.deg(dir > 0 ? e.b : e.a) < 3) continue; const a = wrap(head(d + 17, k) - head(d - 13, k)), l = this.corners[this.corners.length - 1]; if (Math.abs(a) < 0.55) continue; if (l && d - l.d < 28) { if (Math.abs(a) > Math.abs(l.a)) l.a = a; l.k = k; l.name = R[k + 1].e.name || l.name; continue; } this.corners.push({ d, k, a, name: R[k + 1].e.name }); }
    this.at = at;
  }
  _measure() {
    const R = this.route, L = this.c.loc, N = this.c.net; if (!R) { this.left = Math.hypot(this.x - this.c.px, this.s - this.c.ps) * 1.3; this.turn = null; return; }
    let d = 0; this.turn = null; for (let k = this.i; k < R.length; k++) { const { e, dir } = R[k], first = k === this.i && L.e === e, last = k === R.length - 1, a = first ? (dir > 0 ? L.d : e.len - L.d) : 0, b = last ? (dir > 0 ? R.end.d : e.len - R.end.d) : e.len; d += Math.max(0, b - a); }
    { const f = R[this.i], here = this.at[this.i] + (L.e === f.e ? (f.dir > 0 ? L.d : f.e.len - L.d) : 0), q = this.corners.find((c) => c.d > here - 4 && c.k >= this.i); if (q) this.turn = { d: Math.max(0, q.d - here), side: Math.abs(q.a) > 2.6 ? 'U' : q.a > 0 ? 'R' : 'L', name: q.name }; }
    this.left = d; this.wrong = R[this.i].e === L.e && !L.e.one && R[this.i].dir !== L.dir;
  }
  update(dt) {
    if (this.x === undefined) return; this.t -= dt; const L = this.c.loc, R = this.route; if (!R) { if (this.t <= 0) this.plan(); return; }
    if ((this.mt = (this.mt || 0) - dt) > 0) return; this.mt = 0.2; let k = -1; for (let j = this.i; j < Math.min(R.length, this.i + 8); j++) if (R[j].e === L.e) { k = j; break; }
    if (k >= 0) { this.i = k; this.lost = 0; } else { this.lost = (this.lost || 0) + 0.2; if (this.lost > 0.8 && this.t <= 0) { this.lost = 0; this.plan(); } } this._measure(); this._line();
  }
  _line() {   // a blue band on the road for the next 350 m
    if (!this.mesh) { const g = new THREE.BufferGeometry(); this.pos = new Float32Array(160 * 2 * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); const ix = []; for (let i = 0; i < 159; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2f8cff, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; }
    if (this.mesh.parent !== this.c.group) this.c.group.add(this.mesh); const N = this.c.net, R = this.route, L = this.c.loc, P = []; if (!R) { this.mesh.visible = false; return; } let sum = 0;
    for (let k = this.i; k < R.length && sum < 350; k++) { const { e, dir } = R[k], a = k === this.i && L.e === e ? (dir > 0 ? L.d : e.len - L.d) + 6 : 0, b = k === R.length - 1 ? (dir > 0 ? R.end.d : e.len - R.end.d) : e.len; const lat = this.c._lane(e, dir, Math.max(0, e.lanes - 1)); for (let d = a; d < b && sum < 350; d += 4) { const o = N.at(e, dir > 0 ? d : e.len - d); if ((k > this.i && d < 3) || (k < R.length - 1 && b - d < 3 && b > 8)) { sum += 4; continue; } { const x = o.x + o.ts * dir * lat, s = o.s - o.tx * dir * lat; P.push([x, s, o.h + N.H(x, s)]); } sum += 4; } }
    const n = Math.min(160, P.length); this.mesh.visible = n > 1; if (n < 2) return; for (let i = 0; i < n; i++) { const p = P[i], q = P[Math.min(n - 1, i + 1)], r = P[Math.max(0, i - 1)], dx = q[0] - r[0], ds = q[1] - r[1], m = Math.hypot(dx, ds) || 1, w = 0.42; this.pos.set([p[0] - ds / m * w, p[2] + 0.05, -(p[1] + dx / m * w), p[0] + ds / m * w, p[2] + 0.05, -(p[1] - dx / m * w)], i * 6); } this.mesh.geometry.setDrawRange(0, (n - 1) * 6); this.mesh.geometry.attributes.position.needsUpdate = true;
  }
  /** "left in 200 m · Mönckebergstraße" */
  text() { if (this.wrong && this.left > 60) return '⟲ turn round when you can'; const q = this.turn; if (!q) return ''; const d = q.d > 950 ? (q.d / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(q.d / 10) * 10) + ' m'; return `${{ L: '↰', R: '↱', U: '⟲' }[q.side]} ${d}${q.name ? ' · ' + q.name : ''}`; }
}

export class CityJobs {
  constructor() { this.msgs = []; this.objs = []; this.kind = ''; this.state = 'off'; this.fares = 0; this.drops = 0; }
  reset(city, kind, mob = false, found = []) { this._clear(); this.nav?.stop(); this.C = city; this.kind = kind; this.mob = mob; this.found = found; this.msgs.length = 0; this.fares = this.drops = this.earned = 0; this.clock = 720; this.state = city ? 'start' : 'off'; this.wait = 0; this.comfort = 100; this.fare = null; this.nav = city ? new Nav(city) : null; this.target = null; this.load = null; this.t = 0; if (city && BASES[kind]?.[2]) this._sign(); }
  _clear() { for (const o of this.objs) o.parent?.remove(o); this.objs.length = 0; }
  _sign() {   // the company's board at the kerb, where the day starts
    const C = this.C, [x, s, name, where] = BASES[this.kind], p = C.place(x, s), e = C.net.edges[p.i], c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.fillStyle = this.kind === 'taxi' ? '#f2d21b' : '#d9481c'; g.fillRect(0, 0, 512, 160); g.fillStyle = this.kind === 'taxi' ? '#161616' : '#fff'; g.textAlign = 'center'; g.font = '800 58px system-ui, sans-serif'; g.fillText(name, 256, 78, 480); g.font = '600 34px system-ui, sans-serif'; g.fillText(where + ' · 24 h', 256, 128, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const G = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(6, 1.9, 0.25), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.35 })); b.position.y = 4.4; G.add(b); for (const q of [-2.6, 2.6]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), C.M.pole); m.position.set(q, 1.8, 0); G.add(m); }
    const lat = e.w / 2 - (e.one ? 0 : e.w / 4) + 2.6, d = 24, sn = Math.sin(p.psi), cs = Math.cos(p.psi); G.position.set(p.x + sn * d + cs * lat, p.h + C.net.H(p.x + sn * d + cs * lat, p.s + cs * d - sn * lat), -(p.s + cs * d - sn * lat)); G.rotation.y = -p.psi; C.group.add(G); this.objs.push(G);
  }
  /** a stopping place at the kerb of a street the caller could live in, `lo`..`hi` metres from (x, s) */
  _spot(x, s, lo, hi, town = true) {
    const N = this.C.net; let best = null; for (let k = 0; k < 400; k++) { const e = N.edges[Math.random() * N.edges.length | 0]; if (e.cls < 2 || e.link || e.up || e.len < 45 || e.urban !== town) continue; const o = N.at(e, e.len * (0.35 + Math.random() * 0.3)), d = Math.hypot(o.x - x, o.s - s); if (d < lo || d > hi) { if (!best || Math.abs(d - hi) < best.off) best = { off: Math.abs(d - hi), e, o: { ...o } }; continue; } return this._kerb(e, o); } return best ? this._kerb(best.e, best.o) : null;
  }
  /** the same, but judged by the real way there: the best of a few tries, nearest to `want` metres of driving, and no U-turn at the start */
  _drive(want, lo, hi, town = true) { const C = this.C; let best = null; for (let k = 0; k < 5; k++) { const p = this._spot(C.px, C.ps, lo, hi, town); if (!p) continue; const r = C.route(p.x, p.s), d = C.span(r) + (r && r[0].dir !== C.loc.dir ? 1500 : 0), off = Math.abs(d - want); if (!best || off < best.off) best = { off, p }; if (off < want * 0.35) break; } return best.p; }
  _kerb(e, o) { const sd = e.one || Math.random() < 0.5 ? 1 : -1, lat = sd * (e.w / 2 + 0.9); return { x: o.x + o.ts * lat, s: o.s - o.tx * lat, h: o.h, name: e.name, psi: Math.atan2(o.tx, o.ts) }; }
  _near(x, s, name) { const p = this.C.place(x, s), e = this.C.net.edges[p.i], lat = e.w / 2 + 0.9 - (e.one ? 0 : e.w / 4); return { x: p.x + Math.cos(p.psi) * lat, s: p.s - Math.sin(p.psi) * lat, h: p.h, name, psi: p.psi }; }
  _put(obj, p) { obj.position.set(p.x, p.h + this.C.net.H(p.x, p.s) + (p.h > 0.05 ? 0 : 0.12), -p.s); obj.rotation.y = -p.psi - Math.PI / 2; this.C.group.add(obj); this.objs.push(obj); this.target = p; this.nav.to(p.x, p.s); this.len = Math.max(200, this.nav.left); }
  _quarter(p) { let b = 1e9, n = ''; for (const [nm, x, s] of this.C.head.places) { const d = Math.hypot(x - p.x, s - p.s); if (d < b) { b = d; n = nm; } } return n; }
  _call() {   // the switchboard rings: most calls come from town, now and then someone waits in a village
    const C = this.C, out = C.loc.e && !C.loc.e.urban, r = Math.random(), f = FARES[(Math.random() * FARES.length) | 0]; this._clear(); this.fare = this.mob ? MOB_FARE : f; const p = r < 0.93 ? this._drive(this.fares ? 1000 : 1300, 350, this.fares ? 1000 : 1200) : this._spot(C.px, C.ps, 1200, 5000, false); const o = person(false); this._put(o, p); this.state = 'seek'; this.wait = 0; void out;
    this.msgs.push({ title: `CALL · ${this.fare.kind}`, sub: `${p.name || this._quarter(p)} · ${this._quarter(p)}`, kind: '' });
  }
  _ride() {
    const C = this.C, r = Math.random(); let p; if (r < 0.55) { const l = SIGHTS.filter(([, x, s]) => { const d = Math.hypot(x - C.px, s - C.ps); return d > 700 && d < 2900; }), q = l[(Math.random() * l.length) | 0]; if (q) p = this._near(q[1], q[2], q[0]); } if (!p && r > 0.93) { const l = OUT.slice().sort((a, b) => Math.hypot(a[1] - C.px, a[2] - C.ps) - Math.hypot(b[1] - C.px, b[2] - C.ps)), q = l[(Math.random() * 2) | 0]; p = this._near(q[1], q[2], q[0]); } if (!p) { p = this._drive(2200, 900, 2400); p.name = `${p.name || ''}${p.name ? ', ' : ''}${this._quarter(p)}`; }
    this._clear(); this._put(beamOnly(), p); this.t = 0; this.bumped = false; this.comfort = 100; this.lastV = 0; this.allowed = (this.len / 9.5 + 25) * this.fare.time; this.state = 'ride'; this.msgs.push({ title: `TO ${p.name.toUpperCase()}`, sub: `${this.fare.sub} · ${(this.len / 1000).toFixed(1)} km`, kind: 'good' });
  }
  hit(dv) { if (dv < 1) return; if (this.kind === 'courier') { if (this.load) { this.load.ok = Math.max(0, this.load.ok - Math.min(45, dv * 7)); } return; } if (this.state !== 'ride') return; this.bumped = true; const k = this.fare.comfort; if (k < 0) return; this.comfort = Math.max(0, this.comfort - Math.min(40, dv * 6) * k); if (dv > 3) this.msgs.push({ title: 'HEY!', sub: 'the passenger is not amused', kind: 'bad' }); }
  get active() { return this.kind !== ''; }
  /** courier: three parcels, loaded at the depot, each with its own address */
  _tour() { const C = this.C; this.stops = []; let x = C.px, s = C.ps; for (let i = 0; i < 3; i++) { const p = i === 0 ? this._drive(2400, 1200, 2400) : i === 1 ? this._spot(x, s, 1200, 3200) : this._near(...SIGHTS[(Math.random() * 8) | 0].slice(1), ''); this.stops.push({ p, what: PARCELS[(Math.random() * PARCELS.length) | 0], ok: 100 }); x = p.x; s = p.s; } this.state = 'load'; this.wait = 0; }
  _nextStop() { this._clear(); this.load = this.stops.shift(); if (!this.load) { this.state = 'done'; this.nav.stop(); return; } this._put(beamOnly(), this.load.p); this.allowed = this.len / 9.5 + 30; this.t = 0; this.state = 'carry'; this.msgs.push({ title: `PARCEL ${3 - this.stops.length}/3`, sub: `${this.load.what} · ${this.load.p.name || this._quarter(this.load.p)}`, kind: '' }); }
  update(dt, veh) {
    const C = this.C; if (!C || this.state === 'off') return null; this.nav.update(dt); const kmh = veh.speed * 3.6; for (const o of this.objs) { const a = o.userData.arm; if (a) a.rotation.z = Math.PI * 0.75 + Math.sin(performance.now() / 180) * 0.35; }
    if (!this.kind) {   // free driving: finding the sights
      if ((this.t -= dt) <= 0) { this.t = 0.5; for (const [n, x, s] of SIGHTS) if (!this.found.includes(n) && Math.hypot(x - veh.x, s - veh.s) < 130) { this.found.push(n); this.msgs.push({ title: n.toUpperCase(), sub: `sight ${this.found.length}/${SIGHTS.length} found · +500`, kind: 'good', pts: 500, found: this.found }); } } return null;
    }
    const at = this.target ? Math.hypot(this.target.x - veh.x, this.target.s - veh.s) : 1e9, stop = at < 11 && kmh < 5; const go = this.nav.text(), km = (d) => (d < 950 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km');
    if (this.kind === 'taxi') {
      this.clock -= dt; const clk = `⏱ ${Math.floor(Math.max(0, this.clock) / 60)}:${String(Math.floor(Math.max(0, this.clock) % 60)).padStart(2, '0')}`;
      if (this.state === 'start') { this.wait += dt; if (this.wait > 2.5) this._call(); return { title: 'TAXI-ZENTRALE', sub: `on duty · ${clk}`, bar: 0, kind: '' }; }
      if (this.state === 'pause') { this.wait += dt; if (this.wait > 3) this._call(); return { title: `TAXI · ${this.earned.toLocaleString('en')}`, sub: `${this.fares} fares · ${clk}`, bar: 0, kind: '' }; }
      if (this.state === 'seek') { if (stop) { this.wait += dt; if (this.wait > 1.2) this._ride(); } else this.wait = 0; return { title: `PICK UP · ${this.fare.kind}`, sub: at < 25 ? 'stop next to them' : `${km(this.nav.left)} · ${go || clk}`, bar: clamp(1 - this.nav.left / this.len, 0, 1), kind: '' }; }
      this.t += dt; const brake = (this.lastV - veh.speed) / Math.max(dt, 1e-3); this.lastV = veh.speed; const k = Math.max(0, this.fare.comfort), slide = Math.abs(veh.w) > 2.2 && veh.speed > 8; if (brake > 8 || slide || Math.abs(veh.ay || 0) > 7.5) this.comfort = Math.max(0, this.comfort - dt * 9 * k); if (this.fare.comfort < 0 && (slide || kmh > 100)) this.comfort = Math.min(100, this.comfort + dt * 6);
      if (stop) { this.wait += dt; if (this.wait > 0.8) this._drop(); } else this.wait = 0; const left = Math.ceil(this.allowed - this.t);
      return { title: at < 25 ? 'STOP HERE' : `${this.target.name} · ${km(this.nav.left)}`, sub: `${go ? go + ' · ' : ''}${left >= 0 ? left + ' s' : 'late'} · 🙂 ${Math.round(this.comfort)}%`, bar: clamp(1 - this.nav.left / this.len, 0, 1), kind: this.comfort < 40 || left < 0 ? 'bad' : 'good' };
    }
    if (this.state === 'start') this._tour();
    if (this.state === 'load') { this.wait += dt; if (this.wait > 4) this._nextStop(); return { title: 'KURIER-DEPOT', sub: 'loading three parcels', bar: this.wait / 4, kind: '' }; }
    if (this.state === 'done') return { title: 'ALL DELIVERED', sub: `${this.earned.toLocaleString('en')} earned`, bar: 1, kind: 'good' };
    this.t += dt; if (stop) { this.wait += dt; if (this.wait > 1) { this.wait = 0; const l = this.load, q = clamp(1 - this.t / this.allowed, -0.4, 0.5), base = 500 + this.len * 0.7, pts = Math.max(60, Math.round(base * (0.35 + 0.65 * l.ok / 100) * (1 + q))); this.earned += pts; this.drops++; this.msgs.push({ title: l.ok > 80 ? 'DELIVERED' : l.ok > 30 ? 'DELIVERED · DENTED' : 'DELIVERED IN PIECES', sub: `+${pts}`, kind: l.ok > 30 ? 'good' : 'bad', pts, stat: 'drops' }); this._nextStop(); } } else this.wait = 0;
    if (this.state === 'done') { this.msgs.push({ title: 'TOUR COMPLETE', sub: 'every parcel is at its door', kind: 'good', finish: true }); return null; }
    const left = Math.ceil(this.allowed - this.t); return { title: at < 25 ? 'STOP HERE' : `${this.load.what} · ${km(this.nav.left)}`, sub: `${go ? go + ' · ' : ''}${left >= 0 ? left + ' s' : 'late'} · 📦 ${Math.round(this.load.ok)}%`, bar: clamp(1 - this.nav.left / this.len, 0, 1), kind: left < 0 || this.load.ok < 40 ? 'bad' : 'good' };
  }
  _drop() { const L = this.len, quick = clamp(1 - this.t / this.allowed, -0.5, 0.6), base = 250 + L * 0.9, pay = this.fare.pay, fare = Math.round(base * pay), tB = Math.round(Math.max(0, quick) * base * 0.8 * pay), tip = Math.round(this.comfort / 100 * base * 0.5 * pay), late = quick < 0 ? Math.round(-quick * base * 0.4) : 0, pts = Math.max(50, fare + tB + tip - late); this.fares++; this.earned += pts; this.clock += 120; this.msgs.push({ title: pts > base * 1.6 ? 'GREAT RIDE!' : 'FARE PAID', sub: `+${pts}${tB ? ` · fast +${tB}` : late ? ` · late −${late}` : ''} · tip +${tip}`, kind: 'good', pts, stat: 'fares', clean: !this.bumped }); this._clear(); this.target = null; this.nav.stop(); this.state = 'pause'; this.wait = 0; }
}
