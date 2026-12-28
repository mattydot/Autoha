// Autobahn events: now and then something happens on the A 9 that pays well if you take it on.
//  - FLUCHTWAGEN (pursuit): a fast car is fleeing the police. Catch it: get right up to it and stay there.
//  - VIP-ESKORTE (escort): a limousine needs an escort. Stay close to it for 3 km and never touch it.
//  - RASER-DUELL (night only): a street racer pulls up alongside. First to the finish 5 km ahead wins.
//  - STAU (jam): the traffic ahead stands still. Form the Rettungsgasse (left lane to the far left, the
//    other lanes to the right) and let the ambulance through; driving down the gap yourself is a fine.
//  - PANNE (breakdown): a car with hazard lights on the hard shoulder. Pull in behind it and stop to help.
// The car in an event is a normal traffic car with its own, more aggressive driver (control()), so it
// weaves through the traffic, can be hit and can crash like any other car.
import { LANES } from './world.js';
import { PACE } from './pace.js';
import * as THREE from 'three';
import { TRAFFIC_KINDS } from './cars.js';

const KMH = 3.6, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const FLEE = ['m5b', 'rs6', 'm3', 'kay', 'r6', 'xm'], RACERS = ['gtb', 'v10', 'gt3', 'v12', 'w16'];

export class AutobahnEvents {
  constructor(traffic) {
    this.T = traffic; traffic.events = this; this.msgs = []; this.reset();
    // build the event cars' models ahead of time, one at a time when idle, so their first appearance never stutters
    const todo = [...new Set([...FLEE, ...RACERS, 'maybach'])], next = () => { const k = todo.shift(); if (!k) return; try { traffic.factory._template(k); } catch { /* built on first use instead */ } setTimeout(next, 400); };
    setTimeout(next, 4000);
  }

  reset() { if (this.car) this.car.gone = true; this._clearJam(); this._clearPanne(); this.car = null; this.ev = null; this.nextS = null; this.msgs.length = 0; }

  /** the player touched the event car */
  hit(c) { if (this.ev && c === this.car) this.ev.touched = (this.ev.touched || 0) + 1; }

  _end(ok, title, sub, pts = 0) {
    this.msgs.push({ title, sub, kind: ok ? 'good' : 'bad', pts, ok, type: this.ev.type });
    if (this.car && !this.car.crashed) { this.car.vd = Math.min(this.car.vd, 140 / KMH); this.car.rival = 'leaving'; }
    this.car = null; this.ev = null;
  }

  _spawn(kind, lane, s, v, vd, extra = {}) {
    const c = this.T.add(kind, lane, s, v, { rival: true, vd, lcDur: 1.1, passed: true, ...extra });
    this.car = c; return c;
  }

  /**
   * ctx: { night (0..1), blocked (police chase or off the Autobahn), running, vmax (player's top speed, m/s) }
   * Returns the HUD pill { title, sub, bar } while an event runs, otherwise null.
   */
  update(dt, player, ctx) {
    const s = player.s;
    if (!this.ev) {
      if (this.nextS === null) this.nextS = s + rand(1300, 2000) * PACE;
      if (!ctx.running || ctx.blocked || s < this.nextS || player.v < 90 / KMH) return null;
      this.nextS = s + rand(2600, 4200) * PACE;
      const r = Math.random(), type = ctx.night > 0.5 && r < 0.5 ? 'raser' : r < 0.18 ? 'stau' : r < 0.36 ? 'panne' : r < 0.68 ? 'pursuit' : 'escort';
      this._start(type, player, ctx);
      if (!this.ev) return null;
    }
    const e = this.ev, c = this.car; e.t += dt;
    if (e.type === 'stau') return this._stau(dt, player, ctx);
    if (e.type === 'panne') return this._panne(dt, player, ctx);
    if (!ctx.running || player.wrecked) { if (c) { c.rival = 'leaving'; c.vd = Math.min(c.vd, 140 / KMH); } this.car = null; this.ev = null; return null; }   // the run is over: the event just ends
    if (ctx.blocked && e.type !== 'pursuit') { this._end(false, 'ABGEBROCHEN', 'Event cancelled'); return null; }
    if (!c || c.gone) { this.ev = null; return null; }
    const ds = (c.s - s) / PACE, dx = c.x - player.x;   // metres along the road (true scale)

    if (e.type === 'pursuit') {
      const close = Math.abs(ds) < 9 && Math.abs(dx) < 3.6;
      if (close && !player.wrecked) e.got += dt; else e.got = Math.max(0, e.got - dt * 0.35);
      if (c.crashed) return Math.abs(ds) < 150 ? (this._end(true, 'GESTOPPT!', 'Getaway car stopped · +5000', 5000), null) : (this._end(false, 'VERUNGLÜCKT', 'The getaway car crashed on its own'), null);
      if (e.got >= 2.5) return this._end(true, 'GESCHNAPPT!', 'The police take over · +4000', 4000), null;
      if (ds > 900 || e.t > e.limit) return this._end(false, 'ENTWISCHT', 'The getaway car got away'), null;
      return { title: 'FLUCHTWAGEN', sub: `${Math.max(0, Math.round(ds))} m · ${Math.ceil(e.limit - e.t)} s`, bar: e.got / 2.5, kind: 'chase' };
    }
    if (e.type === 'escort') {
      const far = Math.abs(ds) > 140; e.lost = far ? e.lost + dt : Math.max(0, e.lost - dt * 2);
      const done = (c.s - e.s0) / PACE / 3000;
      if (e.touched || c.crashed) return this._end(false, 'VIP VERÄRGERT', c.crashed ? 'The limousine crashed' : 'You hit the limousine'), null;
      if (e.lost > 5) return this._end(false, 'VIP VERLOREN', 'You fell too far back'), null;
      if (done >= 1) return this._end(true, 'ESKORTE ERFOLGREICH', `Sicher angekommen · +${e.pay}`, e.pay), null;
      return { title: 'VIP-ESKORTE', sub: far ? `ZU WEIT · ${Math.round(Math.abs(ds))} m` : `${((1 - done) * 3).toFixed(1)} km · ${Math.round(Math.abs(ds))} m`, bar: done, kind: far ? 'warn' : 'escort' };
    }
    // raser
    if (e.phase === 'line') {   // rolling start: it holds station beside the player for the countdown
      c.vd = Math.max(player.v, 100 / KMH); e.count -= dt;
      if (e.count <= 0) { e.phase = 'race'; c.vd = e.vd; e.sFin = Math.max(s, c.s) + 5000 * PACE; this.msgs.push({ title: 'LOS!', sub: 'First to the finish · 5 km', kind: 'good', pts: 0 }); }
      return { title: 'RASER-DUELL', sub: `${Math.ceil(e.count)}…`, bar: 0, kind: 'race' };
    }
    const left = (e.sFin - s) / PACE, cLeft = (e.sFin - c.s) / PACE;
    if (left <= 0) return this._end(true, 'DUELL GEWONNEN!', `+${e.pay}`, e.pay), null;
    if (cLeft <= 0 && !c.crashed) return this._end(false, 'DUELL VERLOREN', 'The racer got there first'), null;
    if (ds < -1200) return this._end(true, 'DUELL GEWONNEN!', `Weit vorne · +${e.pay}`, e.pay), null;
    return { title: 'RASER-DUELL', sub: `${(Math.max(0, left) / 1000).toFixed(1)} km · ${ds > 0 ? '▲' : '▼'} ${Math.round(Math.abs(ds))} m`, bar: 1 - left / 5000, kind: 'race' };
  }

  _start(type, player, ctx) {
    const T = this.T, s = player.s, pl = clamp(Math.round((player.x - LANES[0]) / (LANES[1] - LANES[0])), 0, 2);
    // clear(): no closures ahead, and (junc) no built junction; the planned-junction window is km long, so it is not checked
    const world = T.world, clear = (a, b, junc = true) => { for (let d = a; d <= b; d += 50) { if (junc && world.land?.junctions?.some((j) => s + d * PACE > j.s0 - 150 && s + d * PACE < j.s1 + 150)) return false; for (let l = 0; l < 3; l++) if (world.closureAhead(l, s + d * PACE, 60) < 60) return false; } return true; };
    if (type === 'stau') {   // a block of stopped cars across all three lanes, ~700 m ahead
      const sJ = s + 700 * PACE; if (!clear(600, 800, false)) { this.nextS = s + 400 * PACE; return; }
      const cars = [];
      for (let row = 0; row < 6; row++) for (let l = 0; l < 3; l++) {
        const at = sJ + row * 8.5 * PACE + (Math.random() - 0.5) * 2; if (!T._free(l, at, 9, 9)) continue;
        const kind = row > 3 && l === 2 && Math.random() < 0.5 ? 'truck' : TRAFFIC_KINDS[(Math.random() * TRAFFIC_KINDS.length) | 0];
        const jc = T.add(kind, l, at, 0, { rival: true, vd: 0, passed: true, jam: true, ctl: (c, dt) => this._jamCar(c, dt) }); cars.push(jc);
      }
      this.ev = { type, t: 0, phase: 'approach', sJ, cars, stopT: 0, blockT: 0 };
      this.msgs.push({ title: 'STAU VORAUS', sub: 'Traffic jam in 700 m · form the Rettungsgasse', kind: 'good', pts: 0 });
      return;
    }
    if (type === 'panne') {  // a broken-down car on the hard shoulder 0.9-2 km ahead
      const d0 = [900, 1250, 1600, 1950].find((d) => clear(d - 100, d + 60) && T._free(2, s + d * PACE, 30, 30));   // the first spot clear of junctions and roadworks
      if (!d0) { this.nextS = s + 400 * PACE; return; }
      const at = s + d0 * PACE;
      const c = T.add(TRAFFIC_KINDS[(Math.random() * TRAFFIC_KINDS.length) | 0], 2, at, 0, { passed: true, crashed: true, broken: true, vd: 0 });
      c.x = 7.0; c.mesh.position.x = 7.0; this._dressPanne(c);
      this.ev = { type, t: 0, c, hold: 0 };
      this.msgs.push({ title: 'PANNE VORAUS', sub: 'A car broke down on the hard shoulder · stop behind it to help', kind: 'good', pts: 0 });
      return;
    }
    // the first free spot: each distance ahead (in true metres) in turn, each lane in order of preference
    const place = (ds, pref, room = 22, fwd = room) => { for (const d of ds) for (const l of pref) if (T._free(l, s + d * PACE, room, fwd)) return [l, s + d * PACE]; return null; };
    if (type === 'pursuit') {
      const at = place([190, 160, 220, 250, 140, 280, 320], [0, 1, 2], 22, 100); if (!at) { this.nextS = s + 200 * PACE; return; }
      const vd = Math.min(ctx.vmax * 0.9, rand(225, 250) / KMH);
      const c = this._spawn(FLEE[(Math.random() * FLEE.length) | 0], at[0], at[1], vd * 0.92, vd);
      this.ev = { type, t: 0, got: 0, limit: 80 };
      this.msgs.push({ title: 'FLUCHTWAGEN!', sub: 'The police need help: catch it and stay on its bumper', kind: 'good', pts: 0 });
      return c;
    }
    if (type === 'escort') {
      const at = place([50, 40, 65, 80, 100], [1, 0, 2], 16); if (!at) { this.nextS = s + 200 * PACE; return; }
      const c = this._spawn('maybach', at[0], at[1], Math.max(player.v, 150 / KMH), rand(165, 185) / KMH, { avoidPlayer: true });
      this.ev = { type, t: 0, lost: 0, s0: c.s, pay: 3500 };
      this.msgs.push({ title: 'VIP-ESKORTE', sub: 'Stay close to the limousine for 3 km · don\'t touch it', kind: 'good', pts: 0 });
      return c;
    }
    // raser: pulls up in the lane next to the player
    if (player.v < 120 / KMH) { this.nextS = s + 300 * PACE; return; }
    let lane = -1; for (const l of pl === 1 ? [0, 2] : [1]) if (T._free(l, s - 2, 12, 12)) { lane = l; break; }
    if (lane < 0) { this.nextS = s + 300 * PACE; return; }
    const c = this._spawn(RACERS[(Math.random() * RACERS.length) | 0], lane, s - 2, player.v, player.v);
    this.ev = { type, t: 0, phase: 'line', count: 3.5, vd: Math.min(ctx.vmax * rand(0.92, 0.99), 330 / KMH), pay: 6000 };
    this.msgs.push({ title: 'RASER-DUELL!', sub: 'A street racer wants a duel · 5 km', kind: 'good', pts: 0 });
    return c;
  }

  // the event car's driver: fast, picks whichever lane is moving, overtakes on either side
  control(c, dt, player, T) {
    if (c.ctl) { c.ctl(c, dt, player, T); return; }   // a mode's own driver (jam, ambulance, convoy)
    const world = T.world, safe = (7 + c.vs * 0.45) * PACE;
    const gapIn = (lane) => {
      let g = 1e9, v = 99; const x = LANES[lane];
      for (const o of T.cars) { if (o === c || o.land) continue; if (Math.abs(o.x - x) < 2.3) { const d = o.s - c.s; if (d > -1 && d < g) { g = d; v = o.crashed ? 0 : o.vs; } } }
      if (c.avoidPlayer || c.rival === 'leaving') { const d = player.s - c.s; if (d > -1 && d < g && Math.abs(player.x - x) < 2.3) { g = d; v = player.v; } }
      const cl = world.closureAhead(lane, c.s, 400); if (cl < g) { g = cl; v = 0; }
      return [g, v];
    };
    // mid lane change it watches both lanes, so it never runs into a car in the lane it is moving into
    let [g, lv] = gapIn(c.lane); if (c.lc > 0 && c.toLane !== c.lane) { const [g2, v2] = gapIn(c.toLane); if (g2 < g) { g = g2; lv = v2; } }
    // the speed it can still shed in the gap (braking at 7 m/s², keeping 8 m), so it never runs into the car ahead
    if (c.pull) c.vd = Math.max(0, c.vd - (c.lane === 2 ? 7 : 2.5) * dt);   // caught by the police: over to the right and stop
    let vt = c.vd; const gm = g / PACE;
    vt = Math.min(vt, gm < 8 ? lv * clamp(gm / 8, 0, 1) : lv + Math.sqrt(2 * 7 * (gm - 8)));
    const acc = clamp((vt - c.vs) * 1.5, -11 * (T?.G ?? 1), 4.2 * (T?.G ?? 1));
    c.vs = Math.max(0, c.vs + acc * dt); c.brake = acc < -1.5 ? 1 : 0; c.s += c.vs * dt * PACE;
    // lane changes: quick, into the lane with the most room
    const x0 = c.x;
    if (c.lc > 0) {
      c.lc -= dt; const k = clamp(1 - c.lc / c.lcDur, 0, 1), e = k * k * (3 - 2 * k);
      c.x = LANES[c.lane] + (LANES[c.toLane] - LANES[c.lane]) * e;
      if (c.lc <= 0) { c.lane = c.toLane; c.x = LANES[c.lane]; c.ind = 0; }
    } else if (c.pull) {
      c.x += (LANES[c.lane] - c.x) * Math.min(1, dt * 2);
      if (c.lane < 2 && T._free(c.lane + 1, c.s, 10, 14, c)) { c.toLane = c.lane + 1; c.lc = c.lcDur * 1.4; c.ind = 1; }
      else if (c.lane === 2) c.ind = c.vs < 2 ? 0 : 1;
    } else {
      c.x += (LANES[c.lane] - c.x) * Math.min(1, dt * 2);
      const want = g < safe * 4 && lv < c.vd - 4, back = (c.lane > 0 && !want && Math.random() < dt * 0.5);
      if (want || back) {
        let best = -1, bg = want ? g + 25 * PACE : g - 1;
        for (const t of [c.lane - 1, c.lane + 1]) {
          if (t < 0 || t > 2 || !T._free(t, c.s, 12, 16, c)) continue;
          if (Math.abs(player.x - LANES[t]) < 2.4 && Math.abs(player.s - c.s) < 12 * PACE) continue;
          const [tg] = gapIn(t); if (tg > bg || (back && t < c.lane && tg > safe * 3)) { bg = tg; best = t; }
        }
        if (best >= 0) { c.toLane = best; c.lc = c.lcDur; c.ind = best < c.lane ? -1 : 1; }
      }
    }
    c.vx = (c.x - x0) / Math.max(dt, 1e-4); c.psi = Math.atan2(c.vx, Math.max(c.vs, 5) * PACE); c.r = 0;
    // a car that has left its event drives off and is cleared once it is out of sight
    if (c.rival === 'leaving' && Math.abs(c.s - player.s) > 700) c.gone = true;
  }

  /* ---------------------------- STAU ---------------------------- */
  // where a stopped car stands while the Rettungsgasse is open: left lane to the far left, the others right
  static gasseX(lane) { return LANES[lane] + (lane === 0 ? -1.35 : 1.25); }
  static GX = -1.9;   // the middle of the Rettungsgasse
  _jamCar(c, dt) {
    const e = this.ev, open = e && e.type === 'stau' && e.phase !== 'approach';
    const tx = open ? AutobahnEvents.gasseX(c.lane) : LANES[c.lane]; c.x += (tx - c.x) * Math.min(1, dt * 0.8);
    c.vs = 0; c.vx = 0; c.brake = 1; c.psi = 0; c.r = 0;
  }
  _ambulance(c, dt, player, T) {
    const e = this.ev, gx = AutobahnEvents.GX, half = 1.05;
    let vt = 55 / KMH;
    const blocks = (x, W, s, L) => Math.abs(x - gx) < W / 2 + half && s > c.s && s - c.s < (14 + c.vs * 1.2) * PACE + L / 2;
    const pBlock = !player.wrecked && blocks(player.x, player.footW || 1.9, player.s, player.L || 4.6);
    let oBlock = false; for (const o of T.cars) if (o !== c && !o.gone && blocks(o.x, o.W, o.s, o.L)) { oBlock = true; break; }
    if (pBlock || oBlock) vt = 0;
    if (e && e.type === 'stau') { if (pBlock && c.s < player.s) { e.blockT += dt; if (!e.honked && e.blockT > 1.5) { e.honked = true; this.msgs.push({ title: 'MACH PLATZ!', sub: 'You are blocking the ambulance', kind: 'bad', pts: 0 }); } } }
    const acc = clamp((vt - c.vs) * 2, -9 * (T?.G ?? 1), 2.5 * (T?.G ?? 1)); c.vs = Math.max(0, c.vs + acc * dt); c.brake = acc < -1 ? 1 : 0;
    c.s += c.vs * dt * PACE; c.x += (gx - c.x) * Math.min(1, dt * 2); c.vx = 0; c.psi = 0; c.r = 0;
    const u = c.mesh.userData, k = ((performance.now() / 60) | 0) % 8;
    if (u.blue) { u.blue[0].emissiveIntensity = k === 0 || k === 2 ? 10 : 0.2; u.blue[1].emissiveIntensity = k === 4 || k === 6 ? 10 : 0.2; }
    if (c.s - player.s > 900 * PACE || player.s - c.s > 900 * PACE) c.gone = true;
  }
  _clearJam(leave = false) {
    const e = this.ev; if (!e || e.type !== 'stau') return;
    for (const c of e.cars) { if (c.gone) continue; c.ctl = null; c.jam = false; c.rival = 'leaving'; c.vd = (85 + Math.random() * 35) / KMH; if (!leave) c.gone = true; }
    this.T.gasse = null;
  }
  _stau(dt, player, ctx) {
    const e = this.ev, s = player.s, toJam = (e.sJ - s) / PACE;
    const end = (ok, title, sub, pts = 0) => { this.msgs.push({ title, sub, kind: ok ? 'good' : 'bad', pts, ok, type: 'stau' }); this._clearJam(true); this.ev = null; return null; };
    if (!ctx.running || player.wrecked) { this._clearJam(false); this.ev = null; return null; }
    if (e.t > 170 || toJam < -400) return end(false, 'STAU AUFGELÖST', 'The jam has cleared');
    if (e.phase === 'approach' && toJam < 320) {
      e.phase = 'gasse'; this.T.gasse = { s0: e.sJ - 700 * PACE, s1: e.sJ + 80 * PACE };
      this.msgs.push({ title: 'RETTUNGSGASSE!', sub: 'Left lane: keep far left · middle and right lanes: keep right', kind: 'good', pts: 0 });
    }
    // driving down the gap is not allowed (and the jam cars sit there)
    if (e.phase !== 'approach' && e.phase !== 'done' && s > e.sJ - 4 * PACE && Math.abs(player.x - AutobahnEvents.GX) < 1.6 && player.v > 4) return end(false, 'DURCH DIE RETTUNGSGASSE', 'Using the emergency lane yourself · −1500', -1500);
    if (e.phase === 'gasse') {
      if (player.v < 2 && toJam < 120) e.stopT += dt;
      if (e.stopT > 3) {
        const a = this.T.add('ambulance', 1, s - 320 * PACE, 70 / KMH, { rival: true, vd: 70 / KMH, passed: true, noHit: true, ctl: (c, dt2, pl, T) => this._ambulance(c, dt2, pl, T) });
        a.x = AutobahnEvents.GX; e.amb = a; e.phase = 'amb';
        this.msgs.push({ title: 'RETTUNGSWAGEN', sub: 'Blue lights behind you · keep the gap open', kind: 'good', pts: 0 });
      }
      return { title: 'STAU', sub: toJam > 30 ? `${Math.round(toJam)} m · slow down, form the gap` : 'Stop · keep the gap open', bar: clamp(e.stopT / 3, 0, 1), kind: 'warn' };
    }
    if (e.phase === 'amb') {
      const a = e.amb, back = (s - a.s) / PACE;
      if (e.blockT > 9) { a.gone = true; return end(false, 'RETTUNGSGASSE BLOCKIERT', 'The ambulance could not get through · −2000', -2000); }
      if (a.s > s + 25 * PACE) {
        e.phase = 'done'; e.doneT = 0; this.msgs.push({ title: 'RETTUNGSGASSE · DANKE!', sub: `The ambulance got through · +${e.blockT > 1.5 ? 1500 : 3000}`, kind: 'good', pts: e.blockT > 1.5 ? 1500 : 3000, ok: true, type: 'stau' });
      }
      return { title: 'RETTUNGSGASSE', sub: back > 0 ? `Ambulance ${Math.round(back)} m behind` : 'Ambulance passing', bar: clamp(1 - back / 320, 0, 1), kind: e.blockT > 0.5 ? 'warn' : 'escort' };
    }
    if (e.phase === 'done') { e.doneT += dt; if (e.doneT > 6) { this._clearJam(true); this.ev = null; } return null; }
    return { title: 'STAU VORAUS', sub: `${Math.round(toJam)} m`, bar: 0, kind: 'warn' };
  }

  /* ---------------------------- PANNE ---------------------------- */
  _dressPanne(c) {
    const M = AutobahnEvents._pm || (AutobahnEvents._pm = {
      tri: new THREE.MeshStandardMaterial({ color: 0xe01010, emissive: 0x600000, side: THREE.DoubleSide }),
      vest: new THREE.MeshStandardMaterial({ color: 0xd8f000, emissive: 0x3a4000 }), dark: new THREE.MeshStandardMaterial({ color: 0x23262c }), skin: new THREE.MeshStandardMaterial({ color: 0xc89070 }),
    });
    const g = new THREE.Group(); g.name = 'panne';
    const tri = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.36, 3), M.tri); tri.rotation.z = Math.PI / 2; tri.position.set(-0.2, 0.36, c.L / 2 + 30); g.add(tri);
    const man = new THREE.Group(); man.position.set(1.7, 0, c.L / 2 - 0.6);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.85, 0.22), M.dark); legs.position.y = 0.43;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.26), M.vest); body.position.y = 1.16;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M.skin); head.position.y = 1.62;
    man.add(legs, body, head); g.add(man); c.mesh.add(g); c.dress = g;
  }
  _clearPanne() { const e = this.ev; if (!e || e.type !== 'panne') return; const c = e.c; if (c?.dress) { c.mesh.remove(c.dress); c.dress.traverse((o) => o.geometry?.dispose()); c.dress = null; } }
  _panne(dt, player, ctx) {
    const e = this.ev, c = e.c, ds = (c.s - player.s) / PACE;
    const end = (ok, title, sub, pts = 0) => { this.msgs.push({ title, sub, kind: ok ? 'good' : '', pts, ok, type: 'panne' }); this._clearPanne(); this.ev = null; return null; };
    if (!ctx.running || player.wrecked || c.gone) { this._clearPanne(); this.ev = null; return null; }
    if (ds < -40) return end(false, 'VORBEIGEFAHREN', 'Someone else will stop');
    const behind = player.x > 5.2 && ds > 3 && ds < 45;
    if (behind && player.v < 1) e.hold += dt; else e.hold = Math.max(0, e.hold - dt);
    if (e.hold >= 4) return end(true, 'PANNENHILFE', `Jump start, back on the road · +2000`, 2000);
    return { title: 'PANNE', sub: ds > 60 ? `${Math.round(ds)} m · hard shoulder` : behind ? (player.v < 1 ? 'Helping …' : 'Stop here') : 'Pull onto the hard shoulder', bar: e.hold / 4, kind: 'escort' };
  }
}
