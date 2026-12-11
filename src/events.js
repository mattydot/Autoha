// Autobahn events: now and then something happens on the A 9 that pays well if you take it on.
//  - FLUCHTWAGEN (pursuit): a fast car is fleeing the police. Catch it: get right up to it and stay there.
//  - VIP-ESKORTE (escort): a limousine needs an escort. Stay close to it for 3 km and never touch it.
//  - RASER-DUELL (night only): a street racer pulls up alongside. First to the finish 5 km ahead wins.
// The car in an event is a normal traffic car with its own, more aggressive driver (control()), so it
// weaves through the traffic, can be hit and can crash like any other car.
import { LANES } from './world.js';
import { PACE } from './pace.js';

const KMH = 3.6, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const FLEE = ['m5b', 'rs6', 'm3', 'kay', 'r6', 'xm'], RACERS = ['gtb', 'v10', 'gt3', 'v12', 'w16'];

export class AutobahnEvents {
  constructor(traffic) {
    this.T = traffic; traffic.events = this; this.msgs = []; this.reset();
    // build the event cars' models ahead of time, one at a time when idle, so their first appearance never stutters
    const todo = [...new Set([...FLEE, ...RACERS, 'maybach'])], next = () => { const k = todo.shift(); if (!k) return; try { traffic.factory._template(k); } catch { /* built on first use instead */ } setTimeout(next, 400); };
    setTimeout(next, 4000);
  }

  reset() { if (this.car) this.car.gone = true; this.car = null; this.ev = null; this.nextS = null; this.msgs.length = 0; }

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
      const type = ctx.night > 0.5 && Math.random() < 0.65 ? 'raser' : Math.random() < 0.55 ? 'pursuit' : 'escort';
      this._start(type, player, ctx);
      if (!this.ev) return null;
    }
    const e = this.ev, c = this.car; e.t += dt;
    if (!ctx.running || player.wrecked) { if (c) { c.rival = 'leaving'; c.vd = Math.min(c.vd, 140 / KMH); } this.car = null; this.ev = null; return null; }   // the run is over: the event just ends
    if (ctx.blocked && e.type !== 'pursuit') { this._end(false, 'ABGEBROCHEN', 'Event cancelled'); return null; }
    if (!c || c.gone) { this.ev = null; return null; }
    const ds = (c.s - s) / PACE, dx = c.x - player.x;   // metres along the road (true scale)

    if (e.type === 'pursuit') {
      const close = Math.abs(ds) < 9 && Math.abs(dx) < 3.6;
      if (close && !player.wrecked) e.got += dt; else e.got = Math.max(0, e.got - dt * 0.35);
      if (c.crashed) return Math.abs(ds) < 150 ? (this._end(true, 'GESTOPPT!', 'Fluchtwagen gestoppt · +5000', 5000), null) : (this._end(false, 'VERUNGLÜCKT', 'The getaway car crashed on its own'), null);
      if (e.got >= 2.5) return this._end(true, 'GESCHNAPPT!', 'Polizei übernimmt · +4000', 4000), null;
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
    // the first free spot: each distance ahead (in true metres) in turn, each lane in order of preference
    const place = (ds, pref, room = 22, fwd = room) => { for (const d of ds) for (const l of pref) if (T._free(l, s + d * PACE, room, fwd)) return [l, s + d * PACE]; return null; };
    if (type === 'pursuit') {
      const at = place([190, 160, 220, 250, 140, 280, 320], [0, 1, 2], 22, 100); if (!at) { this.nextS = s + 200 * PACE; return; }
      const vd = Math.min(ctx.vmax * 0.9, rand(225, 250) / KMH);
      const c = this._spawn(FLEE[(Math.random() * FLEE.length) | 0], at[0], at[1], vd * 0.92, vd);
      this.ev = { type, t: 0, got: 0, limit: 80 };
      this.msgs.push({ title: 'FLUCHTWAGEN!', sub: 'Polizei bittet um Hilfe: catch it and stay on its bumper', kind: 'good', pts: 0 });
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
    const world = T.world, safe = (7 + c.vs * 0.45) * PACE;
    const gapIn = (lane) => {
      let g = 1e9, v = 99; const x = LANES[lane];
      for (const o of T.cars) { if (o === c || o.land) continue; if (Math.abs(o.x - x) < 2.3) { const d = o.s - c.s; if (d > -1 && d < g) { g = d; v = o.crashed ? 0 : o.vs; } } }
      if (c.avoidPlayer || c.rival === 'leaving') { const d = player.s - c.s; if (d > -1 && d < g && Math.abs(player.x - x) < 2.3) { g = d; v = player.v; } }
      const cl = world.closureAhead(lane, c.s, 400); if (cl < g) { g = cl; v = 0; }
      return [g, v];
    };
    const [g, lv] = gapIn(c.lane);
    // the speed it can still shed in the gap (braking at 7 m/s², keeping 8 m), so it never runs into the car ahead
    if (c.pull) c.vd = Math.max(0, c.vd - (c.lane === 2 ? 7 : 2.5) * dt);   // caught by the police: over to the right and stop
    let vt = c.vd; const gm = g / PACE;
    vt = Math.min(vt, gm < 8 ? lv * clamp(gm / 8, 0, 1) : lv + Math.sqrt(2 * 7 * (gm - 8)));
    const acc = clamp((vt - c.vs) * 1.5, -11, 4.2);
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
}
