// Street racing: night sprints on the Landstraße against a pack of rivals, highway battles on the
// Autobahn, quarter-mile drags, pink-slip races for a crew boss's car, and the street rep that ties
// them together. Like src/modes.js, each mode keeps its own state, returns a HUD pill from update()
// ({ title, sub, bar, kind }) and leaves messages for toasts in this.msgs ({ title, sub, kind, pts, finish }).
// All crews, drivers and nicknames are fictional.
import * as THREE from 'three';
import { LANES } from './world.js';
import { PACE } from './pace.js';
import { sat, resolve } from './physics.js';
import { CARS } from './specs.js';

const KMH = 3.6, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];

/* ------------------------------ rep ------------------------------ */
// street rep: wins (and big stakes) earn it; each level brings quicker rivals and opens the pink slips
export const REP_LEVELS = [
  { name: 'NOBODY', at: 0 }, { name: 'ROOKIE', at: 4 }, { name: 'LOCAL', at: 10 }, { name: 'KNOWN', at: 20 },
  { name: 'RESPECTED', at: 34 }, { name: 'FEARED', at: 52 }, { name: 'LEGEND', at: 75 },
];
export const repLevel = (rep) => { let l = 0; REP_LEVELS.forEach((q, i) => { if (rep >= q.at) l = i; }); return l; };
export const PINK_LEVEL = 3;
export const STAKES = [0, 500, 2000, 5000];
export const CREWS = [
  { name: 'NACHTFALKEN', col: 0x3ad0ff }, { name: 'ASPHALTWÖLFE', col: 0xff5a4f }, { name: 'KOLONNE 9', col: 0xffd60a },
  { name: 'RHEINBLITZ', col: 0x8b5cff }, { name: 'STAHLHERZ', col: 0x4ade80 },
];
const DRIVERS = ['Schatten', 'Funke', 'Viper', 'Der Lange', 'Nadel', 'Rakete', 'Mücke', 'Kobra', 'Glatteis', 'Zündung', 'Kurve', 'Nebel', 'Wespe', 'Turbo-Tom', 'Kiesel', 'Blende'];
const RIVAL_CARS = ['golfo', 'drei', 'd250', 'gti', 'drei330', 's4', 'c32', 'e46', 'm3', 'rs6', 'kay', 'gt3', 'm5b', 'xm', 'gtb', 'r6'];
// a car of about the player's class: power between 0.75x and 1.6x theirs (the nearest one if none is)
function carNear(ps) {
  if (!ps) return pick(RIVAL_CARS);
  const ok = RIVAL_CARS.filter((id) => { const c = CARS.find((x) => x.id === id); return c && c.ps >= ps * 0.75 && c.ps <= ps * 1.6; });
  return ok.length ? pick(ok) : RIVAL_CARS.map((id) => CARS.find((x) => x.id === id)).sort((a, b) => Math.abs(a.ps - ps) - Math.abs(b.ps - ps))[0].id;
}
/** how good the rivals are at this rep level (0.85 at the start, just over 1 for a legend) */
export const rivalSkill = (lvl) => 0.85 + lvl * 0.028;
/** a crew to race tonight, with drivers */
export function lineUp(n, lvl, ps = 0) {
  const crew = pick(CREWS), names = [...DRIVERS].sort(() => Math.random() - 0.5);
  return Array.from({ length: n }, (_, k) => ({ name: names[k], crew: crew.name, col: k === 0 ? crew.col : pick([0x111318, 0xe8e8ec, 0x9aa0a8, crew.col, 0x7a0d12, 0x1d3a8a]), car: carNear(ps), skill: rivalSkill(lvl) * (1 - k * 0.025) + rand(-0.015, 0.015) }));
}

/* ------------------------------ SPRINT (Landstraße) ------------------------------ */
// a rival is as quick as the player's car on paper (rivals race in your class), a touch either way with skill
const carV = (r, me) => me.vmax * (0.94 + 0.07 * r.skill) / KMH, carA = (r, me) => 27.8 / me.zeroTo100 * (0.9 + 0.12 * r.skill);
// a point-to-point sprint after dark, through the traffic, against up to three rivals.
// with one rival and pink set, it is a pink-slip race: the winner keeps the loser's car.
export class StreetSprint {
  constructor() { this.msgs = []; this.cars = []; this.done = false; }
  reset(C, factory, veh, opts) {
    this.clear(); this.C = C; this.msgs.length = 0; this.done = false; this.count = 4.2; this.time = 0; this.pos = 1; this.pink = !!opts.pink;
    this.len = opts.len || 4000; this.d0 = C.loc.along; this.racers = opts.rivals; this.finished = []; this.lane = C.hw > 5 ? 2.9 : 1.85;
    const slots = [[1.5, -1], [-8, 1], [-8, -1]];
    this.cars = this.racers.map((r, k) => {
      const mesh = factory.create(r.car); mesh.userData.paint?.color.setHex(r.col); mesh.rotation.order = 'YXZ'; C.group.add(mesh);
      const [dd, side] = slots[k] || [-16 - k * 8, k % 2 ? 1 : -1];
      return { info: r, mesh, r: 0, d: this.d0 + dd, lat: side * this.lane, v: 0, x: 0, s: 0, psi: 0, vx: 0, vs: 0, L: mesh.userData.L || 4.6, W: mesh.userData.W || 1.9, m: 1600, I: 9000,
        vmax: carV(r, veh.spec), a0: carA(r, veh.spec), launch: rand(0.08, 0.3), done: false, t: 0, wantLat: side * this.lane, bump: 0, kick: 0, spin: 0, out: false };
    });
    this._veh = veh;
  }
  clear() { for (const b of this.cars) b.mesh.parent?.remove(b.mesh); this.cars = []; }
  _place(b, dt) {
    const p = this.C._pt(b.d, b.lat), m = b.mesh;
    if (dt > 0) { b.vx = (p.x - b.x) / dt; b.vs = (p.s - b.s) / dt; }
    b.x = p.x; b.s = p.s; b.psi = p.head + Math.atan2(b.latV || 0, Math.max(b.v, 4)) + (b.spin > 0 ? Math.sin(b.spin * 9) * 0.12 * Math.min(1, b.spin) : 0); m.position.set(p.x, p.y, p.z); m.rotation.y = -b.psi;
    const u = m.userData; if (u.wheels) for (const w of u.wheels) w.rotation.z -= b.v * dt / (u.wheelR || 0.33);
    if (u.tail) u.tail.emissiveIntensity = b.brake ? 6 : 1.2;
  }
  update(dt, veh) {
    if (this.done) return null;
    const C = this.C, P = C.path, here = C.loc.along, me = here - this.d0, LN = this.lane;
    if (this.count > 0) {
      const was = Math.ceil(this.count); this.count -= dt;
      if (Math.ceil(this.count) !== was && this.count > 0 && this.count < 3.5) this.msgs.push({ title: String(Math.ceil(this.count)), sub: '', kind: '', beep: true });
      if (this.count <= 0) this.msgs.push({ title: 'GO!', sub: this.pink ? `Pink slip · ${this.racers[0].name} · winner takes the car` : `${(this.len / 1000).toFixed(0)} km sprint · ${this.racers[0].crew}`, kind: 'good', beep: true, go: true });
      for (const b of this.cars) this._place(b, dt);
      return { title: this.pink ? 'PINK SLIP' : 'STREET SPRINT', sub: this.count > 3.5 ? 'Line up · hold the brake' : `${Math.ceil(this.count)}…`, bar: 0, kind: 'race' };
    }
    this.time += dt;
    const traffic = C.cars;
    for (const b of this.cars) {
      if (b.done || b.out) { b.v = Math.max(0, b.v - (b.out ? 14 : 6) * dt); b.d += b.v * dt; b.lat += b.kick * dt; b.kick *= Math.max(0, 1 - dt * 3); this._place(b, dt); continue; }
      const him = b.d - this.d0;
      // corner speed from the bends ahead
      // corner speed: the slowest of the bends ahead, each reached by braking hard from here (brakes late, like a driver)
      const sk = b.info.skill, latG = 19.5 * sk, dec = 8.5 * sk; let vt = b.vmax;
      for (let q = 0; q <= 160; q += 5) { const kq = Math.abs(P.K[C._idx(b.d + q)]); if (kq > 1e-4) vt = Math.min(vt, Math.sqrt(latG / kq + 2 * dec * q)); }
      // a little rubber band so it stays a race: the ones behind push harder, a leader hardly waits
      vt *= 1 + clamp((me - him) / 200, -0.04, 0.12);
      if (this.time < b.launch) vt = 0;
      if (b.spin > 0) { b.spin -= dt; vt = Math.min(vt, b.v * 0.5); }   // knocked sideways: it scrubs off speed and gathers itself
      // traffic: a slower car ahead in my lane means overtake if the other lane is clear for long enough, else
      // sit behind it; back over once there is room in front of the car just passed, or when someone is coming
      let ahead = 1e9, aheadV = 0, onc = 1e9, oncV = 25, room = true;
      const mine = b.lat > 0 ? 1 : -1;
      for (const o of traffic) {
        const g = o.d - b.d;
        if (Math.abs(o.dir * LN - (b.wantLat > 0 ? LN : -LN)) < 0.5 && g > -1 && g - (o.L + b.L) / 2 < ahead && (o.dir > 0 || mine < 0)) { ahead = g - (o.L + b.L) / 2; aheadV = o.dir > 0 && !o.crashed ? o.v : 0; }
        if (o.dir < 0 && g > -8 && g < onc) { onc = g; oncV = o.v; }
        if (o.dir > 0 && g > -(o.L + b.L) / 2 - 7 - b.v * 0.25 && g < (o.L + b.L) / 2 + 4) room = false;   // a car beside the gap in our lane
      }
      const need = (b.v + oncV) * 5.5 + 40;   // the oncoming car closes at both speeds: about five seconds of road
      if (b.wantLat > 0) {
        if (ahead < 30 + b.v * 1.6 && aheadV < vt - 2) {
          if (onc > need) b.wantLat = -LN; else vt = Math.min(vt, aheadV + Math.max(0, ahead - 10) * 0.35);
        }
      } else {
        if (onc < need * 0.55 || (ahead < 25 + b.v && onc < need)) { if (room) b.wantLat = LN; else vt = Math.min(vt, b.v * 0.6); }   // someone coming: back in, braking to drop behind if need be
        else if (room && Math.random() < dt * 1.5) b.wantLat = LN;
        if (ahead < 12 + b.v * 0.6) vt = Math.min(vt, aheadV);
      }
      // the inside of the bend when the road is clear
      const kk = P.K[C._idx(b.d + 14)], line = clamp(-Math.sign(kk) * Math.min(1.1, Math.abs(kk) * 200), -1.1, 1.1);
      let target = b.wantLat + (Math.abs(b.wantLat - LN) < 0.1 ? Math.min(0, line) : 0);
      // the other racers: do not drive through each other
      for (const o of this.cars) if (o !== b && Math.abs(o.d - b.d) < 7 && Math.abs(o.lat - target) < 2) { if (o.d > b.d) { target = o.lat > 0 ? -LN : LN; vt = Math.min(vt, o.v + 0.5); } }
      // the player
      { const pd = here - b.d, pl = C.loc.lat; if (pd > 0 && pd < 9 && Math.abs(pl - target) < 2) { if (onc > 120 || pl < 0) target = pl > 0 ? -LN : LN; else vt = Math.min(vt, veh.speed); }
        if (Math.abs(pd) < 6 && Math.abs(pl - target) < 2.4) target = b.lat > pl ? Math.max(target, pl + 2.4) : Math.min(target, pl - 2.4); }   // side by side: no leaning on you
      // last check before steering: the oncoming lane only when it is clear; caught out there, he swerves back in and
      // brakes to tuck in behind whoever is in the way, rather than meeting the oncoming car
      let latRate = 3.2;
      if (target < LN * 0.3 && onc < need * 0.6) { target = LN; if (b.lat < LN * 0.5) { latRate = 5.5; if (!room) vt = Math.min(vt, b.v * 0.8); } }
      // and by where the car really is (after a swerve or a knock): never into the back of a car, never head-on
      for (const o of traffic) { const g = (o.d - b.d) - (o.L + b.L) / 2; if (g < -1 || Math.abs(o.dir * LN - b.lat) > 1.9) continue;
        if (o.dir > 0 && g < 8 + b.v * 0.5) vt = Math.min(vt, (o.crashed ? 0 : o.v) * (g < 3 ? 0.8 : 1));
        else if (o.dir < 0 && g < (b.v + o.v) * 1.3 + 12) { target = LN; latRate = 6; } }
      const acc = clamp(vt - b.v, -dec * 1.15 * dt, b.a0 * (0.85 + 0.2 * sk) * Math.max(0.06, 1 - (b.v / b.vmax) ** 2.2) * dt);
      b.brake = acc < -2 * dt; b.v = Math.max(0, b.v + acc); b.d += b.v * dt;
      const lv0 = b.lat; b.lat += clamp(target - b.lat, -latRate * dt, latRate * dt) + b.kick * dt; b.kick *= Math.max(0, 1 - dt * 2.5); b.lat = clamp(b.lat, -C.hw + 1, C.hw - 1); b.latV = (b.lat - lv0) / Math.max(dt, 1e-4);
      // traffic: a car going the same way is a hard bump (speed lost, knocked aside); a head-on with oncoming
      // traffic wrecks both and ends his race
      for (const o of traffic) if (Math.abs(o.d - b.d) < (o.L + b.L) / 2 && Math.abs(o.dir * LN - b.lat) < 1.6) {
        if (o._hitBy === b) continue; o._hitBy = b; b.bump++;
        if (o.dir < 0 && b.v + o.v > 15) { b.out = true; b.kick = (b.lat > 0 ? 1 : -1) * 3; o.crashed = true; o.brake = true; this.msgs.push({ title: `${b.info.name} CRASHED`, sub: 'Head-on with oncoming traffic · out of the race', kind: 'good' }); }
        else { b.v = Math.min(b.v * 0.55, o.dir > 0 ? o.v : 5); b.kick = (b.lat > o.dir * LN ? 1 : -1) * 2.5; b.spin = 1.2; if (o.dir > 0 && b.v > 25) { o.crashed = true; o.brake = true; } }
      } else if (o._hitBy === b && Math.abs(o.d - b.d) > 12) o._hitBy = null;
      this._place(b, dt);
      // contact with the player: both cars take the same impulse (by mass); his share moves his car along the road
      // and sideways, and a big one spins him out of the lead
      if (Math.abs(b.x - veh.x) < 6 && Math.abs(b.s - veh.s) < 6) { const hit = sat(veh, b); if (hit) {
        const vx0 = b.vx, vs0 = b.vs, h = b.psi; resolve(veh, b, hit, 0.15, 0.3); this.hit = (this.hit || 0) + 1;
        const dvx = b.vx - vx0, dvs = b.vs - vs0, along = dvx * Math.sin(h) + dvs * Math.cos(h), side = dvx * Math.cos(h) - dvs * Math.sin(h), big = Math.hypot(dvx, dvs);
        b.v = Math.max(0, b.v + along); b.kick += side; if (big > 3) b.spin = Math.max(b.spin, 0.6 + big * 0.15);
        if (big > 11) { b.out = true; this.msgs.push({ title: `${b.info.name} WRECKED`, sub: 'Out of the race', kind: 'good' }); } } }
      if (him >= this.len) { b.done = true; b.t = this.time; this.finished.push(b.info.name); }
    }
    // positions
    const ahead = this.cars.filter((b) => b.done || b.d - this.d0 > me).length; this.pos = ahead + 1;
    if (this.cars.every((b) => b.done || b.out) && this.cars.some((b) => b.done) && me < this.len) {   // everyone else is home: a little while to limp in, then it is over
      this.lateT = (this.lateT || 0) + dt;
      if (this.lateT > 20) { this.done = true; this.msgs.push({ title: this.pink ? 'PINK SLIP LOST' : `P${this.cars.length + 1}`, sub: 'Everyone else is home', kind: 'bad', finish: true, win: false, pos: this.cars.length + 1, pts: 0 }); return null; }
    }
    if (me >= this.len) {
      this.done = true; const win = this.pos === 1;
      this.msgs.push({ title: win ? (this.pink ? 'PINK SLIP WON!' : 'YOU WIN!') : this.pink ? 'PINK SLIP LOST' : `P${this.pos}`, sub: win ? (this.pink ? `${this.racers[0].name}'s car is yours` : `${this.racers[0].crew} beaten · ${fmt(this.time)}`) : `${this.finished[0] || this.racers[0].name} got there first`, kind: win ? 'good' : 'bad', finish: true, win, pos: this.pos, pts: [0, 6000, 3000, 1500, 500][this.pos] || 0 });
      return null;
    }
    const lead = this.cars.reduce((a, b) => (b.d > a ? b.d : a), -1e9) - this.d0, gap = this.pos === 1 ? me - Math.max(...this.cars.map((b) => b.d - this.d0)) : lead - me;
    return { title: `${this.pink ? 'PINK SLIP' : 'SPRINT'} · P${this.pos}/${this.cars.length + 1}`, sub: `${this.pos === 1 ? '▲' : '▼'} ${Math.abs(Math.round(gap))} m · ${(clamp(me, 0, this.len) / 1000).toFixed(1)}/${this.len / 1000} km`, bar: clamp(me / this.len, 0, 1), kind: this.pos === 1 ? 'race' : 'warn' };
  }
  dots() { return this.cars.map((b) => ({ x: b.x, s: b.s })); }
}
const fmt = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(1).padStart(4, '0')}`; };

/* ------------------------------ HIGHWAY BATTLE (Autobahn) ------------------------------ */
// a rolling start side by side at 120, then whoever pulls 400 m clear wins; after three minutes
// the one in front takes it. The rival weaves through the traffic like a real racer.
export const BATTLE_GAP = 400, BATTLE_T = 180;
export class HighwayBattle {
  constructor(traffic) { this.T = traffic; this.msgs = []; this.c = null; this.reset(); }
  reset() { if (this.c) { this.c.gone = true; this.c.ctl = null; } this.c = null; this.started = false; this.done = false; this.count = 0; this.time = 0; this.gap = 0; this.msgs.length = 0; this.weaveT = 4; this.vt = 0; }
  start(player, rival, vmax) {
    const T = this.T, pl = LANES.reduce((b, l, i) => (Math.abs(l - player.x) < Math.abs(LANES[b] - player.x) ? i : b), 0), lane = pl === 0 ? 1 : pl - 1;
    for (const o of [...T.cars]) if (Math.abs(o.s - player.s) < 160 * PACE && !o.police) { T._release(o); T.cars.splice(T.cars.indexOf(o), 1); }   // a clear road for the start
    this.r = rival; this.vcap = Math.min(330 / KMH, Math.max(vmax * (0.97 + (rival.skill - 0.8) * 0.5), Math.min(235 / KMH, vmax * 0.99)));
    const c = T.add(rival.car, lane, player.s + 1, player.v, { rival: true, passed: true, street: true, noHit: true, lcDur: 0.7, ctl: (car, dt, p, TT) => this._drive(car, dt, p, TT) });
    c.mesh.userData.paint?.color.setHex(rival.col);
    this.c = c; this.started = true; this.count = 3.6; this.time = 0;
    this.msgs.push({ title: 'HIGHWAY BATTLE', sub: `${rival.name} · ${rival.crew} · pull ${BATTLE_GAP} m clear to win`, kind: 'good' });
  }
  _drive(c, dt, p, T) {
    if (this.count > 0) { c.vs += clamp(p.v - c.vs, -4 * dt, 4 * dt); c.s += c.vs * dt * PACE; c.x += (LANES[c.lane] - c.x) * Math.min(1, dt * 2); c.vx = 0; c.psi = 0; return; }
    const gap = (c.s - p.s) / PACE;
    let vt = this.vcap * (1 + clamp(-gap / 900, -0.08, 0.06));
    this.weaveT -= dt;
    const ahead = (lane) => { let g = 1e9, lv = 99; const x = LANES[lane];
      for (const o of T.cars) { if (o === c || o.land) continue; if (Math.abs(o.x - x) < 2.3 || (o.lc > 0 && o.toLane === lane)) { const d = o.s - c.s; if (d > -1 && d < g) { g = d; lv = o.crashed ? 0 : o.vs; } } }
      const cl = T.world.closureAhead(lane, c.s, 400); if (cl < g) { g = cl; lv = 0; }
      { const d = p.s - c.s; if (d > -1 && d < g && Math.abs(p.x - x) < 2.3) { g = d; lv = p.v; } }
      return { g: g / PACE - (c.L + 4.5) / 2, lv }; };
    const me = c.lc > 0 ? ahead(c.toLane) : ahead(c.lane);
    if (c.lc <= 0) {
      const blocked = me.g < 60 + c.vs * 1.3 && me.lv < vt - 3 / KMH;
      if (blocked || this.weaveT <= 0) {
        let best = null; for (const to of [c.lane - 1, c.lane + 1]) { if (to < 0 || to > 2) continue; const a = ahead(to); if ((blocked ? a.g > me.g + 5 : a.g > 90) && T._free(to, c.s, 5, 6 + c.vs * 0.2, c) && !(Math.abs(p.x - LANES[to]) < 2.3 && Math.abs(p.s - c.s) < 8 * PACE)) if (!best || a.g > best.g) best = { to, g: a.g }; }
        if (best) { c.toLane = best.to; c.lc = c.lcDur; c.ind = best.to < c.lane ? -1 : 1; }
        if (this.weaveT <= 0) this.weaveT = 2 + Math.random() * 4;
      }
    }
    vt = Math.min(vt, me.g < 6 ? me.lv * clamp(me.g / 6, 0, 1) : me.lv + Math.sqrt(2 * 8 * (me.g - 6)));
    const top = clamp(1 - c.vs / (this.vcap * 1.05), 0.12, 1), acc = clamp((vt - c.vs) * 1.6, -11, 8.2 * top * this.r.skill);
    c.vs = Math.max(0, c.vs + acc * dt); c.brake = acc < -1.5 ? 1 : 0; c.s += c.vs * dt * PACE;
    const x0 = c.x;
    if (c.lc > 0) { c.lc -= dt; const k = clamp(1 - c.lc / c.lcDur, 0, 1), e = k * k * (3 - 2 * k); c.x = LANES[c.lane] + (LANES[c.toLane] - LANES[c.lane]) * e; if (c.lc <= 0) { c.lane = c.toLane; c.x = LANES[c.lane]; c.ind = 0; } }
    else c.x += (LANES[c.lane] - c.x) * Math.min(1, dt * 2);
    c.vx = (c.x - x0) / Math.max(dt, 1e-4); c.psi = Math.atan2(c.vx, Math.max(c.vs, 5) * PACE); c.r = 0;
  }
  _end(win, title, sub) {
    this.done = true; const c = this.c; if (c && !c.crashed) { c.ctl = null; c.rival = 'leaving'; c.vd = win ? 150 / KMH : 220 / KMH; }
    this.msgs.push({ title, sub, kind: win ? 'good' : 'bad', finish: true, win, pts: win ? 6000 + Math.round(Math.max(0, BATTLE_T - this.time) * 20) : 0 });
  }
  update(dt, player, ctx) {
    if (this.done) return null;
    if (!this.started) { if (ctx.running && ctx.time > 1.2 && !ctx.hold) this.start(player, ctx.rival, ctx.vmax); return { title: 'HIGHWAY BATTLE', sub: 'Your rival is pulling up…', bar: 0.5, kind: 'race' }; }
    const c = this.c;
    if (this.count > 0) {
      const was = Math.ceil(this.count); this.count -= dt;
      if (Math.ceil(this.count) !== was && this.count > 0 && this.count < 3.1) this.msgs.push({ title: String(Math.ceil(this.count)), sub: 'Rolling start', kind: '', beep: true });
      if (this.count <= 0) this.msgs.push({ title: 'GO!', sub: `Pull ${BATTLE_GAP} m clear of ${this.r.name}`, kind: 'good', beep: true, go: true });
      return { title: 'HIGHWAY BATTLE', sub: `${Math.ceil(this.count)}… · hold your speed`, bar: 0.5, kind: 'race' };
    }
    if (!c || c.gone) { this._end(true, 'RIVAL GONE', 'He gave up'); return null; }
    if (c.crashed) { this._end(true, 'RIVAL WRECKED', `${this.r.name} is out · you win`); return null; }
    this.time += dt;
    const gap = (player.s - c.s) / PACE; this.gap = gap;   // positive: you lead
    if (gap >= BATTLE_GAP) { this._end(true, 'YOU WIN THE BATTLE!', `${this.r.name} left behind · ${fmt(this.time)}`); return null; }
    if (gap <= -BATTLE_GAP) { this._end(false, 'BATTLE LOST', `${this.r.name} got away`); return null; }
    if (this.time >= BATTLE_T) { gap > 0 ? this._end(true, 'TIME · YOU LEAD', `${Math.round(gap)} m ahead of ${this.r.name}`) : this._end(false, 'TIME · HE LEADS', `${Math.round(-gap)} m behind ${this.r.name}`); return null; }
    const left = BATTLE_T - this.time;
    return { title: `BATTLE · ${gap >= 0 ? 'LEADING' : 'BEHIND'} ${Math.abs(Math.round(gap))} m`, sub: `${this.r.name} · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, bar: clamp(0.5 + gap / (2 * BATTLE_GAP), 0, 1), kind: gap >= 0 ? 'race' : 'warn', meter: true };
  }
  hit(c, strength) { if (c === this.c && strength > 0.6 && !this.done) { c.crashed = true; } }
}

/* ------------------------------ DRAG (quarter mile, Autobahn closed for it) ------------------------------ */
// the tree: three ambers half a second apart, then green. Leave before green and it is a red light.
// Reaction time, ET and trap speed are measured like a real strip.
export const DRAG_M = 402.3;
export class Drag {
  constructor(traffic) { this.T = traffic; this.msgs = []; this.c = null; this.reset(); }
  reset() { if (this.c) { this.c.gone = true; this.c.ctl = null; } this.c = null; this.phase = 'off'; this.t = 0; this.msgs.length = 0; this.react = null; this.et = null; this.trap = 0; this.rET = null; this.lights = 0; this.done = false; }
  start(player, rival, spec) {
    const T = this.T; this.r = rival; this.s0 = player.s; this.phase = 'stage'; this.t = 0; this.lights = 0;
    // the rival's car: as quick as the player's on paper, a touch either way with skill
    const a0 = 27.8 / Math.max(2.2, spec.zeroTo100) * 1.0 * (0.98 + (rival.skill - 0.85) * 0.6);
    this.rv = { a0, V: spec.vmax / KMH * 1.02, rt: clamp(0.36 - (rival.skill - 0.78) * 1.1 + rand(-0.04, 0.06), 0.12, 0.5), d: 0, v: 0, t: 0 };
    const c = T.add(rival.car, 0, player.s, 0, { rival: true, passed: true, street: true, noHit: true, ctl: (car, dt) => this._drive(car, dt) });
    c.mesh.userData.paint?.color.setHex(rival.col); this.c = c;
    this.msgs.push({ title: 'DRAG · ¼ MILE', sub: `${rival.name} · wait for green · leave early and you are out`, kind: 'good' });
  }
  _drive(c, dt) {
    const R = this.rv;
    if (this.phase === 'run' || this.phase === 'end') {
      R.t += dt; if (R.t > R.rt) { const a = R.a0 * Math.max(0.05, 1 - Math.pow(R.v / R.V, 1.7)) * (R.d < DRAG_M ? 1 : -0.6); R.v = Math.max(0, R.v + a * dt); R.d += R.v * dt; }
      if (R.d >= DRAG_M && this.rET === null) this.rET = R.t;
    }
    c.vs = R.v; c.s = this.s0 + R.d * PACE; c.x = LANES[0]; c.vx = 0; c.psi = 0; c.r = 0; c.brake = R.d > DRAG_M ? 1 : 0;
  }
  /** input: the player's throttle this frame; autoGas: phones with automatic throttle (no jump starts) */
  update(dt, player, ctx) {
    if (this.done) return null;
    if (this.phase === 'off') { if (ctx.running && ctx.time > 0.8 && !ctx.hold) this.start(player, ctx.rival, ctx.spec); return { title: 'DRAG', sub: 'Pull up to the line', bar: 0, kind: 'race' }; }
    this.t += dt;
    const d = (player.s - this.s0) / PACE, thr = ctx.throttle > 0.5;
    if (this.phase === 'stage') {
      if (thr && !ctx.autoGas) this.t = Math.min(this.t, 0.8);   // the tree waits until the throttle is off
      if (this.t > 1.6) { this.phase = 'tree'; this.t = 0; }
      return { title: 'DRAG · STAGED', sub: thr && !ctx.autoGas ? 'Off the throttle · wait for the lights' : 'Wait for green', bar: 0, kind: 'race', tree: 0 };
    }
    if (this.phase === 'tree') {
      const n = Math.min(3, 1 + Math.floor(this.t / 0.5)); if (n !== this.lights) { this.lights = n; this.msgs.push({ beep: true }); }
      if (thr && !ctx.autoGas) { this._red(); return null; }
      if (this.t >= 1.5 + (this.delay ??= rand(0, 0.35))) { this.phase = 'run'; this.t = 0; this.lights = 4; this.msgs.push({ title: 'GREEN!', sub: '', kind: 'good', beep: true, go: true }); }
      return { title: this.lights > 3 ? 'GREEN!' : 'DRAG', sub: '● '.repeat(Math.min(3, this.lights)) + '○ '.repeat(Math.max(0, 3 - this.lights)), bar: 0, kind: 'race', tree: this.lights };
    }
    if (this.phase === 'run') {
      if (this.react === null && (thr || ctx.autoGas) && (ctx.autoGas ? this.t > 0.22 : true)) this.react = this.t;
      if (d >= DRAG_M && this.et === null) { this.et = this.t; this.trap = player.v; }
      const rD = this.rv.d;
      if (this.et !== null) {
        this.phase = 'end'; this.endT = 0;
      }
      return { title: `DRAG · ${this.t.toFixed(2)} s`, sub: `${Math.round(clamp(d, 0, DRAG_M))} m · ${d >= rD ? '▲' : '▼'} ${Math.abs(d - rD).toFixed(1)} m`, bar: clamp(d / DRAG_M, 0, 1), kind: d >= rD ? 'race' : 'warn', tree: 4 };
    }
    if (this.phase === 'end') {
      this.endT += dt;
      if (this.rET !== null || this.endT > 4) {
        this.done = true; const rET = this.rET ?? 99, win = this.et < rET;
        const rt = this.react ?? 0;
        this.msgs.push({ title: win ? 'YOU WIN THE DRAG!' : 'DRAG LOST', sub: `${this.et.toFixed(3)} s @ ${Math.round(this.trap * KMH)} km/h · RT ${rt.toFixed(3)} · ${this.r.name} ${rET < 90 ? rET.toFixed(3) : '–'} s`, kind: win ? 'good' : 'bad', finish: true, win, pts: win ? 5000 + Math.max(0, Math.round((0.5 - rt) * 4000)) : 0 });
        return null;
      }
      return { title: `${this.et.toFixed(3)} s`, sub: `${Math.round(this.trap * KMH)} km/h trap · RT ${(this.react ?? 0).toFixed(3)}`, bar: 1, kind: 'race', tree: 4 };
    }
    return null;
  }
  _red() { this.done = true; this.phase = 'red'; this.msgs.push({ title: 'RED LIGHT', sub: 'You left before green · disqualified', kind: 'bad', finish: true, win: false, pts: 0, red: true }); }
  /** the player is held on the line until green */
  get hold() { return this.phase === 'off' || this.phase === 'stage' || this.phase === 'tree'; }
}

/* ------------------------------ underglow ------------------------------ */
export const NOS_STYLES = ['NONE', 'N₂O KIT'];
export const NEON_STYLES = ['NONE', 'BLUE', 'GREEN', 'PINK', 'PURPLE', 'ORANGE', 'WHITE'];
const NEON_COL = [0, 0x2a7bff, 0x22ff88, 0xff2fa8, 0x9a3dff, 0xff7a1a, 0xe8f0ff];
let neonTex = null;
function glowTexture() {
  if (neonTex) return neonTex;
  // light pooled under the car: full inside the car's outline, fading smoothly to nothing at the edge of the quad
  const W = 64, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = Math.max(0, Math.abs(x + 0.5 - W / 2) - W * 0.2) / (W * 0.3), dy = Math.max(0, Math.abs(y + 0.5 - H / 2) - H * 0.3) / (H * 0.2), d = Math.hypot(dx, dy);
    const a = d >= 1 ? 0 : Math.pow(1 - d, 2.2) * 0.55, i = (y * W + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 255); }
  g.putImageData(img, 0, 0);
  neonTex = new THREE.CanvasTexture(c); neonTex.colorSpace = THREE.SRGBColorSpace; return neonTex;
}
/** neon tubes under the sills and a pool of light on the road under the car */
export function addNeon(car, b, i) {
  if (!i) return;
  const col = new THREE.Color(NEON_COL[i] || 0xffffff), g = new THREE.Group(); g.name = 'neon';
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(b.W + 1.3, b.L + 1.1), new THREE.MeshBasicMaterial({ map: glowTexture(), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.9 }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; glow.renderOrder = 2; g.add(glow);
  const tube = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2), toneMapped: false });
  for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, b.L * 0.62), tube); m.position.set(sx * (b.W / 2 - 0.12), (b.c ?? 0.16) * 0.6, -0.05); g.add(m); }
  const fr = new THREE.Mesh(new THREE.BoxGeometry(b.W * 0.6, 0.03, 0.03), tube); fr.position.set(0, (b.c ?? 0.16) * 0.6, -b.L * 0.38); g.add(fr);
  car.add(g); car.userData.neon = { glow: glow.material, tube };
}
/** brighter after dark, a faint tint by day */
export function neonLight(car, night) { const n = car?.userData?.neon; if (!n) return; n.glow.opacity = 0.25 + 0.75 * night; }

/* ------------------------------ crew league and police heat ------------------------------ */
// A week runs Monday to Sunday (local time). Each crew collects points through the week at its own pace
// (the same for everyone on that week, from the week number); you collect yours by racing.
export const weekNo = (now = Date.now()) => Math.floor((now - new Date().getTimezoneOffset() * 6e4) / 864e5 + 3) / 7 | 0;
export function weekLeft(now = Date.now()) { const d = (now - new Date().getTimezoneOffset() * 6e4) / 864e5 + 3; return (7 - (d % 7)) * 864e5; }
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** league table for a week: the crews and you, best first. frac = how much of the week has gone (1 = over) */
export function leagueRows(week, myPts, lvl, frac) {
  const f = Math.max(0.02, Math.min(1, frac)), scale = 0.55 + lvl * 0.15;
  const rows = CREWS.map((c, i) => ({ name: c.name, col: c.col, pts: Math.round((140 + 380 * hash(week, i + 1)) * scale * Math.pow(f, 0.85)) }));
  rows.push({ name: 'YOU', col: 0xffffff, pts: myPts || 0, you: true });
  return rows.sort((a, b) => b.pts - a.pts || (a.you ? -1 : 1));
}
/** league points for one street race */
export function racePoints(variant, win, pink, stake) {
  if (!win) return 5;
  return ({ sprint: 30, battle: 25, drag: 20 }[variant] || 20) + (pink ? 40 : 0) + Math.round((stake || 0) / 100);
}
// police heat, 0 to 5: every street race adds to it, it cools off by one level every six hours
export const HEAT_COOL = 6 * 3600e3;
export function heatNow(h, now = Date.now()) { if (!h) return 0; return Math.max(0, Math.min(5, h.v - (now - h.t) / HEAT_COOL)); }
export function heatAdd(h, d, now = Date.now()) { return { v: Math.min(5, heatNow(h, now) + d), t: now }; }
