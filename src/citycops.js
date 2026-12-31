// The Hamburg police. Patrol cars drive in the ordinary traffic and see what happens near them: speeding, a red light, a hit
// and run. First they ask you to stop (a fine, and that is that); drive off and more of them come, over the real streets,
// from the front too, with roadblocks and in the end a helicopter. To lose them you have to be out of sight for a while.
import { clamp } from './course.js';
import { lodFor } from './cars.js';

const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const HEAT = 20;
export class Cops {
  constructor(city) { this.c = city; this.l = []; this.msgs = []; this.reset(); }
  reset() { for (const u of this.l || []) this.c._free(u); this.l.length = 0; this.active = false; this.phase = ''; this.heat = 0; this.t = 0; this.stopT = 0; this.bustT = 0; this.over = 0; this.reason = ''; this.cool = 6; this.away = 0; this.calls = 0; this.want = 1; this.addT = 0; this.heliOn = false; this.blockT = 26; this.pro = false; this.msgs.length = 0; }
  get chasing() { return this.l; }
  /** a patrol car near enough to have seen it */
  witness(R = 120) { const v = this.c.veh; let b = null, d0 = R; for (const c of this.c.cars) if (c.kind === 'police' && !c.crashed && !c.done) { const d = Math.hypot(c.x - v.x, c.s - v.s); if (d < d0 && Math.abs(c.h - this.c.y - this.c.net.H(v.x, v.s)) < 6) { d0 = d; b = c; } } return b; }
  /** start: a colleague who saw it, or a car called from round the corner */
  trigger(reason, n = 1, seen = this.witness()) {
    if (this.cool > 0 && !this.active) return false; if (this.active) { this.want = Math.min(5, Math.max(this.want, n)); if (this.phase === 'chase') this.heat = HEAT; return false; }
    this.active = true; this.phase = 'stop'; this.reason = reason; this.want = n; this.t = 0; this.stopT = this.bustT = this.away = 0; this.heat = HEAT; this.calls = 0; this.addT = 0; this.blockT = 26; this.heliOn = false; if (seen) { seen.gone = true; this.c.cars = this.c.cars.filter((c) => c !== seen); this._unit(seen); } else this._spawn(90); this.msgs.push({ title: 'BITTE FOLGEN!', sub: 'pull over and stop: just a fine', kind: 'bad' }); return true;
  }
  /** straight into the chase, no polite sign first (a bank robbery) */
  hunt(reason, n = 3) { this.cool = 0; this.met = false; if (!this.active) { this.trigger(reason, n); this.msgs.length = 0; } this.phase = 'chase'; this.want = Math.max(this.want, n); this.heat = HEAT; this.t = Math.max(this.t, 1); this.blockT = 22; this.pro = true; this.addT = 0; }
  _unit(c) { c.post = false; c.wallT = c.stuck = 0; c.far = 0; c.lost = false; c.gone = false; c.police = true; c.kind = 'police'; c.nx = null; c.rt = 0; c.fx = c.fs = 0; c.k = 0; c.sl = 0; c.hold = 0; c.crashed = false; c.free = false; c.vv = 0; this.l.push(c); }
  _spawn(R) {   // on a street some way behind or beside the car, never in plain view just ahead
    // now and then the colleague comes from the front instead, from beyond what can be seen
    const v = this.c.veh, N = this.c.net, front = R > 150 && Math.random() < 0.4; if (front) R += 110; for (let k = 0; k < 30; k++) { const a = v.psi + (front && k < 20 ? 0 : Math.PI) + (Math.random() - 0.5) * (k < 15 ? 1.6 : 5), r = R + Math.random() * 90, x = v.x + Math.sin(a) * r, s = v.s + Math.cos(a) * r, l = this.c.locate(x, s); if (!l || l.dist > 40 || l.e.link || l.e.len < 12) continue; const fw = (v.x - x) * l.tx + (v.s - s) * l.ts > 0; if (k < 22 && l.e.one && !fw) continue; const m = this.c._get('police'), dir = l.e.one || fw ? 1 : -1, c = { mesh: m, e: l.e, dir, p: dir > 0 ? l.d : l.e.len - l.d, v: 14, x, s, h: 0, psi: 0, vx: 0, vs: 0, r: 0, L: m.userData.L, W: m.userData.W, m: 2075, I: 3600, want: 1, wait: 0 }; this._unit(c); this.c._where(c, 0); void N; return c; } return null;
  }
  /** two cars across the street some way ahead, with a gap on one side just wide enough */
  _block() {
    const C = this.c, N = C.net, L = C.loc; let e = L.e, dir = L.dir || 1, left = dir > 0 ? e.len - L.d : L.d, d = left; if (!e || e.cls < 2 && C.y > 1) return false;
    for (let k = 0; k < 14 && d < 230; k++) { const n = C._next.call({ net: N, R: () => 0.01 }, { e, dir }), node = dir > 0 ? e.b : e.a, o = N.at(e, dir > 0 ? e.len - 1 : 1, {}), h = Math.atan2(o.tx * dir, o.ts * dir); let b = n, t0 = 9; for (const q of N.adj[node]) { const f = N.edges[q]; for (const g of [1, -1]) { if ((g > 0 ? f.a : f.b) !== node || (f.one && g < 0) || f === e) continue; const p = N.at(f, g > 0 ? 1 : f.len - 1, {}), t = Math.abs(wrap(Math.atan2(p.tx * g, p.ts * g) - h)) + (f.cls > e.cls + 1 ? 0.6 : 0); if (t < t0) { t0 = t; b = { e: f, dir: g }; } } } if (!b || t0 > 1.1) return false; e = b.e; dir = b.dir; left = e.len; d += e.len; }
    if (d < 230 || e.len < 26 || e.rb || e.link || e.w < 5) return false; const at = Math.max(12, Math.min(e.len - 12, e.len - (d - 230))), o = N.at(e, dir > 0 ? at : e.len - at, {}), tx = o.tx * dir, ts = o.ts * dir; if (Math.hypot(o.x - C.px, o.s - C.ps) < 130) return false;
    const gap = Math.random() < 0.5 ? 1 : -1, n = e.w > 9 ? 2 : 1; for (let i = 0; i < n; i++) { const m = C._get('police'), lat = -gap * (e.w / 2 - 2.1 - i * 4.7), x = o.x + ts * lat + tx * i * 1.5, s = o.s - tx * lat + ts * i * 1.5, u = { mesh: m, e, dir, p: at, v: 0, x, s, h: o.h + N.H(x, s), psi: Math.atan2(tx, ts) + Math.PI / 2 * gap + (i ? 0.2 : -0.15), vx: 0, vs: 0, r: 0, L: m.userData.L, W: m.userData.W, m: 2075, I: 3600, want: 1, wait: 0 }; this._unit(u); u.post = true; u.pt = 0; }
    this.msgs.push({ title: 'STRASSENSPERRE', sub: 'roadblock ahead: find the gap', kind: 'bad' }); return true;
  }
  _end(res) { for (const u of this.l) { u.police = false; u.sl = 0; u.want = 1; if (u.free) { const l = this.c.locate(u.x, u.s, u.psi); if (l) { u.e = l.e; u.dir = l.e.one || Math.cos(u.psi - Math.atan2(l.tx, l.ts)) > 0 ? 1 : -1; u.p = u.dir > 0 ? l.d : l.e.len - l.d; u.k = 0; u.pv = null; } u.free = false; } if (u.mesh.userData.blue) for (const b of u.mesh.userData.blue) b.emissiveIntensity = 0.2; u.nx = this.c._next(u); u.hold = 0; this.c.cars.push(u); } this.l.length = 0; this.active = false; this.phase = ''; this.cool = 25; this.met = false; this.over = 0; this.heliOn = this.pro = false; return res; }
  update(dt, veh, busy) {
    const N = this.c.net, v = Math.hypot(veh.vx, veh.vs), kmh = v * 3.6, L = this.c.loc; this.cool = Math.max(0, this.cool - dt);
    if (!this.active) {
      if (busy) return null; const lim = this.c.limit(), over = lim ? kmh - lim : 0; this.over = over > (lim > 60 ? 38 : 24) && this.witness(110) ? this.over + dt : Math.max(0, this.over - dt); if (this.over > 1.3) this.trigger('RASEREI');
      // through a red light in front of a patrol car
      const id = L.e ? L.e.id : -1; if (id !== this.last) { const e = N.edges[this.last]; if (e && L.e && kmh > 12) { const n = e.a === L.e.a || e.a === L.e.b ? e.a : e.b === L.e.a || e.b === L.e.b ? e.b : -1; if (n >= 0 && N.sig.has(n) && !this.c.sigIn.has(e.id) && this.c.phase(n, e) === 2 && this.witness(85)) this.trigger('ROTLICHT'); } this.last = id; }
      return null;
    }
    this.t += dt; let near = 1e9; for (const u of this.l) near = Math.min(near, Math.hypot(u.x - veh.x, u.s - veh.s));
    if (!this.l.length) { if (!this._spawn(140)) { this.away += dt; if (this.away > 12) return this._end('escaped'); } }
    let res = null; if (this.phase === 'stop') {
      if (v < 1.2 && near < 20) { this.stopT += dt; if (this.stopT > 2.5) res = 'ticket'; } else this.stopT = Math.max(0, this.stopT - dt);
      if (this.t > 9 && ((near > 75 && kmh > 45) || (this.t > 24 && kmh > 25) || this.t > 98)) { this.phase = 'chase'; this.want = Math.max(3, this.want); this.heat = HEAT; this.t = 0; this.blockT = 26; this.msgs.push({ title: 'VERFOLGUNG', sub: 'they are after you now', kind: 'bad' }); }
      if (this.t > 75 && this.phase === 'stop') res = 'gaveup';
    } else {
      // reinforcements keep coming; one that has fallen far behind gives up its place to a colleague who is closer
      const live = this.l.filter((u) => !u.post).length; if ((this.addT -= dt) < 0 && live < this.want) { this.addT = this.t < 12 ? 4 : 9; this._spawn(this.close ? 75 : near > (this.far || 150) && this.met ? 290 : 150); this.close = false; }
      if (near < (this.far || 150) || v < 6 || !this.met) if (this.calls < 8 + this.want * 5) for (const u of this.l) if (!u.lost && !u.post) { if (Math.hypot(u.x - veh.x, u.s - veh.s) > (v < 6 && u.todo < 2500 ? 600 : 230)) { u.far = (u.far || 0) + dt; if (u.far > 2.2) { u.lost = true; this.calls++; this.addT = Math.min(this.addT, 0.4); } } else u.far = 0; }
      if (this.t > 22) this.want = Math.max(this.want, 3); if (this.t > 60) this.want = Math.max(this.want, 4);  if (this.t > 60 && !this.heliOn) { this.heliOn = true; this.msgs.push({ title: 'HELI', sub: 'a helicopter is on the way', kind: 'bad' }); }
      if (this.t > 18 && v > 11 && (this.blockT -= dt) < 0) this.blockT = this._block() ? 30 + Math.random() * 14 : 3;
      // a hard corner at speed: some of those right behind slide wide and have to gather themselves
      this.ph0 = (this.ph0 ?? veh.psi) + wrap(veh.psi - (this.ph0 ?? veh.psi)) * Math.min(1, dt * 0.9); this.wide = Math.max(0, (this.wide || 0) - dt); if (this.wide <= 0 && v > 9 && Math.abs(wrap(veh.psi - this.ph0)) > 0.62) { this.wide = 3.2; for (const u of this.l) if (!u.post && Math.hypot(u.x - veh.x, u.s - veh.s) < 95 && Math.random() < 0.34 + Math.min(0.36, (v - 9) * 0.026)) u.hold = 1.8 + Math.random() * 2.2; }
      if (near < 90) this.met = true; const far = this.far = 150 - 88 * clamp((this.t - 20) / 60, 0, 1); if (near > far && (this.met || this.t > 25)) { this.heat -= dt * (near > 330 ? 1.5 : 1) * (this.heliOn ? 0.8 : 1); if (this.heat <= 0) res = 'escaped'; } else this.heat = Math.min(HEAT, this.heat + dt * 0.8);
      if (v < 2.2 && near < 10) { this.bustT += dt; if (this.bustT > 2.8) res = 'busted'; } else this.bustT = Math.max(0, this.bustT - dt * 0.7);
    }
    const blink = performance.now() / 60 | 0; this.l.forEach((u, i) => { this._drive(u, i, dt, veh, v); const m = u.mesh, q = m.userData; m.position.set(u.x, u.h, -u.s); m.rotation.y = -u.psi; m.rotation.x = clamp(u.pitch || 0, -0.2, 0.2); for (const w of q.wheels) w.rotation.z -= u.v * dt / q.wheelR; q.tail.emissiveIntensity = u.brake ? 6 : 0.3; if (q.blue) { const k = (blink + i * 3) % 8; q.blue[0].emissiveIntensity = k === 0 || k === 2 ? 12 : 0.2; q.blue[1].emissiveIntensity = k === 4 || k === 6 ? 12 : 0.2; } lodFor(m, Math.hypot(u.x - veh.x, u.s - veh.s)); });
    for (let i = 0; i < this.l.length; i++) for (let k = 0; k < i; k++) { const a = this.l[i], b = this.l[k], dx = a.x - b.x, ds = a.s - b.s, d = Math.hypot(dx, ds); if (d < 4.2 && d > 0.05 && !a.post && a.free) { const q = Math.min(4.2 - d, 3 * dt) / d; a.x += dx * q; a.s += ds * q; } }
    for (const u of this.l) if (u.lost) { this.c._free(u); } this.l = this.l.filter((u) => !u.lost); return res ? this._end(res) : null;
  }
  _drive(u, i, dt, veh, v) {
    const N = this.c.net, C = this.c, dx = veh.x - u.x, ds = veh.s - u.s, d = Math.hypot(dx, ds), G = C.npcG ?? 1, y0 = C.y + N.H(veh.x, veh.s); u.hold = Math.max(0, (u.hold || 0) - dt); 
    if (u.post) { u.v = u.vx = u.vs = 0; u.brake = true; const past = dx * Math.sin(veh.psi) + ds * Math.cos(veh.psi) > 12; u.pt += dt; if (d < 60) u.seen = true; if ((u.seen && past && d < 90) || (u.pt > 45 && d > 60)) { u.post = false; const l = C.locate(u.x, u.s, undefined, C.y); if (l) { u.e = l.e; u.dir = l.e.one || (veh.x - u.x) * l.tx + (veh.s - u.s) * l.ts > 0 ? 1 : -1; u.p = u.dir > 0 ? l.d : l.e.len - l.d; u.pv = u.nx = null; u.rt = 0; const ox = u.x, os = u.s, pp = u.psi; C._where(u, 0); u.fx = ox - u.x; u.fs = os - u.s; u.x = ox; u.s = os; u.psi = pp; } } else if (d > 420) u.lost = true; return; }
    u.stuck = u.v < 1.2 && d > 30 ? (u.stuck || 0) + dt : 0; if (u.stuck > 3 || d > 900) { u.lost = true; return; }
    // he stands still and this one does not get any nearer: give the place to somebody who can
    if (v < 4 && !u.free) { if (d < (u.best ?? 1e9) - 6 || (u.todo || 1e9) < (u.bestW ?? 1e9) - 6) { u.best = Math.min(d, u.best ?? 1e9); u.bestW = Math.min(u.todo || 1e9, u.bestW ?? 1e9); u.idle = 0; } else if ((u.idle = (u.idle || 0) + dt) > 7) { u.lost = true; this.addT = 0; this.close = true; return; } } else { u.best = u.bestW = 1e9; u.idle = 0; }
    const level = Math.abs(u.h - y0) < 3;
    if (!u.free && level && d < 34 && u.hold <= 0) { u.free = true; } else if (u.free && (d > 52 || !level)) { const l = C.locate(u.x, u.s, u.psi, C.y); if (l && l.dist < 30) { u.free = false; u.e = l.e; u.dir = l.e.one || Math.cos(u.psi - Math.atan2(l.tx, l.ts)) > 0 ? 1 : -1; u.p = u.dir > 0 ? l.d : l.e.len - l.d; u.k = 0; u.pv = null; u.nx = null; u.rt = 0; const ox = u.x, os = u.s, pp = u.psi; C._where(u, 0); u.fx = ox - u.x; u.fs = os - u.s; u.x = ox; u.s = os; u.psi = pp; } }
    if (u.free) {   // close by: behind him when he is to stop, beside and in front of him in a chase
      const sn = Math.sin(veh.psi), cs = Math.cos(veh.psi), g = this.phase === 'stop' ? [-(veh.L / 2 + 7 + i * 6), 0.3] : i === 0 ? [-(veh.L / 2 + (v < 4 ? 3.6 : 2.6)), 0] : i === 1 ? [v < 5 ? veh.L / 2 + 3.4 : 1.5, v < 5 ? 0 : -3] : [v < 5 ? 0 : 0.5, i === 2 ? 3.2 : -3.4], tx = veh.x + sn * g[0] + cs * g[1] + veh.vx * 0.25, ts = veh.s + cs * g[0] - sn * g[1] + veh.vs * 0.25, ex = tx - u.x, es = ts - u.s, e = Math.hypot(ex, es); let want = e > 1.5 ? Math.atan2(ex, es) : veh.psi; const along = ex * Math.sin(u.psi) + es * Math.cos(u.psi); if (along < 0 && e < 14) want = veh.psi;
      let vt = Math.max(0, v * Math.max(0, Math.cos(wrap(veh.psi - u.psi))) + clamp(along * 0.8, -9, 11 - 6 * clamp((v - 17) / 11, 0, 1) - 8 * clamp((v - 14) / 11, 0, 1) * clamp((this.t - 20) / 45, 0, 1))); if (u.hold > 0) vt = 0; vt = Math.min(vt, 75); const a = clamp((vt - u.v) * 2.8, -10 * G, 8 * G); u.brake = a < -1; u.v = Math.max(0, u.v + a * dt); const turn = Math.min(u.v / 5.5, 12 * G / Math.max(3, u.v)); u.psi += clamp(wrap(want - u.psi), -turn * dt, turn * dt); u.vx = Math.sin(u.psi) * u.v; u.vs = Math.cos(u.psi) * u.v; const nx = u.x + u.vx * dt, ns = u.s + u.vs * dt; if (C.people?._wall(nx + Math.sin(u.psi) * 1.8, ns + Math.cos(u.psi) * 1.8)) { u.v *= Math.exp(-dt * 6); u.psi += dt * 0.8 * (i % 2 ? 1 : -1); u.wallT = (u.wallT || 0) + dt; if (u.wallT > 1.2) { u.wallT = 0; u.free = false; const l = C.locate(u.x, u.s); if (l) { u.e = l.e; u.dir = 1; u.p = l.d; u.pv = u.nx = null; } } } else { u.x = nx; u.s = ns; }
      const h = C.deckAt(u.x, u.s, C.y) + N.H(u.x, u.s); u.pitch = u.v > 2 ? Math.atan2(h - u.h, u.v * dt) * 0.5 : 0; u.h = h; return;
    }
    // over the streets to where he is now
    if ((u.rt -= dt) <= 0) { u.rt = 1.1 + i * 0.13; const l = C.loc, r = C.route(veh.x, veh.s, { e: u.e, dir: u.dir, d: u.dir > 0 ? u.p : u.e.len - u.p }, l.e && l.dist < l.e.w / 2 + 20 ? l : null, this.phase === 'chase'), fresh = !u.way; u.way = r; let q = 0; if (r) for (const w of r) q += w.e.len; u.todo = r ? q - u.p : 1e9; u.flip = !!r && r[0].e === u.e && r[0].dir !== u.dir; if (u.flip && (u.v < 7 || fresh)) { u.flip = false; u.dir = -u.dir; u.p = u.e.len - u.p; u.pv = null; } }
    const plan = () => { const w = u.way, k = w ? w.findIndex((q) => q.e === u.e && q.dir === u.dir) : -1; if (k >= 0 && w[k + 1]) { const q = w[k + 1], a = N.at(u.e, u.dir > 0 ? u.e.len - 1 : 1, {}), b = N.at(q.e, q.dir > 0 ? 1 : q.e.len - 1, {}); return { e: q.e, dir: q.dir, turn: wrap(Math.atan2(b.tx * q.dir, b.ts * q.dir) - Math.atan2(a.tx * u.dir, a.ts * u.dir)) }; } return C._next(u); };
    if (!u.nx || u.rt > 1) u.nx = u.p < u.e.len - 12 || !u.nx ? plan() : u.nx; const left = u.e.len - u.p, tr = N.trim(u.e, u.dir > 0 ? u.e.b : u.e.a); u.tr = Math.max(4, tr);
    const tire = clamp((v - 14) / 11, 0, 1) * clamp((this.t - 20) / 45, 0, 1);   // whoever really drives gets away in the end
    let vt = Math.min(u.e.v * 2.3 + 10, 74, Math.max(v + (d > 165 && v > 8 ? 4 : d > 90 ? 13 : 9) * (1 - tire) - 5 * tire, d > 165 && v > 8 ? 20 : d > 90 ? 32 : 23)); const turn = u.nx ? Math.abs(u.nx.turn) : 1.5; if (turn > 0.3) vt = Math.min(vt, Math.sqrt((turn > 0.9 ? 9.5 : 17) ** 2 * G + 2 * 7 * G * Math.max(0, left - tr))); if (u.pv && u.pvT > 0.5 && u.p < 8) vt = Math.min(vt, 12);
    if (u.flip) vt = Math.min(vt, 5);
    // past the others: they pull over to the right, he goes by on the left
    let sl = 0; for (const o of [...C.cars, ...C.tramCars()]) { const ox = o.x - u.x, os = o.s - u.s, f = ox * Math.sin(u.psi) + os * Math.cos(u.psi), la = ox * Math.cos(u.psi) - os * Math.sin(u.psi); if (f > -4 && f < 10 + u.v * 1.3 && Math.abs(la) < 2.6) { sl = -2.7; vt = Math.min(vt, Math.max(9, o.v + 8)); if (f < 7 && f > 0 && Math.abs(la) < 1.7) vt = Math.min(vt, Math.max(1.5, o.v)); } } u.sl += clamp(sl - (u.sl || 0), -3 * dt, 3 * dt);
    if (u.hold > 0) vt = 0; if (this.phase === 'stop' && v < 2 && d < 20) vt = 0; const a = clamp((vt - u.v) * 2.6, -10 * G, 7.5 * G); u.brake = a < -1; u.v = Math.max(0, u.v + a * dt); u.p += u.v * dt;
    if (u.p >= u.e.len) { const n = u.nx || plan(); if (!n) { u.p = u.e.len; u.dir = u.e.one ? u.dir : -u.dir; if (!u.e.one) u.p = 0; else u.lost = true; u.pv = null; } else { u.pv = { e: u.e, dir: u.dir, k: 0, turn: n.turn, r: C._reach(u.e, u.dir, n) }; u.pvT = Math.abs(n.turn); u.tr0 = u.tr; u.p -= u.e.len; u.e = n.e; u.dir = n.dir; u.nx = plan(); } }
    u.x -= u.fx; u.s -= u.fs; C._where(u, dt); u.fx *= Math.exp(-dt * 2.5); u.fs *= Math.exp(-dt * 2.5); u.x += u.fx; u.s += u.fs;
  }
}
