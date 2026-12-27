// Career extras: a boss in every club's region who races you one-on-one on the Landstraße for his car,
// sponsors who pay a bonus when a run meets their goal, and a weekly board per career event.
// All names are fictional. The boards are local: the other names are AI rivals, not other players.
import { sat, resolve } from './physics.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const DUEL_M = 3000;
// the bosses: where they wait on the map, what they drive (and you win), how good they are
export const BOSSES = [
  { id: 'kiel', city: 'Kiel', lon: 10.13, lat: 54.32, club: 'nord', name: 'Der Kapitän', car: 'm5b', col: 0x111318, skill: 0.78, need: 6, pay: 2500 },
  { id: 'dus', city: 'Düsseldorf', lon: 6.78, lat: 51.23, club: 'rhein', name: 'Fräulein Turbo', car: 'rs6', col: 0x1f8cff, skill: 0.84, need: 10, pay: 3000 },
  { id: 'md', city: 'Magdeburg', lon: 11.63, lat: 52.13, club: 'elbe', name: 'Der Baron', car: 'gtb', col: 0x18b06a, skill: 0.9, need: 14, pay: 3500 },
  { id: 'bgd', city: 'Berchtesgaden', lon: 13.0, lat: 47.63, club: 'alpen', name: 'Die Gämse', car: 'gt3', col: 0xff7a1a, skill: 0.96, need: 20, pay: 4500 },
];

/** a one-on-one race on the country road: first to 3 km */
export class Duel {
  constructor() { this.msgs = []; this.boss = null; this.car = null; }
  reset(C, boss, factory, veh) {
    this.clear(); this.C = C; this.boss = boss; this.msgs.length = 0; this.done = false; this.count = 3.2; this.time = 0;
    const mesh = factory.create(boss.car); mesh.userData.paint?.color.setHex(boss.col); mesh.rotation.order = 'YXZ'; C.group.add(mesh);
    const d0 = C.loc.along; this.d0 = d0;
    this.car = { mesh, d: d0 + 1, lat: -2.2, v: 0, x: 0, s: 0, psi: 0, vx: 0, vs: 0, r: 0, L: mesh.userData.L || 4.6, W: mesh.userData.W || 1.9, m: 1600, I: 9000 };
    this.vmax = Math.min(62, (veh?.spec?.vmax ?? 250) / 3.6 * 0.93) * (0.9 + boss.skill * 0.1);   // twisty roads: about 223 km/h at most, less in a slow car
    this.acc = Math.min(7.5, 27.8 / (veh?.spec?.zeroTo100 ?? 4) * 1.15);   // pulls like the player's car
    veh && (this._veh = veh);
  }
  clear() { if (this.car) { this.car.mesh.parent?.remove(this.car.mesh); this.car = null; } }
  update(dt, veh) {
    if (this.done || !this.car) return null;
    const C = this.C, P = C.path, b = this.car, me = C.loc.along - this.d0, him = b.d - this.d0;
    if (this.count > 0) { const was = Math.ceil(this.count); this.count -= dt; if (Math.ceil(this.count) !== was && this.count > 0) this.msgs.push({ title: String(Math.ceil(this.count)), sub: '', kind: '', beep: true });
      if (this.count <= 0) this.msgs.push({ title: 'GO!', sub: `${this.boss.name} · first to 3 km`, kind: 'good', beep: true }); }
    else {
      this.time += dt;
      // corner speed from the bends ahead, a little rubber band so it stays a race
      let k = 0; for (let q = 0; q <= 90; q += 6) k = Math.max(k, Math.abs(P.K[C._idx(b.d + q)]));
      let vt = Math.min(this.vmax, Math.sqrt(19 * this.boss.skill / Math.max(k, 1e-4)));
      vt *= 1 + clamp((me - him) / 150, -0.12, 0.1);
      b.v += clamp(vt - b.v, -11 * dt, this.acc * this.boss.skill * dt); b.d += b.v * dt;
      // the inside of the bend, but out of the player's way when he is alongside
      const kk = P.K[C._idx(b.d + 12)], want = clamp(-Math.sign(kk) * Math.min(1.6, Math.abs(kk) * 260), -1.8, 1.8);
      b.lat += (want - b.lat) * Math.min(1, dt * 1.2);
    }
    const p = C._pt(b.d, b.lat), m = b.mesh, px = p.x, ps = p.s;
    if (dt > 0) { b.vx = (px - b.x) / dt; b.vs = (ps - b.s) / dt; }
    b.x = px; b.s = ps; b.psi = p.head; m.position.set(p.x, p.y, p.z); m.rotation.y = -p.head;
    const u = m.userData; if (u.wheels) for (const w of u.wheels) w.rotation.z -= b.v * dt / (u.wheelR || 0.33);
    if (Math.abs(b.x - veh.x) < 6 && Math.abs(b.s - veh.s) < 6) { const hit = sat(veh, b); if (hit) { resolve(veh, b, hit, 0.15, 0.3); b.v *= 0.9; } }
    if (me >= DUEL_M || him >= DUEL_M) {
      this.done = true; const win = me >= DUEL_M && me >= him;
      this.msgs.push({ title: win ? `YOU BEAT ${this.boss.name.toUpperCase()}!` : `${this.boss.name.toUpperCase()} WINS`, sub: win ? 'His car is yours' : `${Math.round(him - me)} m ahead at the line`, kind: win ? 'good' : 'bad', finish: true, win });
      return null;
    }
    const gap = me - him;
    return { title: this.count > 0 ? `DUEL · ${Math.ceil(this.count)}` : `DUEL · ${gap >= 0 ? 'LEADING' : 'BEHIND'} ${Math.abs(Math.round(gap))} m`, sub: `${this.boss.name} · ${(Math.max(0, me) / 1000).toFixed(1)}/${DUEL_M / 1000} km`, bar: clamp(me / DUEL_M, 0, 1), kind: gap >= 0 ? 'race' : 'warn' };
  }
  dot() { return this.car ? { x: this.car.x, s: this.car.s } : null; }
}

// sponsors: sign with one; each run that meets the goal pays, and the next goal is a bit harder
export const SPONSORS = [
  { id: 'blitz', name: 'BLITZWERK ENERGY', hex: '#ffd60a', what: 'near misses', goal: (lv) => ({ key: 'near', n: 4 + lv * 2, text: `${4 + lv * 2} near misses in one run` }), pay: (lv) => 600 + lv * 300 },
  { id: 'kalten', name: 'KALTENBACH REIFEN', hex: '#ff5a4f', what: 'drifting', goal: (lv) => ({ key: 'driftBest', n: 1500 + lv * 1200, text: `a single drift of ${(1500 + lv * 1200).toLocaleString('en')}` }), pay: (lv) => 700 + lv * 300 },
  { id: 'nordstern', name: 'NORDSTERN ÖL', hex: '#3ad0ff', what: 'distance', goal: (lv) => ({ key: 'km', n: 5 + lv * 3, text: `${5 + lv * 3} km in one run` }), pay: (lv) => 500 + lv * 250 },
  { id: 'falke', name: 'FALKE VERSICHERUNG', hex: '#4ade80', what: 'clean driving', goal: (lv) => ({ key: 'clean', n: 4000 + lv * 4000, text: `${(4000 + lv * 4000).toLocaleString('en')} points with under 10% damage` }), pay: (lv) => 800 + lv * 350 },
];
export const sponsorOf = (id) => SPONSORS.find((s) => s.id === id) || null;
/** did this run meet the sponsor's goal? stats: { near, driftBest, km, score, damage } */
export function sponsorMet(sp, lv, st) {
  const g = sp.goal(lv);
  if (g.key === 'clean') return st.score >= g.n && st.damage < 10;
  return (st[g.key] || 0) >= g.n;
}

// the weekly board of a career event: your best this week among AI rivals (seeded from the week and event)
const NAMES = ['K. Brandt', 'S. Yilmaz', 'J. Weber', 'M. Rossi', 'L. Novak', 'A. Becker', 'T. Hoffmann', 'E. Schulz', 'R. Wagner', 'N. Klein', 'P. Kowalski', 'H. Fischer'];
export const weekNo = () => Math.floor(Date.now() / 6048e5);
export function weeklyBoard(ev, mine) {
  let a = (weekNo() * 7919 + ev.id.charCodeAt(0) * 131 + (ev.id.charCodeAt(1) || 0)) >>> 0; const R = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const pos = ev.mode === 'track' || ev.variant === 'duel', rows = [];
  for (let k = 0; k < 6; k++) { const f = 0.75 + R() * 0.9; rows.push({ name: NAMES[(R() * NAMES.length) | 0], v: pos ? 0 : Math.round(ev.goal * f / 10) * 10 }); }
  if (pos) return null;
  if (mine) rows.push({ name: 'YOU', v: Math.round(mine), me: true });
  const seen = new Set(); return rows.filter((r) => (seen.has(r.name) ? false : seen.add(r.name))).sort((x, y) => y.v - x.v).slice(0, 7);
}
