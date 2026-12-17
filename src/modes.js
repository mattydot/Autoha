// Extra modes on the Autobahn and the Landstraße. Each one keeps its own state, returns a HUD pill
// ({ title, sub, bar, kind }) from update(), and leaves messages for toasts in this.msgs
// ({ title, sub, kind, pts, ok }), the same way src/events.js does.
//  - Patrol (POLIZEI): you drive the patrol car. Speeders appear ahead; catch one and stay on it until it
//    pulls over, or force it to stop. Hitting other traffic or letting suspects get away costs a strike.
//  - Cannonball: Hamburg to München against the clock, in legs between cities, with a fuel tank that
//    only fills up at the Raststätten (right lane, below 80 km/h).
//  - Haulage (LKW): an articulated lorry and a delivery to an Ausfahrt further down the Autobahn, on time.
//  - Drift: the Landstraße scored only on sliding: angle times speed, chained drifts multiply.
import * as THREE from 'three';
import { LANES } from './world.js';
import { PACE } from './pace.js';

const KMH = 3.6, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmtT = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(1).padStart(4, '0')}`; };
const SPEEDERS = ['m5b', 'rs6', 'm3', 'kay', 'r6', 'xm', 'gtb', 'v10', 'gt3'];

/* ------------------------------ POLIZEI ------------------------------ */
// career: total arrests over all shifts give a rank; each rank brings a faster patrol car, and from
// Sergeant on a helicopter flies air support on every call (more time, suspects cannot get away as easily)
export const RANKS = [
  { name: 'CADET', at: 0, ps: 620, vmax: 300 },
  { name: 'OFFICER', at: 10, ps: 720, vmax: 330 },
  { name: 'SERGEANT', at: 30, ps: 820, vmax: 345, heli: true },
  { name: 'INSPECTOR', at: 60, ps: 930, vmax: 360, heli: true },
  { name: 'CHIEF', at: 100, ps: 1050, vmax: 375, heli: true },
];
export const rankOf = (arrests) => { let r = 0; RANKS.forEach((q, i) => { if (arrests >= q.at) r = i; }); return r; };
export class Patrol {
  constructor(traffic) { this.T = traffic; this.msgs = []; this.reset(); }
  reset() { this.heli = !!RANKS[this.rank || 0].heli; if (this.car) this.car.gone = true; this.car = null; this.next = 5; this.arrests = 0; this.strikes = 0; this.ev = null; this.msgs.length = 0; this.clk = 0; this.hitT = -9; }
  /** the player hit another car: a strike for civilians, nothing for the suspect (that is a stop) */
  /** a light scrape is forgiven, and one pile-up counts once (3 s between strikes) */
  hit(c, strength = 1) { if (c === this.car || c.touched || strength < 0.3 || this.clk - this.hitT < 3) return; c.touched = true; this.hitT = this.clk; this._strike('UNFALL IM DIENST', 'You hit a civilian car'); }
  _strike(title, sub) { this.strikes++; this.msgs.push({ title, sub: `${sub} · ${this.strikes}/3`, kind: 'bad', ok: false, strike: true }); }
  _done(ok, title, sub, pts) {
    this.msgs.push({ title, sub, kind: ok ? 'good' : 'bad', pts, ok });
    if (ok) this.arrests++;
    this.ev = null; this.next = rand(6, 11);
  }
  update(dt, player, ctx) {
    this.clk += dt;
    if (!this.ev) {
      if (!ctx.running) return null;
      this.next -= dt;
      if (this.next <= 0 && player.v > 50 / KMH) this._spawn(player, ctx);
      return this.ev ? null : { title: 'STREIFE', sub: `${this.arrests} ${this.arrests === 1 ? 'arrest' : 'arrests'} · ${3 - this.strikes} ♥`, bar: 0, kind: 'escort' };
    }
    const e = this.ev, c = this.car; e.t += dt;
    if (!c || (c.gone && e.phase !== 'stopped')) { this.ev = null; this.next = 6; return null; }
    const ds = (c.s - player.s) / PACE, dx = c.x - player.x;
    if (e.phase === 'stopped') {   // the suspect is on the hard shoulder: the arrest takes a moment
      e.st += dt; if (e.st > 3) { c.gone = true; this.car = null; this._done(true, 'FESTNAHME!', `${e.why} · +${e.pay}`, e.pay); return null; }
      return { title: 'FESTNAHME', sub: 'Arresting the driver …', bar: e.st / 3, kind: 'escort' };
    }
    if (c.crashed) {
      if (Math.abs(ds) < 160) { e.phase = 'stopped'; e.st = 1.5; e.why = 'Vehicle stopped'; e.pay = 1500 + Math.round(e.speed * 4); return null; }
      c.rival = 'leaving'; this.car = null; this._done(false, 'VERUNGLÜCKT', 'The suspect crashed out of sight', 0); return null;
    }
    // on its tail, close enough to read the plate: it gives up after a while and pulls over
    const close = Math.abs(ds) < 14 && Math.abs(dx) < 4 && !player.wrecked;
    e.got = close ? e.got + dt : Math.max(0, e.got - dt * 0.4);
    if (e.got > 3 && !c.pull) { c.pull = true; this.msgs.push({ title: 'ER GIBT AUF', sub: 'The suspect is pulling over', kind: 'good' }); }
    if (c.pull && c.vs < 1) { e.phase = 'stopped'; e.st = 0; e.why = `${Math.round(e.speed)} km/h`; e.pay = 2000 + Math.round(e.speed * 6) + Math.max(0, Math.round((e.limit - e.t) * 20)); return null; }
    if (!c.pull && (ds > (this.heli ? 1600 : 1100) || e.t > e.limit)) { c.rival = 'leaving'; this.car = null; this.ev = null; this.next = rand(6, 11); this._strike('ENTKOMMEN', 'The suspect got away'); return null; }
    return { title: c.pull ? 'ANHALTEN' : `RASER · ${Math.round(e.speed)} KM/H`, sub: `${this.heli ? '🚁 ' : ''}${Math.max(0, Math.round(ds))} m · ${Math.ceil(e.limit - e.t)} s`, bar: c.pull ? 1 : e.got / 3, kind: 'chase' };
  }
  _spawn(player, ctx) {
    const T = this.T, s = player.s;
    for (const d of [260, 220, 300, 340, 190, 380]) for (const l of [0, 1, 2]) {
      const at = s + d * PACE; if (!T._free(l, at, 22, 90)) continue;
      const vd = Math.min(ctx.vmax * rand(0.86, 0.94), rand(205, 260) / KMH);
      this.car = T.add(SPEEDERS[(Math.random() * SPEEDERS.length) | 0], l, at, vd * 0.95, { rival: true, vd, lcDur: 1.0, passed: true, suspect: true });
      this.ev = { t: 0, got: 0, limit: this.heli ? 120 : 95, speed: vd * KMH, phase: 'chase' };
      this.msgs.push({ title: 'EINSATZ!', sub: `Speeder at ${Math.round(vd * KMH)} km/h ahead · stay on its tail`, kind: 'good' });
      return;
    }
    this.next = 2;
  }
}

/* ------------------------------ CANNONBALL ------------------------------ */
export const LEGS = [{ name: 'HAMBURG', km: 0 }, { name: 'HANNOVER', km: 9 }, { name: 'KASSEL', km: 18 }, { name: 'WÜRZBURG', km: 27 }, { name: 'NÜRNBERG', km: 36 }, { name: 'MÜNCHEN', km: 45 }];
export const RAST = [{ km: 5.5, name: 'Allertal' }, { km: 14.5, name: 'Göttingen' }, { km: 23, name: 'Rhön' }, { km: 31.5, name: 'Steigerwald' }, { km: 40.5, name: 'Feucht' }];
const ZONE = 0.6;   // km of Raststätte along the right lane
export class Cannonball {
  constructor() { this.msgs = []; this.reset(); }
  reset() { this.fuel = 1; this.leg = 1; this.t = 0; this.splits = []; this.done = false; this.msgs.length = 0; this.warned = 0; this.rastIn = false; }
  /** km driven (true scale) */
  km(player) { return player.s / PACE / 1000; }
  update(dt, player, input, ctx) {
    if (this.done) return null;
    const km = this.km(player); this.t += dt;
    // fuel: more at full throttle and at high speed
    const v = Math.max(0, player.v), use = (0.3 + 0.7 * (input.throttle || 0)) * (0.5 + 0.5 * (v / 55) ** 2) * v * dt / 15000;
    this.fuel = Math.max(0, this.fuel - use);
    const r = RAST.find((q) => km >= q.km && km <= q.km + ZONE), inLane = player.x > LANES[2] - 1.4;
    if (r && inLane && v * KMH < 80) { if (!this.rastIn) { this.rastIn = true; this.msgs.push({ title: '⛽ TANKEN', sub: `Rest stop ${r.name}`, kind: 'good' }); } this.fuel = Math.min(1, this.fuel + dt * 0.22); }
    else this.rastIn = false;
    if (this.fuel < 0.2 && this.warned < 1) { this.warned = 1; this.msgs.push({ title: '⛽ RESERVE', sub: 'Fuel low: stop at the next rest stop', kind: 'bad' }); }
    if (this.fuel > 0.5) this.warned = 0;
    // city checkpoints
    const next = LEGS[this.leg];
    if (km >= next.km) {
      this.splits.push(this.t); this.leg++;
      if (this.leg >= LEGS.length) { this.done = true; this.msgs.push({ title: `${next.name}!`, sub: `Hamburg – Munich in ${fmtT(this.t)}`, kind: 'good', finish: true }); return null; }
      this.msgs.push({ title: next.name, sub: `${fmtT(this.t)} · ${LEGS[this.leg].name} next`, kind: 'good', pts: 1500 });
    }
    const nr = RAST.find((q) => q.km + ZONE > km), toR = nr ? nr.km - km : null;
    const fuelTxt = `⛽ ${Math.round(this.fuel * 100)}%`;
    const sub = r ? (inLane ? (v * KMH < 80 ? `${fuelTxt} · refuelling …` : `${fuelTxt} · below 80 to refuel`) : `${fuelTxt} · REST STOP: right lane`) : `${fuelTxt}${toR !== null && toR > 0 ? ` · rest stop ${toR.toFixed(1)} km` : ''} · ${fmtT(this.t)}`;
    return { title: `→ ${LEGS[this.leg].name} ${(LEGS[this.leg].km - km).toFixed(1)} km`, sub, bar: this.fuel, kind: this.fuel < 0.2 ? 'warn' : r ? 'escort' : 'race' };
  }
}

/* ------------------------------ LKW ------------------------------ */
export class Haulage {
  constructor() { this.msgs = []; this.shift = 3; this.reset(); }
  reset() { this.job = null; this.msgs.length = 0; this.leftT = 0; this.fines = 0; this.done = false; this.drops = 0; this.misses = 0; this.earned = 0; }
  /** the next drop: the first Ausfahrt at least 1.2 km ahead (the road is only built a few km ahead) */
  start(player, land, cargo) {
    const ahead = land.junctions.filter((j) => j.exit && j.exit.s0 > player.s + 1200 * PACE).sort((a, b) => a.exit.s0 - b.exit.s0);
    const j = ahead[0]; if (!j) return false;
    const km = (j.exit.s0 - player.s) / PACE / 1000;
    this.job = { j, km, limit: Math.round(km / 92 * 3600 + 35), t: 0, cargo };
    this.msgs.push({ title: `JOB ${this.drops + 1}/${this.shift}: ${cargo}`, sub: `Exit ${j.no} ${j.name} · ${km.toFixed(1)} km`, kind: 'good' });
    return true;
  }
  /** after a revive: keep the job unless its exit is behind or too close to make, then hand out the next one (no penalty) */
  resume(player, land, cargo) {
    const b = this.job; if (b && b.j.exit.s0 > player.s + 250 * PACE) return true;
    const t = b ? b.t : 0, c = b ? b.cargo : cargo; this.job = null;
    if (!this.start(player, land, c)) return false; this.job.t = Math.min(t, this.job.limit * 0.5); return true;
  }
  /** the player took an exit (main.js reports it); returns true when that was the drop */
  exit(j, damage) {
    const b = this.job; if (!b || this.done) return false;
    if (j !== b.j) return false;
    const late = b.t > b.limit, pay = Math.max(500, Math.round((late ? 2500 : 4500 + (b.limit - b.t) * 25) * (1 - damage / 150)));
    this.drops++; this.earned += pay; this.job = null;
    if (this.drops >= this.shift) {
      const bonus = 3000 + (this.misses ? 0 : 2000);
      this.done = true; this.msgs.push({ title: 'SHIFT COMPLETE!', sub: `${this.drops} drops · bonus +${bonus}`, kind: 'good', pts: pay + bonus, finish: true, stat: 'deliveries' });
    } else this.msgs.push({ title: late ? 'DELIVERED LATE' : 'DELIVERED!', sub: `${b.cargo} · +${pay} · on-ramp back to the A 9`, kind: late ? '' : 'good', pts: pay, stat: 'deliveries' });
    return true;
  }
  update(dt, player, ctx) {
    const b = this.job; if (!b || this.done) return null; b.t += dt;
    // lorries stay out of the left lane on a three-lane Autobahn
    if (ctx.onA && player.x < LANES[0] + 1.4 && player.v > 10) { this.leftT += dt; if (this.leftT > 4) { this.leftT = -6; this.fines++; this.msgs.push({ title: 'LKW-ÜBERHOLVERBOT', sub: 'No lorries in the left lane · −300', kind: 'bad', pts: -300 }); } }
    else this.leftT = Math.min(this.leftT, 0) + 0;
    const left = (b.j.exit.s0 - player.s) / PACE / 1000, tl = b.limit - b.t;
    if (left < -1.5 && ctx.onA) {   // missed the drop: one more chance with the next exit, the second miss ends the shift
      this.misses++; this.job = null;
      if (this.misses >= 2) { this.done = true; this.msgs.push({ title: 'AUSFAHRT VERPASST', sub: `Exit ${b.j.no} is behind you · shift over`, kind: 'bad', finish: true, fail: true }); }
      else this.msgs.push({ title: 'AUSFAHRT VERPASST', sub: `Exit ${b.j.no} is behind you · −1000, next drop coming`, kind: 'bad', pts: -1000 });
      return null;
    }
    return { title: `→ EXIT ${b.j.no} ${b.j.name.toUpperCase()}`, sub: `${this.drops + 1}/${this.shift} · ${Math.max(0, left).toFixed(1)} km · ${tl >= 0 ? fmtT(tl) : '+' + fmtT(-tl)}`, bar: clamp(1 - left / b.km, 0, 1), kind: tl < 0 ? 'warn' : 'escort' };
  }
}

/* ------------------------------ DRIFT ------------------------------ */
const GATE = { mat: null, pole: null };
const FLARE = {};
export class Drift {
  constructor() { this.msgs = []; this.zones = []; this.reset(); }
  reset() { if (this.lead) { this.lead.mesh.parent?.remove(this.lead.mesh); this.lead = null; } if (this.chaser) { this.chaser.mesh.parent?.remove(this.chaser.mesh); this.chaser = null; } this.battle = null; this.tandem = 0; this.tandemT = 0; this.tandemBest = 0; this.cur = 0; this.dt = 0; this.chain = 0; this.grace = 0; this.total = 0; this.clock = 120; this.best = 0; this.msgs.length = 0; this.angle = 0; this.signed = 0;
    for (const z of this.zones) { z.gate?.parent?.remove(z.gate); for (const o of z.crowd || []) o.parent?.remove(o); } this.zones = []; this.scanI = 0; this.C = null; this.banked = 0; this.idle = 0; this.low = 0; this.hint = ''; this.hintT = 0; this.zoneN = 0; this.failed = false; }
  /** a hit or leaving the road: the drift being built is lost */
  fail() { if (this.cur > 0) this.msgs.push({ title: 'DRIFT VERLOREN', sub: `−${Math.round(this.cur)}`, kind: 'bad' }); this.cur = 0; this.dt = 0; this.chain = 0; this.grace = 0; this.failed = true;
    const z = this._zone(); if (z) z.hit = true; }
  _say(h, t = 2.6) { if (this.hint === h && this.hintT > 0) return; this.hint = h; this.hintT = t; }
  // drift zones: bends tight enough to slide through, found on the road ahead and marked with a gate
  _scan() {
    const C = this.C, P = C.path; let i = Math.max(this.scanI, C.loc.i + 10);
    while (i < P.n - 8) {
      if (Math.abs(P.K[i]) > 1 / 130) {
        let j = i, quiet = 0; while (j < P.n - 2 && quiet < 6 && P.D[j] - P.D[i] < 320) { quiet = Math.abs(P.K[j]) > 1 / 200 ? 0 : quiet + 1; j++; }
        if (j >= P.n - 2) break;   // not generated far enough yet
        const b = j - quiet; if (P.D[b] - P.D[i] >= 32 && (!this.zones.length || P.D[i] - this.zones[this.zones.length - 1].Db > 120)) this._addZone(Math.max(0, i - 3), b + 2);
        i = j;
      } else i++;
    }
    this.scanI = i;
  }
  _addZone(a, b) {
    const C = this.C, P = C.path, z = { a, b, Da: P.D[a], Db: P.D[b], t: 0, dtime: 0, ang: 0, spd: 0, off: 0, hit: false, done: false, n: ++this.zoneN };
    if (!GATE.mat) {
      GATE.mat = new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
        for (let k = 0; k < 32; k++) { g.fillStyle = k % 2 ? '#111' : '#fff'; g.fillRect(k * 16, 0, 16, 8); g.fillStyle = k % 2 ? '#fff' : '#111'; g.fillRect(k * 16, 56, 16, 8); }
        g.fillStyle = '#e8172a'; g.fillRect(0, 8, 512, 48); g.fillStyle = '#fff'; g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DRIFT ZONE · JUDGES', 256, 33);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), side: THREE.DoubleSide });
      GATE.pole = new THREE.MeshStandardMaterial({ color: 0xe8172a, roughness: 0.5 });
    }
    const g = new THREE.Group(), w = (C.hw || 4.25) * 2 + 3;
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5.2, 8), GATE.pole); p.position.set(sd * w / 2, 2.6, 0); g.add(p); }
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), GATE.mat); ban.position.y = 5.0; g.add(ban);
    const v = P.at(a, 0); g.position.copy(v); g.rotation.y = -P.heading(a); C.group.add(g); z.gate = g;
    if (this.crowd) {   // the touge: people line the outside of every zone, some with flares
      z.crowd = []; const hw = C.hw || 4.25;
      for (let k = 0; k < 18; k++) { const i = Math.min(P.n - 1, a + 2 + ((k * 7) % Math.max(3, b - a))), sd = k % 3 === 0 ? -1 : 1, lat = sd * (hw + 3 + Math.random() * 3.5);
        const o = this.crowd(), q = P.at(i, lat); o.position.set(q.x, q.y, q.z); o.rotation.y = -P.heading(i) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.random() - 0.5) * 0.6; C.group.add(o); z.crowd.push(o);
        if (k % 4 === 0) { FLARE.m = FLARE.m || new THREE.MeshBasicMaterial({ color: 0xff3a1a }); FLARE.g = FLARE.g || new THREE.SphereGeometry(0.12, 6, 4); const f = new THREE.Mesh(FLARE.g, FLARE.m); f.position.set(0.35, 1.7, 0.1); o.add(f); } }
    }
    this.zones.push(z);
  }
  _zone() { const C = this.C; if (!C) return null; const d = C.loc.along; return this.zones.find((z) => !z.done && d >= z.Da && d <= z.Db) || null; }
  _judge(z) {
    z.done = true; if (z.t < 0.5) return;
    const frac = z.dtime / z.t, ang = z.ang / Math.max(z.dtime, 0.01), kmh = z.spd / z.t * 3.6, j = () => (Math.random() - 0.5) * 0.8;
    if (frac < 0.15) { this.msgs.push({ title: 'ZONE · NO SCORE', sub: 'the judges wanted to see a slide', kind: 'bad' }); return; }
    const sc = [clamp((ang - 10) / 38 * 10 + j(), 0, 10), clamp(frac * 11 - z.off / z.t * 12 - (z.hit ? 4 : 0) + j(), 0, 10), clamp(kmh / 70 * 10 * (0.4 + 0.6 * frac) + j(), 0, 10)].map((x) => Math.round(x * 10) / 10);
    const sum = sc[0] + sc[1] + sc[2], pts = Math.round(sum * sum * 12 * (this.kind === 'touge' ? 1.5 : 1));
    this.total += pts; this.clock += 4;
    this.msgs.push({ title: `${sum >= 26 ? 'PERFECT ZONE' : sum >= 20 ? 'GREAT ZONE' : 'ZONE'} · ${sc.map((x) => x.toFixed(1)).join(' · ')}`, sub: `angle · line · style · +${pts} · +4 s`, kind: 'good', pts, stat: 'zones' });
  }
  // tandem: a lead car drifts every bend ahead of you. Slide right behind it, at about its angle, for a
  // tandem bonus that grows the closer you are. It waits if you fall back.
  _tandem(dt, veh, drifting, deg) {
    const C = this.C, P = C.path, here = C.loc.along;
    if (!this.lead) { const mesh = this.factory.create('m3'); mesh.rotation.order = 'YXZ'; C.group.add(mesh); this.lead = { mesh, d: here + 28, v: Math.max(15, veh.speed), ang: 0, smoke: 0 };
      this.msgs.push({ title: 'TANDEM', sub: 'Follow the lead car · slide right behind it, same angle', kind: 'good' }); }
    const L = this.lead, gap = L.d - here - 4.5;
    let k = 0; for (let q = 0; q <= 64; q += 8) k = Math.max(k, Math.abs(P.K[C._idx(L.d + q)]));
    let vt = clamp(Math.sqrt(4.0 / Math.max(k, 1e-4)), 13, 30);
    if (gap > 40) vt *= clamp(1 - (gap - 40) / 50, 0.3, 1); else if (gap < -2) vt = Math.max(vt, veh.speed + 7); else if (gap < 5) vt += 3;   // passed: he takes the lead back
    L.v += clamp(vt - L.v, -6 * dt, (gap < -2 ? 6 : 3.2) * dt); L.d += L.v * dt;
    const i = C._idx(L.d), dh = ((P.heading(Math.min(P.n - 1, i + 4)) - P.heading(Math.max(0, i - 4)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const want = Math.abs(dh) > 0.05 ? Math.sign(dh) * 0.62 : 0; L.ang += (want - L.ang) * Math.min(1, dt * 2.2);
    const p = C._pt(L.d, 0), m = L.mesh; m.position.set(p.x, p.y, p.z); m.rotation.y = -(p.head + L.ang);
    const u = m.userData; if (u.wheels) for (const w of u.wheels) w.rotation.z -= L.v * dt / (u.wheelR || 0.33); this.leadSmoke = Math.abs(L.ang) > 0.25 ? { x: p.x, s: p.s, head: p.head, v: L.v } : null;
    // the tandem: behind it, close, both sliding the same way
    const lAng = Math.abs(L.ang) * 57.3, same = Math.sign(this.signed || 0) === Math.sign(L.ang) || Math.abs(L.ang) < 0.1;
    const on = drifting && lAng > 15 && gap > -1 && gap < 16 && same && Math.abs(deg - lAng) < 22;
    if (on) { const close = clamp(1 - gap / 16, 0, 1); this.tandemT += dt; const pts = dt * (90 + 260 * close) * (1 + this.chain * 0.5); this.tandem += pts; this.cur += pts * 0.5; }
    else if (this.tandemT > 0) { if (this.tandemT > 1.5) this.msgs.push({ title: this.tandemT > 5 ? 'PERFECT TANDEM' : 'TANDEM', sub: `${this.tandemT.toFixed(1)} s on his door · +${Math.round(this.tandem)}`, kind: 'good', pts: Math.round(this.tandem), stat: 'tandems' });
      this.tandemBest = Math.max(this.tandemBest, this.tandemT); this.tandemT = 0; this.tandem = 0; }
    if (gap < -2 && !this.passedMsg) { this.passedMsg = true; this.msgs.push({ title: 'YOU PASSED HIM', sub: 'Let him lead: the tandem counts from behind', kind: '' }); } else if (gap > 4) this.passedMsg = false;
    if (on) return { title: `TANDEM · ${this.tandemT.toFixed(1)} s`, sub: `${Math.max(0, gap).toFixed(1)} m · ${Math.round(deg)}° vs ${Math.round(lAng)}° · ${Math.max(0, Math.ceil(this.clock))} s`, bar: clamp(1 - gap / 16, 0, 1), kind: 'race' };
    if (gap > 30) return { title: 'TANDEM · CATCH HIM', sub: `${Math.round(gap)} m ahead · ${Math.max(0, Math.ceil(this.clock))} s`, bar: clamp(1 - gap / 120, 0, 1), kind: 'warn' };
    return null;
  }
  // drift battle: two runs against a rival. Run 1 you lead and he chases, run 2 he leads and you chase
  // (the tandem). The judges score both runs; the rival's runs depend on how good he is.
  _battle(dt, veh, drifting, deg) {
    const B = this.battle, C = this.C, P = C.path, here = C.loc.along;
    if (B.phase === 1) {
      if (!this.chaser) { const mesh = this.factory.create(B.rival.kind); mesh.userData.paint?.color.setHex(B.rival.col); mesh.rotation.order = 'YXZ'; C.group.add(mesh); this.chaser = { mesh, d: here - 12, ang: 0 }; }
      const ch = this.chaser; ch.d += (Math.max(0, here - 9 - ch.d) * 1.6 + veh.speed * 0.98) * dt * (ch.d < here - 9 ? 1 : 0.6); ch.ang += ((drifting ? this.signed / 57.3 : 0) * 0.95 - ch.ang) * Math.min(1, dt * 2.5);
      const p = C._pt(ch.d, 0), m = ch.mesh; m.position.set(p.x, p.y, p.z); m.rotation.y = -(p.head + ch.ang); const u = m.userData; if (u.wheels) for (const w of u.wheels) w.rotation.z -= veh.speed * dt / (u.wheelR || 0.33);
      if (this.clock <= B.half) {   // run 1 over: score it, swap roles
        B.me1 = Math.round(this.total + this.cur); B.him1 = Math.round(B.rival.lead * (0.88 + Math.random() * 0.24)); this.total = 0; this.cur = 0; this.chain = 0; B.phase = 2;
        this.chaser.mesh.parent?.remove(this.chaser.mesh); this.chaser = null;
        this.msgs.push({ title: `RUN 1 · ${B.me1 > B.him1 ? 'YOURS' : B.rival.name.toUpperCase() + "'S"}`, sub: `you ${B.me1.toLocaleString('en')} · ${B.rival.name} ${B.him1.toLocaleString('en')} · now chase him`, kind: B.me1 > B.him1 ? 'good' : 'bad' });
      }
      return { title: `BATTLE · RUN 1 · LEAD`, sub: `${Math.round(this.total + this.cur).toLocaleString('en')} · ${B.rival.name} chasing · ${Math.max(0, Math.ceil(this.clock - B.half))} s`, bar: clamp((this.clock - B.half) / B.half, 0, 1), kind: 'race' };
    }
    if (!this.lead) { this._tandem(0, veh, false, 0); this.lead.mesh.userData.paint?.color.setHex(B.rival.col); this.msgs.length = Math.max(0, this.msgs.length - 1); }
    const tp = this._tandem(dt, veh, drifting, deg), me2 = Math.round(this.total + this.cur + this.tandem);
    return tp ? { ...tp, title: `BATTLE · RUN 2 · ${tp.title}` } : { title: 'BATTLE · RUN 2 · CHASE', sub: `${me2.toLocaleString('en')} · stay on ${B.rival.name}'s door · ${Math.max(0, Math.ceil(this.clock))} s`, bar: clamp(this.clock / B.half, 0, 1), kind: 'race' };
  }
  /** the drift battle's result, once the clock is out */
  verdict() { const B = this.battle; if (!B || B.phase !== 2) return null; B.me2 = Math.round(this.total + this.cur + this.tandem); B.him2 = Math.round(B.rival.chase * (0.88 + Math.random() * 0.24));
    const me = B.me1 + B.me2, him = B.him1 + B.him2; return { win: me > him, me, him, ...B }; }
  update(dt, veh, C = null) {
    this.clock -= dt;
    if (C && C !== this.C) { this.C = C; this.scanI = 0; }
    const sp = veh.speed, beta = Math.asin(clamp(veh.w / Math.max(sp, 1), -1, 1)), deg = Math.abs(beta) * 57.3;
    this.angle = deg; this.signed = sp > 3 ? beta * 57.3 : 0;
    const drifting = sp > 9 && deg > 12 && deg < 100 && !veh.rolling;
    if (drifting) { this.cur += dt * sp * Math.min(deg, 60) * 0.6 * (1 + this.chain * 0.5); this.dt += dt; this.grace = 1.1; }
    else if (this.cur > 0) {
      this.grace -= dt;
      if (this.grace <= 0) {   // drift over: bank it; a short one does not count towards the chain
        const pts = Math.round(this.cur);
        if (this.dt > 0.7) { if (pts > this.best) this.newBest = pts; this.total += pts; this.best = Math.max(this.best, pts); this.chain = Math.min(5, this.chain + 1); this.clock += Math.min(4, pts / 1500); this.banked++;
          this.msgs.push({ title: pts > 6000 ? 'MEGA DRIFT!' : pts > 2500 ? 'GREAT DRIFT' : 'DRIFT', sub: `+${pts}${this.chain > 1 ? ` · ×${(1 + (this.chain - 1) * 0.5).toFixed(1)} chain` : ''}`, kind: 'good', pts }); }
        else this.chain = 0;
        this.cur = 0; this.dt = 0;
      }
    } else if (sp > 9) { this.grace -= dt; if (this.grace < -2.5) this.chain = 0; }
    // the guide: what to try next, from what the car is doing
    this.hintT -= dt; if (this.hintT <= 0) this.hint = '';
    this.idle = !drifting && sp > 11 ? this.idle + dt : 0; this.low = drifting && deg < 20 ? this.low + dt : 0;
    const learning = this.banked < 6;
    if (this.failed) { this.failed = false; this._say('Countersteer: steer the way the tail slides', 3); }
    else if (drifting && deg > 68) this._say('Too much angle: ease off the gas, countersteer', 1.5);
    else if (learning && this.low > 0.8) this._say('Hold the gas to swing the tail wider');
    else if (learning && this.idle > 4) { this._say('Into a bend: tap HANDBRAKE and steer in', 3.5); this.idle = 0; }
    else if (learning && drifting && deg > 25 && deg < 60 && this.dt > 1.2) this._say('Good angle, hold it!', 1.5);
    if (this.kind === 'battle' && this.C && this.factory) { const bp = this._battle(dt, veh, drifting, deg); if (bp) return bp; }
    if (this.kind === 'tandem' && this.C && this.factory) { const tp = this._tandem(dt, veh, drifting, deg); if (tp) return tp; }
    // zones
    if (this.C) {
      this._scan(); const z = this._zone();
      if (z) { if (!z.t) this.msgs.push({ title: 'DRIFT ZONE', sub: 'three judges are watching', kind: '' });
        z.t += dt; z.spd += sp * dt; if (drifting) { z.dtime += dt; z.ang += Math.min(deg, 70) * dt; } if (Math.abs(this.C.loc.lat) > (this.C.hw || 4.25) + 0.5) z.off += dt; }
      const here = this.C.loc.along;
      for (const q of this.zones) if (!q.done && here > q.Db) this._judge(q);
      for (const q of this.zones) if (q.gate && here > q.Db + 300) { q.gate.parent?.remove(q.gate); q.gate = null; for (const o of q.crowd || []) o.parent?.remove(o); q.crowd = null; }
      this.zones = this.zones.filter((q) => q.gate || !q.done);
      if (z) return { title: `DRIFT ZONE · ${Math.round(z.dtime / Math.max(z.t, 0.01) * 100)}% sliding`, sub: `${Math.round(deg)}° · ${Math.max(0, Math.round(z.Db - here))} m · ${Math.max(0, Math.ceil(this.clock))} s`, bar: clamp((here - z.Da) / (z.Db - z.Da), 0, 1), kind: 'escort' };
    }
    return { title: this.cur > 0 ? `DRIFT ${Math.round(this.cur)}` : `DRIFT · ${Math.round(this.total).toLocaleString('en')}`, sub: `${Math.round(deg)}° · ×${(1 + this.chain * 0.5).toFixed(1)} · ${Math.max(0, Math.ceil(this.clock))} s`, bar: Math.max(0, this.clock) / 120, kind: this.cur > 0 ? 'race' : this.clock < 15 ? 'warn' : 'escort' };
  }
}

/* ------------------------------ BOUNTY HUNTER ------------------------------ */
// Five wanted cars, one after the other, each worth more than the last. Catch up and ram it until it
// gives up (or knock it out with one big hit); each target has a time limit and gets away if it pulls
// more than 1.2 km ahead. Three getaways and the contract is over. Hitting other cars costs money.
const MARK = { geo: null, mat: null };
export class Bounty {
  constructor(traffic) { this.T = traffic; this.msgs = []; this.reset(); }
  reset() { this._unmark(); if (this.car) this.car.gone = true; this.car = null; this.ev = null; this.next = 4; this.idx = 0; this.caught = 0; this.escaped = 0; this.earned = 0; this.done = false; this.msgs.length = 0; this.clk = 0; this.hitT = -9; }
  get total() { return 5; }
  _mark(c) {
    if (!MARK.geo) { MARK.geo = new THREE.OctahedronGeometry(0.42); MARK.geo.scale(1, 1.5, 1); MARK.mat = new THREE.MeshBasicMaterial({ color: 0xff2a2a }); }
    const m = new THREE.Mesh(MARK.geo, MARK.mat); m.position.y = (c.mesh.userData.H || 1.5) + 1.4; m.name = 'wanted'; c.mesh.add(m); this.mark = m;
  }
  _unmark() { if (this.mark) { this.mark.parent?.remove(this.mark); this.mark = null; } }
  /** the player hit a car: the target loses a life, anyone else costs money */
  hit(c, strength = 1) {
    if (this.done) return;
    if (c === this.car && this.ev) { if (strength > 0.2 && this.clk - this.hitT > 0.6) { this.hitT = this.clk; this.ev.hp--; this.msgs.push({ title: this.ev.hp > 0 ? 'HIT!' : 'TAKEN DOWN!', sub: this.ev.hp > 0 ? `${this.ev.hp} more` : '', kind: 'good' }); } return; }
    if (c.touched || strength < 0.3) return; c.touched = true;
    this.msgs.push({ title: 'COLLATERAL', sub: 'You hit an innocent driver · −250', kind: 'bad', pts: -250, ok: false });
  }
  update(dt, player, ctx) {
    this.clk += dt; if (this.done) return null;
    if (this.mark) this.mark.rotation.y += dt * 3;
    if (!this.ev) {
      if (!ctx.running) return null;
      this.next -= dt; if (this.next <= 0 && player.v > 60 / KMH) this._spawn(player, ctx);
      return this.ev ? null : { title: `BOUNTY ${this.idx + 1}/${this.total}`, sub: `${this.caught} caught · ${3 - this.escaped} ♥ · next target coming`, bar: 0, kind: 'escort' };
    }
    const e = this.ev, c = this.car; e.t += dt;
    if (!c || c.gone) { this._unmark(); this.ev = null; this.car = null; this.next = 4; return null; }
    const ds = (c.s - player.s) / PACE;
    if (c.crashed || e.hp <= 0) {   // taken down: it stops on the spot and the bounty is paid
      c.crashed = true; c.vd = 0; c.rival = 'leaving'; this._unmark(); this.car = null; this.ev = null; this.caught++; this.idx++; this.earned += e.pay;
      const last = this.idx >= this.total;
      this.msgs.push({ title: last ? 'ALL BOUNTIES COLLECTED!' : 'BOUNTY COLLECTED!', sub: `${e.name} · +${e.pay}${last ? ' · +5000' : ''}`, kind: 'good', pts: e.pay + (last ? 5000 : 0), ok: true, finish: last , stat: 'bounties' });
      if (last) this.done = true; this.next = rand(5, 8); return null;
    }
    if (ds > 1200 || e.t > e.limit) {
      c.rival = 'leaving'; this._unmark(); this.car = null; this.ev = null; this.escaped++; this.idx++; this.next = rand(5, 8);
      const over = this.escaped >= 3 || this.idx >= this.total; if (over) this.done = true;
      this.msgs.push({ title: 'GOT AWAY', sub: over ? 'Contract over' : `${e.name} escaped · ${3 - this.escaped} ♥ left`, kind: 'bad', ok: false, finish: over, fail: this.caught === 0 });
      return null;
    }
    return { title: `WANTED · ${e.name}`, sub: `${e.pay} € · ${Math.max(0, Math.round(ds))} m · ${'◆'.repeat(e.hp)} · ${Math.ceil(e.limit - e.t)} s`, bar: 1 - e.hp / e.hp0, kind: 'chase' };
  }
  _spawn(player, ctx) {
    const T = this.T, s = player.s, NAMES = ['“DER SCHATTEN”', 'DIE BRÜDER K.', '“TURBO-TONI”', 'MAX “BLITZ” M.', 'THE BARON'];
    for (const d of [280, 240, 320, 360, 200]) for (const l of [0, 1, 2]) {
      const at = s + d * PACE; if (!T._free(l, at, 22, 90)) continue;
      const vd = Math.min(ctx.vmax * rand(0.84, 0.93), (190 + this.idx * 15 + rand(0, 20)) / KMH), hp = 2 + Math.min(3, this.idx);
      this.car = T.add(SPEEDERS[(Math.random() * SPEEDERS.length) | 0], l, at, vd * 0.95, { rival: true, vd, lcDur: 0.9, passed: true, suspect: true, bounty: true });
      this.ev = { t: 0, hp, hp0: hp, limit: 100, name: NAMES[this.idx % NAMES.length], pay: 3000 + this.idx * 1500 };
      this._mark(this.car);
      this.msgs.push({ title: 'NEW TARGET', sub: `${this.ev.name} · ${Math.round(vd * KMH)} km/h · ${this.ev.pay} €`, kind: 'good' });
      return;
    }
    this.next = 2;
  }
}

/* ------------------------------ TAXI / HITCHHIKERS ------------------------------ */
// On the country road. A fare waits at the roadside ahead (a person and a yellow beam): pull up next
// to them and stop. They name a place a few km on; drive there and stop at the beam. The fare pays
// for the distance, a bonus for being quick and a tip for a smooth ride (hits, hard braking and big
// slides cost comfort). Passenger types change the rules a little. In the plain Landstraße mode the
// same class runs hitchhikers: no clock, no penalty for driving past.
const FARES = [
  { kind: 'BUSINESS', sub: 'in a hurry', time: 0.8, comfort: 0.6, pay: 1.3 },
  { kind: 'GRANNY', sub: 'nervous passenger', time: 1.5, comfort: 2, pay: 1.1 },
  { kind: 'TOURIST', sub: 'enjoying the view', time: 1.2, comfort: 1, pay: 1 },
  { kind: 'STUDENT', sub: 'short of cash', time: 1.1, comfort: 0.5, pay: 0.7 },
  { kind: 'ROCKSTAR', sub: 'wants it fast and wild', time: 0.75, comfort: -1, pay: 1.6 },
];
const HITCH_PLACES = ['Freiburg', 'Titisee', 'the lake', 'the next village', 'the station', 'my farm', 'the campsite', 'the ski lift'];
const PPL = { mats: null };
function pplMats() {
  if (!PPL.mats) PPL.mats = { skin: new THREE.MeshStandardMaterial({ color: 0xe0b08a, roughness: 0.8 }), shirt: [0xd23b3b, 0x2d6fd6, 0x2f9e57, 0xe0a020, 0x8a4fc4].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })),
    legs: new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.9 }), beam: new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.32, depthWrite: false }), bag: new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.9 }) };
  return PPL.mats;
}
function person(hitch) {
  const M = pplMats(), g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  for (const x of [-0.11, 0.11]) add(new THREE.BoxGeometry(0.14, 0.85, 0.16), M.legs, x, 0.43, 0);
  add(new THREE.BoxGeometry(0.42, 0.6, 0.24), M.shirt[(Math.random() * M.shirt.length) | 0], 0, 1.15, 0);
  add(new THREE.SphereGeometry(0.13, 10, 8), M.skin, 0, 1.6, 0);
  add(new THREE.BoxGeometry(0.11, 0.55, 0.12), M.skin, -0.27, 1.12, 0);
  const arm = add(new THREE.BoxGeometry(0.11, 0.55, 0.12), M.skin, 0.27, 1.12, 0); arm.geometry.translate(0, -0.25, 0); arm.position.y = 1.4; g.userData.arm = arm;
  if (hitch) add(new THREE.BoxGeometry(0.36, 0.5, 0.2), M.bag, -0.2, 1.15, 0.2);
  const beam = add(new THREE.CylinderGeometry(0.9, 0.9, 30, 16, 1, true), M.beam, 0, 15, 0); g.userData.beam = beam;
  return g;
}
function beamOnly() { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 40, 20, 1, true), pplMats().beam); b.position.y = 20; g.add(b); g.userData.beam = b; return g; }

const STREETS = ['Hauptstraße', 'Bahnhofstraße', 'Marktplatz', 'Kirchgasse', 'Schillerstraße', 'Goethestraße', 'Lindenallee', 'Rathausplatz', 'Mühlweg', 'Schlossberg'];
export class Taxi {
  constructor() { this.msgs = []; this.objs = []; this.reset(); }
  reset(country = null, hitch = false) {
    this._clear(); this.C = country; this.hitch = hitch; this.state = 'idle'; this.msgs.length = 0;
    this.clock = 240; this.fares = 0; this.earned = 0; this.best = 0; this.next = hitch ? 900 + Math.random() * 1200 : 0; this.wait = 0; this.comfort = 100; this.fare = null;
  }
  _clear() { for (const o of this.objs) o.parent?.remove(o); this.objs.length = 0; this.pickup = this.dest = null; this.rt = null; if (this.C?.open) this.C.drawRoute(null); }
  /* ---- the open-world city: fares anywhere on the grid, turn-by-turn directions ---- */
  _cput(obj, sp) { obj.position.set(sp.x, 0.15, -sp.s); obj.rotation.y = Math.atan2(sp.fx, -sp.fs) - Math.PI / 2; this.C.group.add(obj); this.objs.push(obj); return { obj, sp }; }
  _cityUpdate(dt, veh) {
    const C = this.C, kmh = veh.speed * 3.6; this.clock -= dt;
    for (const o of this.objs) { const a = o.userData.arm; if (a) a.rotation.z = Math.PI * 0.75 + Math.sin(performance.now() / 180) * 0.35; }
    const target = this.state === 'seek' ? this.pickup : this.state === 'ride' ? this.dest : null;
    if (target && ((this.rtT = (this.rtT || 0) - dt) <= 0)) { this.rtT = 0.8; this.rt = C.route(veh, target.sp); C.drawRoute(this.rt); }
    if (this.state === 'idle') {
      const sp = C.spot(veh.x, veh.s, 180, 520); if (!sp) return null;
      this.fare = FARES[(Math.random() * FARES.length) | 0]; this.pickup = this._cput(person(false), sp); this.state = 'seek'; this.wait = 0; this.waitT = 0; this.rtT = 0;
      this.msgs.push({ title: '📻 DISPATCH · NEW FARE', sub: `${sp.street} ${sp.no} · ${this.fare.kind} · ${this.fare.sub}`, kind: '', radio: true });
    } else if (this.state === 'seek') {
      const d = Math.hypot(veh.x - this.pickup.sp.x, veh.s - this.pickup.sp.s); this.waitT += dt;
      if (this.waitT > 75) { this._clear(); this.state = 'idle'; this.msgs.push({ title: 'FARE CANCELLED', sub: 'they called someone else', kind: 'bad' }); }
      else if (d < 9 && kmh < 4) { this.wait += dt;
        if (this.wait > 1) { this.wait = 0; this.pickup.obj.parent?.remove(this.pickup.obj);
          const sp = C.spot(veh.x, veh.s, 450, 1200); this.dest = this._cput(beamOnly(), sp); this.rt = C.route(veh, sp); C.drawRoute(this.rt); this.rtT = 0.8;
          const dist = this.rt.len; this.start = 0; this.dist = dist; this.t = 0; this.bumped = false; this.allowed = dist / 11 * this.fare.time + 10; this.comfort = 100; this.lastV = veh.speed; this.state = 'ride';
          this.msgs.push({ title: 'PASSENGER ON BOARD', sub: `${sp.street} ${sp.no} · ${(dist / 1000).toFixed(1)} km`, kind: 'good' }); } }
      else this.wait = 0;
    } else if (this.state === 'ride') {
      this.t += dt;
      const brake = (this.lastV - veh.speed) / Math.max(dt, 1e-3); this.lastV = veh.speed;
      const k = Math.max(0, this.fare.comfort), slide = Math.abs(veh.w) > 2.2 && veh.speed > 8;
      if (brake > 8 || slide || Math.abs(veh.ay || 0) > 7.5) this.comfort = Math.max(0, this.comfort - dt * 9 * k);
      if (this.fare.comfort < 0 && (slide || kmh > 80)) this.comfort = Math.min(100, this.comfort + dt * 6);
      if (Math.hypot(veh.x - this.dest.sp.x, veh.s - this.dest.sp.s) < 11 && kmh < 4) this._drop(1);
    }
    return this._cpill();
  }
  _cpill() {
    const clk = ` · ⏱ ${Math.max(0, Math.ceil(this.clock))} s`, ARW = { left: '↰', right: '↱', uturn: '⮌', arrive: '⬆' };
    const nav = () => { if (!this.rt) return ''; const ins = this.C.instruction(this.rt), m = Math.max(0, Math.round(ins.in / 10) * 10);
      return ins.turn === 'arrive' ? `${ARW.arrive} ${m < 20 ? 'stop here' : m + ' m'}` : `${ARW[ins.turn]} ${ins.turn === 'uturn' ? 'turn round' : ins.turn} ${m < 15 ? 'now' : 'in ' + m + ' m'}`; };
    if (this.state === 'seek') return { title: `PICK UP · ${this.fare.kind}`, sub: `${nav()}${clk}`, bar: clamp(this.waitT / 75, 0, 1), kind: '' };
    if (this.state === 'ride') { const left = Math.ceil(this.allowed - this.t), d = this.rt ? this.rt.len : 0;
      return { title: `DROP OFF · ${(d / 1000).toFixed(1)} km`, sub: `${nav()} · ${left >= 0 ? left + ' s' : 'late'} · 🙂 ${Math.round(this.comfort)}%${clk}`, bar: clamp(1 - d / this.dist, 0, 1), kind: this.comfort < 40 || left < 0 ? 'bad' : 'good' }; }
    return { title: `TAXI · ${this.earned.toLocaleString('en')}`, sub: `${this.fares} fares${clk}`, bar: 0, kind: '' };
  }
  _put(obj, d, lat) {
    const C = this.C, P = C.path, i = C._idx(d), v = P.at(i, lat);
    obj.position.copy(v); obj.rotation.y = -P.heading(i) - Math.PI / 2; C.group.add(obj); this.objs.push(obj); return { obj, d, i };
  }
  /** spawn a fare at the roadside ahead */
  _spawn(along) {
    const f = FARES[(Math.random() * FARES.length) | 0];
    this.fare = this.hitch ? { kind: 'HITCHHIKER', sub: 'thumb out', time: 1.3, comfort: 1, pay: 0.8 } : f;
    this.pickup = this._put(person(this.hitch), along + (this.hitch ? 450 : 320 + Math.random() * 280), 4.25 + 1.3);
    if (this.hitch) this.pickup.obj.userData.beam.visible = false;
    this.state = 'seek';
    // the dispatcher on the radio: where, who, how far
    if (!this.hitch) this.msgs.push({ title: '📻 DISPATCH · NEW FARE', sub: `${STREETS[(Math.random() * STREETS.length) | 0]} · ${this.fare.kind} · ${this.fare.sub} · ${Math.round(this.pickup.d - along)} m ahead`, kind: '', radio: true });
  }
  /** the player hit something or slid hard: the passenger notices */
  hit(dv) { if (this.state !== 'ride' || dv < 1) return; this.bumped = true; const k = this.fare.comfort; if (k < 0) return; this.comfort = Math.max(0, this.comfort - Math.min(40, dv * 6) * k); if (dv > 3) this.msgs.push({ title: 'HEY!', sub: 'the passenger is not amused', kind: 'bad' }); }
  get active() { if (this.C?.open) return true; return this.state === 'ride' || this.state === 'seek' && (!this.hitch || this.pickup && this.pickup.d - this.C.loc.along < 300); }
  update(dt, veh) {
    const C = this.C; if (!C) return null; if (C.open) return this._cityUpdate(dt, veh);
    const along = C.loc.along, lat = C.loc.lat, kmh = veh.speed * 3.6;
    if (!this.hitch) this.clock -= dt;
    for (const o of this.objs) { const a = o.userData.arm; if (a) a.rotation.z = Math.PI * 0.75 + Math.sin(performance.now() / 180) * 0.35; }
    if (this.state === 'idle') { if (this.hitch) { this.next -= veh.speed * dt; if (this.next <= 0) this._spawn(along); } else this._spawn(along); }
    else if (this.state === 'seek') {
      const d = this.pickup.d - along;
      if (d < -60) {   // drove past
        this._clear(); this.state = 'idle';
        if (this.hitch) this.next = 1500 + Math.random() * 2000; else this.msgs.push({ title: 'MISSED FARE', sub: 'they will call someone else', kind: 'bad' });
      } else if (Math.abs(d) < 12 && lat > -0.5 && kmh < 4) {
        this.wait += dt;
        if (this.wait > 1) {   // on board: name a destination
          this.wait = 0; this.pickup.obj.parent?.remove(this.pickup.obj);
          const dist = this.hitch ? 1400 + Math.random() * 1200 : 1500 + Math.random() * 1800, place = HITCH_PLACES[(Math.random() * HITCH_PLACES.length) | 0];
          this.dest = this._put(beamOnly(), along + dist, 4.25 + 1.5);
          this.start = along; this.dist = dist; this.t = 0; this.bumped = false; this.allowed = dist / 17 * this.fare.time; this.comfort = 100; this.lastV = veh.speed; this.state = 'ride';
          this.msgs.push({ title: this.hitch ? 'HITCHHIKER ON BOARD' : 'PASSENGER ON BOARD', sub: `${this.hitch ? `to ${place}` : this.fare.sub} · ${(dist / 1000).toFixed(1)} km`, kind: 'good' });
        }
      } else this.wait = 0;
    } else if (this.state === 'ride') {
      this.t += dt;
      const brake = (this.lastV - veh.speed) / Math.max(dt, 1e-3); this.lastV = veh.speed;
      const k = Math.max(0, this.fare.comfort), slide = Math.abs(veh.w) > 2.2 && veh.speed > 8;
      if (brake > 8 || slide || Math.abs(veh.ay || 0) > 7.5) this.comfort = Math.max(0, this.comfort - dt * 9 * k);
      if (this.fare.comfort < 0 && (slide || kmh > 120)) this.comfort = Math.min(100, this.comfort + dt * 6);   // the rockstar likes it
      const d = this.dest.d - along;
      if (Math.abs(d) < 15 && lat > -0.5 && kmh < 4) this._drop(1);
      else if (d < -70) { this._drop(0.6); this.msgs.push({ title: 'MISSED THE STOP', sub: 'they walk back · fare −40%', kind: 'bad' }); }
    }
    return this._pill(along);
  }
  _drop(f) {
    const quick = clamp(1 - this.t / this.allowed, -0.5, 0.6), base = 250 + this.dist * 0.9;
    const fare = Math.round(base * this.fare.pay * f), timeB = Math.round(Math.max(0, quick) * base * 0.8 * this.fare.pay * f), tip = Math.round(this.comfort / 100 * base * 0.5 * this.fare.pay * f);
    const late = quick < 0 ? Math.round(-quick * base * 0.4) : 0, pts = Math.max(50, fare + timeB + tip - late);
    this.fares++; this.earned += pts; this.best = Math.max(this.best, pts); if (!this.hitch) this.clock += 25;
    this.msgs.push({ title: this.hitch ? 'THANKS FOR THE LIFT!' : pts > base * 1.6 ? 'GREAT RIDE!' : 'FARE PAID', sub: `+${pts}${timeB ? ` · fast +${timeB}` : late ? ` · late −${late}` : ''} · tip +${tip}`, kind: 'good', pts, stat: this.hitch ? null : 'fares', clean: !this.hitch && !this.bumped });
    this._clear(); this.state = 'idle';
    if (this.hitch) this.next = 2500 + Math.random() * 3000;
  }
  _pill(along) {
    const clk = this.hitch ? '' : ` · ⏱ ${Math.max(0, Math.ceil(this.clock))} s`;
    if (this.state === 'seek') { const d = Math.max(0, Math.round(this.pickup.d - along)); return { title: this.hitch ? 'HITCHHIKER AHEAD' : `PICK UP · ${this.fare.kind}`, sub: `${d < 20 ? 'stop next to them' : d + ' m'}${clk}`, bar: clamp(1 - d / 600, 0, 1), kind: '' }; }
    if (this.state === 'ride') { const d = Math.max(0, Math.round(this.dest.d - along)), left = Math.ceil(this.allowed - this.t);
      return { title: `DROP OFF · ${d < 25 ? 'STOP HERE' : (d / 1000).toFixed(1) + ' km'}`, sub: `${left >= 0 ? left + ' s' : 'late'} · 🙂 ${Math.round(this.comfort)}%${clk}`, bar: clamp(1 - d / this.dist, 0, 1), kind: this.comfort < 40 || left < 0 ? 'bad' : 'good' }; }
    return { title: `TAXI · ${this.earned.toLocaleString('en')}`, sub: `${this.fares} fares${clk}`, bar: 0, kind: '' };
  }
}

/* ------------------------------ CONVOY ------------------------------ */
// Lead your crew of three down the Autobahn to the meet, 20 km on. They follow your lane, one behind
// the other, but they are no faster than about 230 km/h and they get stuck behind traffic like anyone
// else, so pick lanes they can follow. A crew car more than 400 m behind is lost; crash into one and
// it is out (traffic does not knock them out: the AI dodges and they ghost through a rare bump). Every km pays for each car still with you, more when the convoy is tight.
const CREW = ['m3', 'rs6', 'kay', 'gt3'], CREW_MAT = { m: null };
export class Convoy {
  // you are in the convoy: follow the crew's leader 12 km down the Autobahn. He weaves through traffic,
  // changes his pace and does not wait long. Fall too far back (or wreck him) and the convoy is gone.
  constructor(traffic) { this.T = traffic; this.msgs = []; this.lead = null; this.reset(); }
  reset() {
    if (this.lead) { this.lead.gone = true; this.lead.ctl = null; } this.lead = null;
    this.started = false; this.done = false; this.km = 0; this.paidKm = 0; this.s0 = 0; this.goal = 12; this.tightT = 0; this.farT = 0; this.bumps = 0;
    this.msgs.length = 0; this.vt = 160 / KMH; this.planT = 0; this.weaveT = 8; this.gap = 0; this.vcap = 240 / KMH; this.j = null; this.phase = 'run';
  }
  get alive() { return this.lead && !this.lead.out ? 1 : 0; }
  start(player, vmax) {
    const T = this.T, pl = LANES.reduce((b, l, i) => (Math.abs(l - player.x) < Math.abs(LANES[b] - player.x) ? i : b), 0);
    if (!CREW_MAT.m) { CREW_MAT.geo = new THREE.OctahedronGeometry(0.32); CREW_MAT.geo.scale(1, 1.4, 1); CREW_MAT.m = new THREE.MeshBasicMaterial({ color: 0x3cff7a }); }
    const at = player.s + 45 * PACE; let lane = pl; if (!T._free(lane, at, 12, 30)) lane = [0, 1, 2].find((l) => T._free(l, at, 12, 30)) ?? pl;
    // never faster than the player's car can go: the leader has to be catchable
    this.vcap = Math.min(270 / KMH, (vmax || 270 / KMH) * 0.95);
    const c = T.add(CREW[(Math.random() * CREW.length) | 0], lane, at, Math.max(player.v, 25), { rival: true, passed: true, crew: true, noHit: true, idx: 0, lcDur: 0.75, ctl: (car, dt, p, TT) => this._drive(car, dt, p, TT) });
    const m = new THREE.Mesh(CREW_MAT.geo, CREW_MAT.m); m.position.y = (c.mesh.userData.H || 1.4) + 1.1; m.name = 'crew'; c.mesh.add(m); c.mark = m;
    this.lead = c; this.s0 = player.s; this.started = true; this.vt = Math.min(this.vcap, 170 / KMH); this.planT = 6;
    this.msgs.push({ title: 'FOLLOW THE LEADER', sub: 'Stay on the green car for 12 km · he will not wait long', kind: 'good' });
  }
  // the leader: picks a pace every few seconds, overtakes whatever is in his way, sometimes swaps lanes for no reason
  _drive(c, dt, p, T) {
    if (this.phase === 'ramp' || this.phase === 'park') return this._ramp(c, dt, p);
    this.planT -= dt; this.weaveT -= dt;
    if (this.planT <= 0) { this.planT = 4 + Math.random() * 7; this.vt = clamp((165 + Math.random() * 110) / KMH, 0, this.vcap); if (Math.random() < 0.1) this.vt = 120 / KMH; if (Math.random() < 0.2) this.vt = this.vcap; }
    const gap = (c.s - p.s) / PACE;
    let vt = this.vt;
    if (gap > 200) vt *= clamp(1 - (gap - 200) / 400, 0.72, 1);      // eases off a little when you are far back...
    else if (gap < 25 && gap > 0) vt = Math.min(this.vcap, vt + 25 / KMH);   // ...and pulls away when you sit on his bumper
    // the meet is off the next exit: over to the right, indicator on, slow down, then off along the ramp
    const ex = this.j?.exit, toEx = ex ? (ex.s0 - c.s) / PACE : 1e9;
    if (ex && toEx < 1000) {
      if (this.phase === 'run') { this.phase = 'out'; this.msgs.push({ title: 'HE IS INDICATING', sub: `Ausfahrt ${this.j.no} · get over to the right`, kind: '' }); }
      vt = Math.min(vt, Math.max(95, 95 + toEx * 0.09) / KMH); this.weaveT = 99;
      if (c.lc <= 0 && c.lane < 2 && T._free(c.lane + 1, c.s, 5, 8, c)) { c.toLane = c.lane + 1; c.lc = c.lcDur * 1.4; }
      c.ind = 1;
      if (c.lane === 2 && c.lc <= 0 && toEx < -50) { this.phase = 'ramp'; return this._ramp(c, dt, p); }
      if (toEx < -200) { this.j = null; this.phase = 'run'; }   // could not get across in time: the next one, then
    }
    const ahead = (lane) => { let g = 1e9, lv = 99; const x = LANES[lane];
      for (const o of T.cars) { if (o === c || o.land) continue; if (Math.abs(o.x - x) < 2.3 || (o.lc > 0 && o.toLane === lane)) { const d = o.s - c.s; if (d > -1 && d < g) { g = d; lv = o.crashed ? 0 : o.vs; } } }
      const cl = T.world.closureAhead(lane, c.s, 400); if (cl < g) { g = cl; lv = 0; } return { g: g / PACE - (c.L + 4.5) / 2, lv }; };
    const me = c.lc > 0 ? ahead(c.toLane) : ahead(c.lane);
    { const d = (p.s - c.s) / PACE; if (d > -1 && d < me.g && Math.abs(p.x - c.x) < 2.3) { me.g = d - (c.L + 4.5) / 2; me.lv = p.v; } }
    if (c.lc <= 0 && this.phase === 'run') {   // overtake: a lane with more room, if it is free; or a random swap now and then
      const blocked = me.g < 70 + c.vs * 1.4 && me.lv < vt - 3 / KMH;
      if (blocked || this.weaveT <= 0) {
        let best = null; for (const to of [c.lane - 1, c.lane + 1]) { if (to < 0 || to > 2) continue; const a = ahead(to); if ((blocked ? a.g > me.g + 5 : a.g > 70) && T._free(to, c.s, 5, 6 + c.vs * 0.2, c) && !(Math.abs(p.x - LANES[to]) < 2.3 && Math.abs(p.s - c.s) < 9 * PACE)) if (!best || a.g > best.g) best = { to, g: a.g }; }
        if (best) { c.toLane = best.to; c.lc = c.lcDur; c.ind = best.to < c.lane ? -1 : 1; }
        if (this.weaveT <= 0) this.weaveT = 3 + Math.random() * 6;
      }
    }
    vt = Math.min(vt, me.g < 6 ? me.lv * clamp(me.g / 6, 0, 1) : me.lv + Math.sqrt(2 * 7 * (me.g - 6)));
    const acc = clamp((vt - c.vs) * 1.5, -10, 5.5);
    c.vs = Math.max(0, c.vs + acc * dt); c.brake = acc < -1.5 ? 1 : 0; c.s += c.vs * dt * PACE;
    if (this.phase === 'out') c.ind = 1;
    const x0 = c.x;
    if (c.lc > 0) { c.lc -= dt; const k = clamp(1 - c.lc / c.lcDur, 0, 1), e = k * k * (3 - 2 * k); c.x = LANES[c.lane] + (LANES[c.toLane] - LANES[c.lane]) * e; if (c.lc <= 0) { c.lane = c.toLane; c.x = LANES[c.lane]; c.ind = 0; } }
    else c.x += (LANES[c.lane] - c.x) * Math.min(1, dt * 2);
    c.vx = (c.x - x0) / Math.max(dt, 1e-4); c.psi = Math.atan2(c.vx, Math.max(c.vs, 5) * PACE); c.r = 0;
  }
  // along the exit ramp to the Landstraße, then pull over at the meet
  _ramp(c, dt, p) {
    const ex = this.j.exit, L = ex.joins, on = ex.has(c.s) ? ex : L, park = this.j.sj + 140;
    let vt = on === ex ? (ex.limitAt(c.s) || 80) / KMH : 50 / KMH;
    if (c.s > park - 60) { vt = Math.max(0, (park - c.s) / 60) * 50 / KMH; if (this.phase !== 'park') this.phase = 'park'; }
    const gap = (c.s - p.s) / PACE; if (gap > 150 && this.phase !== 'park') vt *= 0.75;   // gives you a chance to catch up on the ramp
    const acc = clamp((vt - c.vs) * 1.4, -7, 3); c.vs = Math.max(0, c.vs + acc * dt); c.brake = acc < -1.2 ? 1 : 0; c.s += c.vs * dt * PACE;
    const x0 = c.x, side = on === ex ? 0 : 2.2 + (this.phase === 'park' ? clamp((c.s - park + 60) / 40, 0, 1) * 2.6 : 0);
    if (c.rx0 === undefined) { c.rx0 = c.x; c.rt = 0; } c.rt += dt; const m = clamp(c.rt / 1.6, 0, 1), e = m * m * (3 - 2 * m);   // ease over onto the ramp, then follow it exactly
    c.x = c.rx0 + (on.xAt(c.s) + side - c.rx0) * e; c.lane = 2; c.toLane = 2; c.lc = 0; c.ind = this.phase === 'park' ? (Math.floor(performance.now() / 400) % 2 ? 1 : -1) : 1;
    c.vx = (c.x - x0) / Math.max(dt, 1e-4); c.psi = Math.atan2(c.vx, Math.max(c.vs, 3) * PACE); c.r = 0;
  }
  _lose(why) {
    const c = this.lead; if (!c || c.out) return;
    c.out = true; c.ctl = null; c.rival = 'leaving'; c.vd = c.crashed ? 0 : 160 / KMH; if (c.mark) { c.mark.parent?.remove(c.mark); c.mark = null; }
    this.done = true; this.msgs.push({ title: 'CONVOY LOST', sub: why, kind: 'bad', ok: false, finish: true, fail: true });
  }
  /** the player hit something: running into your own leader */
  hit(c, strength) { if (!c.crew || c.out) return; this.bumps++; if (strength > 0.45 || this.bumps >= 3) this._lose('You took out your leader'); else this.msgs.push({ title: 'CAREFUL!', sub: `Do not hit the leader · ${3 - this.bumps} more and he is done with you`, kind: 'bad', pts: -300 }); }
  update(dt, player, ctx) {
    if (this.done) return null;
    if (!this.started) { if (ctx.running && ctx.time > 1.5) this.start(player, ctx.vmax); return null; }
    const c = this.lead; if (c.mark) c.mark.rotation.y += dt * 3;
    const gap = (c.s - player.s) / PACE; this.gap = gap;
    if (c.gone) { this._lose('He is gone'); return null; }
    // too far back: a few seconds to close up again, then he is gone; behind him counts as lost too
    if (gap > 250 || gap < -60) this.farT += dt; else this.farT = Math.max(0, this.farT - dt * 1.5);
    if (gap > 500 || this.farT > 5) { this._lose(gap < 0 ? 'You overtook and lost him' : 'You fell too far behind'); return null; }
    const tight = gap > 0 && gap < 70; if (tight) this.tightT += dt;
    this.km = (player.s - this.s0) / PACE / 1000;
    if (ctx.running && Math.floor(this.km) > this.paidKm) {
      this.paidKm = Math.floor(this.km); const pts = tight ? 300 : gap < 160 ? 150 : 50;
      if (this.paidKm < this.goal) this.msgs.push({ title: `KM ${this.paidKm}`, sub: `+${pts}${tight ? ' · right on him' : ''}`, kind: 'good', pts });
    }
    const land = this.T.world.land;
    if (!this.j && this.km > this.goal - 4) {   // the meet: the first exit at least 1.5 km ahead
      const j = land.junctions.filter((q) => q.exit && q.exit.s0 > player.s + 1500 * PACE).sort((a, b) => a.exit.s0 - b.exit.s0)[0];
      if (j) { this.j = j; this.msgs.push({ title: `THE MEET · AUSFAHRT ${j.no}`, sub: `${j.name} · he will take the exit, follow him off`, kind: 'good' }); }
    }
    if (this.j) {
      const ex = this.j.exit, rd = land.roadAt(player.x, player.s), off = !land.onAutobahn(player.x, player.s);
      if (this.phase === 'ramp' || this.phase === 'park') {
        if (!off && player.s > ex.s0 + 330 * PACE) { this._lose('He took the exit · you missed it'); return null; }
        if (off && player.s > this.j.sj + 30 * PACE) {
          this.done = true; const share = this.tightT / Math.max(1, ctx.time), bonus = 6000 + Math.round(share * 6000) + (this.bumps ? 0 : 2000);
          this.msgs.push({ title: 'MADE IT TO THE MEET', sub: `${Math.round(share * 100)}% right behind him · +${bonus}`, kind: 'good', pts: bonus, ok: true, finish: true, stat: 'meets' });
          c.ctl = null; c.rival = 'leaving'; c.vd = 0; return null;
        }
      } else if (rd === ex && player.s > ex.s0 + 330 * PACE) { this._lose('You took the exit without him'); return null; }
    }
    if (ctx.running && !this.j && this.km >= this.goal + 6) {
      this.done = true; const share = this.tightT / Math.max(1, ctx.time), bonus = 6000 + Math.round(share * 6000) + (this.bumps ? 0 : 2000);
      this.msgs.push({ title: 'MADE IT TO THE MEET', sub: `${Math.round(share * 100)}% right behind him · +${bonus}`, kind: 'good', pts: bonus, ok: true, finish: true, stat: 'meets' });
      c.ctl = null; c.rival = 'leaving'; c.vd = 90 / KMH; return null;
    }
    const warn = gap > 200 || gap < -20;
    const toMeet = this.j ? Math.max(0, (this.j.sj - player.s) / PACE / 1000) : 0;
    return { title: this.j ? `CONVOY → AUSFAHRT ${this.j.no} · ${toMeet.toFixed(1)} km` : `CONVOY · ${Math.min(this.goal, this.km).toFixed(1)}/${this.goal} km`, sub: warn ? `⚠ ${gap < 0 ? 'he is behind you' : `leader ${Math.round(gap)} m`} · ${Math.max(0, 5 - this.farT).toFixed(1)} s` : `🟢 leader ${Math.round(gap)} m${tight ? ' · tight' : ''}`, bar: clamp(this.km / this.goal, 0, 1), kind: warn ? 'warn' : 'escort' };
  }
}
