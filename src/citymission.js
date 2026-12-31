// A story mission in the night city (what is in one: missions.js): goes through its legs one after another. It uses the
// sat-nav, the light beam and the map pin of cityjobs.js, the doors of nightlife.js, the police of citycops.js and, for
// some legs, a whole phone job from cityphone.js.
import { MISSIONS, SPOTS, TAIL_AS, VENUES } from './missions.js';
import { beamOnly } from './modes.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), km = (d) => (d < 950 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km');
export class CityMission {
  /** ui: { t, toast, say(who, text, mood), hud(phone) } */
  constructor(ui) { this.ui = ui; this.def = null; this.state = 'off'; }
  get on() { return this.state !== 'off'; }
  get standing() { return this.state === 'wait'; }
  reset() { this._gone(); if (this.phone) this.phone.as = null; this.def = null; this.state = 'off'; }
  start(id, C, J, phone) { this.reset(); this.def = MISSIONS[id]; if (!this.def) return; this.C = C; this.J = J; this.phone = phone; this.i = -1; this.next = 1.6; this.state = 'gap'; this.res = ''; }
  _gone() { if (this.man) this.man.gone = true; this.man = null; }
  _place(id) { const v = VENUES[id], s = SPOTS[id]; if (v) return [v[3], v[4], v[0]]; if (s[3] === 'depot') { const y = this.C.yard(); return [y.x, y.s, s[0], y]; } return [s[1], s[2], s[0]]; }
  _target(p, len) { const J = this.J; J._clear(); J._put(beamOnly(), p); if (len) J.len = len; }
  _leg() {
    this.i++; const l = this.leg = this.def.legs[this.i], J = this.J; J._clear(); J.target = null; J.nav.stop(); this.t = this.w = 0; this.door = false; if (!l) { this.state = 'off'; this.res = 'won'; return; }
    if (l.say) this.ui.say(...l.say); if (l.title) this.ui.toast(l.title, `${this.i + 1}/${this.def.legs.length}`, '');
    if (l.phone) { const P = this.phone; P.as = l.as ? { who: l.as, l: TAIL_AS[l.as] } : null; P.state = 'idle'; P.next = 1e9; P.kind = l.phone; this.n0 = P.done; if (l.phone === 'bank') P._say('say'); P._begin(); this.state = 'phone'; return; }
    if (l.cops) { this.C.cops.hunt('FAHNDUNG', l.cops); this.state = 'cops'; return; }
    const id = l.go || l.ride, [x, s, name, yard] = this._place(id); this._target(yard ? { ...yard, h: yard.h || 0, name } : J._near(x, s, name)); this.lim = l.time ? Math.round(J.len / 11 * l.time + 25) : 0; this.state = 'go';
  }
  /** the person at the door: walks out to the car, or back in */
  _walk(out) {
    const d = this.C.night?.door(this.leg.go || this.leg.ride), v = this.C.veh; if (!d) return false; const X = d.wx - d.ox * 0.9, S = d.ws - d.os * 0.9; if (out) { this.man = this.C.pulse.man(X, S, 0, (p) => { if (this.leg.ride) { p.c1 = [0.12, 0.12, 0.15]; p.c2 = [0.1, 0.1, 0.12]; } }); this.man.v = 2.3; this.man.to = [v.x + Math.cos(v.psi) * 1.5 * d.sd * (Math.cos(v.psi - d.psi) > 0 ? 1 : -1), v.s - Math.sin(v.psi) * 1.5 * d.sd * (Math.cos(v.psi - d.psi) > 0 ? 1 : -1)]; } else if (this.man) { this.man.to = [X, S]; this.man.end = true; this.man = null; } return true;
  }
  /** @returns what the strip at the top shows, or null; res turns 'won' or 'lost' */
  update(dt, veh, K) {
    if (this.state === 'off') return null; const J = this.J, T = this.ui.t, l = this.leg, N = `${this.i + 1}/${this.def.legs.length}`; this.t += dt;
    if (this.state === 'gap') { if ((this.next -= dt) < 0) this._leg(); return null; }
    const done = (gap = 0.6) => { this.state = 'gap'; this.next = gap; J._clear(); J.nav.stop(); J.target = null; };
    if (this.state === 'phone') { const ev = this.phone.update(dt, veh, K); if (!this.phone.busy) { if (this.phone.done > this.n0) done(1); else { this.state = 'off'; this.res = 'lost'; } } return ev; }
    if (this.state === 'cops') { if (!K.active && this.t > 1) { done(); return null; } return { title: 'LOSE THE POLICE', sub: `${T('get out of sight')} · ${N}`, bar: clamp(1 - K.heat / 20, 0, 1), kind: 'chase' }; }
    const at = Math.hypot(J.target.x - veh.x, J.target.s - veh.s), left = this.lim ? Math.ceil(this.lim - this.t) : 1e9; if (this.state === 'go' && left < 0) { this.state = 'off'; this.res = 'late'; return null; }
    const id = l.go || l.ride; if (!this.door && VENUES[id] && at < 320) { const d = this.C.night?.door(id); if (d) { this.door = true; this._target({ x: d.x, s: d.s, h: 0, name: VENUES[id][0], psi: d.psi }, J.len); } }
    if (this.state === 'wait') { if (Math.hypot(veh.x - this.px, veh.s - this.ps) > 6) { this._gone(); this.state = 'go'; this.w = 0; return null; } const m = this.man, r = m ? Math.hypot(m.x - m.to[0], m.s - m.to[1]) : 0; if (!m || r < 0.5 || this.t > 14) { if (l.ride) { this._gone(); this.ui.door?.(); } else { this._walk(false); this.ui.cash?.(); } done(0.9); return null; } return { title: 'WAIT', sub: T(l.ride ? 'they are getting in' : 'they are bringing it out'), bar: clamp(1 - r / 9, 0, 1), kind: 'good' }; }
    if (K.active) return { title: 'LOSE THE POLICE', sub: T('get out of sight first'), bar: clamp(1 - K.heat / 20, 0, 1), kind: 'chase' };
    if (at < 12 && veh.speed < 1.4) { this.w += dt; if (this.w > 0.7) { this.px = veh.x; this.ps = veh.s; if (VENUES[id] && this._walk(true)) { this.state = 'wait'; this.t0 = this.t; this.t = 0; return null; } done(); return null; } } else this.w = 0;
    return { title: at < 28 ? 'STOP HERE' : `${l.title} · ${km(J.nav.left)}`, sub: `${J.nav.text() || N}${this.lim ? ` · ${left} s` : ''}`, bar: clamp(1 - J.nav.left / J.len, 0, 1), kind: left < 15 ? 'bad' : 'good' };
  }
}
