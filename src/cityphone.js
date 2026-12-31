// The phone in Hamburg: now and then somebody rings with a job. The card shows who it is and what they want, and two
// buttons. Then the sat-nav leads the way: to the bank, to the man who has to disappear, to the drop. What is said and
// what it pays is in calls.js; the sat-nav, the pin on the map and the light beam belong to cityjobs.js.
import * as THREE from 'three';
import { CALLERS, CALLS } from './calls.js';
import { person, beamOnly } from './modes.js';
import { SIGHTS } from './cityjobs.js';
import { avatarSVG } from './avatar.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), km = (d) => (d < 950 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'), pick = (l) => l[Math.random() * l.length | 0];
const ORDER = ['bank', 'tail', 'run', 'ship', 'bet', 'bag', 'blood'];

export class CityPhone {
  /** ui: { say(person, text, mood), toast, t, euro, ring(on), pay(n, kind), cast(id) } */
  constructor(ui) {
    this.ui = ui; this.as = null; this.state = 'off'; this.n = 0; const el = this.el = document.createElement('div'); el.id = 'phone'; el.className = 'phone hidden';
    el.innerHTML = '<div class="ph-top"><i class="face"></i><div><small class="ph-in"></small><b class="ph-who" data-noi18n></b></div><u></u></div><h3></h3><p></p><div class="ph-row"><span class="ph-pay"></span><span class="ph-risk"></span></div><div class="ph-btn"><button class="no"></button><button class="yes"></button></div>'; document.body.appendChild(el);
    el.querySelector('.yes').onclick = () => this.answer(true); el.querySelector('.no').onclick = () => this.answer(false);
  }
  reset(C, J, on) { this._hide(); this.drop(); this.C = C; this.J = J; this.state = on ? 'idle' : 'off'; this.next = 28; this.kind = ''; this.done = 0; }
  get busy() { return this.state !== 'off' && this.state !== 'idle' && this.state !== 'ring'; }
  get ringing() { return this.state === 'ring'; }
  _hide() { this.el.classList.add('hidden'); document.body.classList.remove('ringing'); this.ui.ring(false); }
  _who(k) { const c = CALLERS[k], h = c.host && this.ui.cast(c.host); return h ? { ...h, name: h.name || c.name, voice: { ...h.voice, vid: c.vid } } : { ...c, opts: { accent: c.col }, voice: { g: 'm', pitch: 1, rate: 1, vid: c.vid } }; }
  _say(w, mood) { if (this.as) { const q = this.as.l[w]; if (q) this.ui.say(this.ui.cast(this.as.who), pick(q), mood || 'neutral'); return; } const l = CALLS[this.kind]?.[w]; if (!l?.length) return; const p = this._who(this.kind); if (this.kind === 'bank' && (w === 'go' || w === 'cops')) { p.name = 'MASKE'; p.voice = { ...p.voice, vid: 'r_loud' }; } this.ui.say(p, pick(l), mood || 'neutral'); }
  ring(kind) {
    if (!kind && !this.done && this.C.port?.near) kind = 'ship'; this.kind = kind || ORDER[this.n++ % ORDER.length]; const c = CALLS[this.kind], p = this._who(this.kind), q = (s) => this.el.querySelector(s), t = this.ui.t; this.state = 'ring'; this.t = 0; this.spoke = false; q('.face').innerHTML = avatarSVG(p.look, { ...p.opts, mood: 'neutral' }); this.el.style.setProperty('--c', p.col || '#58c777'); q('.ph-in').textContent = t('INCOMING CALL'); q('.ph-who').textContent = p.name; q('h3').textContent = t(c.title); q('p').textContent = t(c.task); q('.ph-pay').textContent = this.ui.euro(c.pay); q('.ph-risk').textContent = c.risk ? `${t('RISK')} ${'●'.repeat(c.risk)}${'○'.repeat(3 - c.risk)}` : t('LEGAL'); q('.yes').textContent = t('ACCEPT'); q('.no').textContent = t('DECLINE'); this.el.classList.remove('hidden'); document.body.classList.add('ringing'); this.ui.ring(true);
  }
  answer(yes) { if (this.state !== 'ring') return; this._hide(); this.ui.hush?.(); if (yes) { this._begin(); return; } this._say('no'); this.state = 'idle'; this.next = 60 + Math.random() * 40; }
  /** the job is over, whichever way: everything it put into the street goes */
  drop() { const J = this.J; this.swat = null; if (this.car) { this.car.pull = false; this.car.fast = 0; this.car = null; } for (const o of this.men || []) o.parent?.remove(o); this.men = null; if (this.busy && J?.C) { J._clear(); J.nav?.stop(); J.target = null; } if (this.busy) { this.state = 'idle'; this.next = 55 + Math.random() * 40; } this.kind = this.state === 'ring' ? this.kind : ''; }
  _fail(why) { this._say('fail', 'angry'); this.ui.toast('JOB FAILED', this.ui.t(why), 'bad'); this.drop(); }
  _pay() { const c = CALLS[this.kind], k = this.kind; this._say('end', 'smile'); this.done++; const n = Math.round(c.pay * (this.bonus || 1) / 10) * 10; this.ui.toast('JOB DONE', '+' + this.ui.euro(n), 'good'); this.ui.pay(n, k); this.drop(); }
  _to(p, state, obj) { const J = this.J; J._clear(); J._put(obj || beamOnly(), p); this.state = state; this.w = 0; this.t = 0; }
  _where(p) { const q = this.J._quarter(p); return p.name && p.name !== q ? `${p.name}, ${q}` : q; }

  _begin() {
    const J = this.J, C = this.C; this.bonus = 1; this.ok = 100; J.target = null; J.nav.stop(); this.hot = false;
    if (this.kind === 'bank') { const p = J._drive(1700, 600, 1700); this.p = null; this._to(p, 'drive'); this.ui.toast('BANK JOB', `${this.ui.t('Park outside the bank')} · ${this._where(p)}`, ''); }
    else if (this.kind === 'run') { const p = J._drive(1300, 400, 1500); this._to(p, 'fetch', person(true)); this.ui.toast('ON THE RUN', this._where(p), ''); }
    else if (this.kind === 'bag' || this.kind === 'blood') { const p = J._drive(1100, 350, 1300); this._to(p, 'fetch'); this.ui.toast(CALLS[this.kind].title, this._where(p), ''); }
    else if (this.kind === 'ship') { const n = Math.random() * 12 | 0, p = C.port.dock(n); if (!p.box.full) p.box.fill(); this.goods = p.box.goodsName(); this._to(p, 'fetch'); this.bonus = clamp(1 + (J.len - 3000) / 12000, 1, 2.5); this.ui.toast('SHIPMENT', `${this.ui.t('Container')} ${n + 1} · ${this.ui.t(this.goods)} · Terminal Altenwerder`, ''); }
    else if (this.kind === 'bet') { const l = SIGHTS.map((q) => [Math.abs(Math.hypot(q[1] - C.px, q[2] - C.ps) - 3300), q]).sort((a, b) => a[0] - b[0]), q = l[Math.random() * 3 | 0][1]; this._to(J._near(q[1], q[2], q[0]), 'race'); this.lim = J.len / 14.5 + 20; this._say('go', 'urgent'); this.ui.toast('THE BET', `${q[0]} · ${Math.round(this.lim)} s`, ''); }
    else { this.state = 'find'; this.t = 0; }
  }
  /** a kerb with a house wall behind it: the bank */
  _door(x, s) {
    const N = this.C.net, l = new Set(), tmp = []; let best = null, b = -1e9; for (const [i, j] of [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]]) for (const k of N.near(x + i, s + j, tmp)) l.add(k);
    for (const k of l) { const e = N.edges[k]; if (e.cls < 2 || e.link || e.up || e.len < 40) continue; for (let d = 16; d < e.len - 16; d += 9) for (const sd of e.one ? [1] : [1, -1]) { const o = N.at(e, d, {}), lat = sd * (e.w / 2 + 0.9), p = { x: o.x + o.ts * lat, s: o.s - o.tx * lat, h: o.h, name: e.name, psi: Math.atan2(o.tx, o.ts), sd }; const w = this._wall(p); if (!w || w > 11) continue; const q = this._wall({ ...p, x: p.x + o.tx * 3.4, s: p.s + o.ts * 3.4 }), r = this._wall({ ...p, x: p.x - o.tx * 3.4, s: p.s - o.ts * 3.4 }), v = -Math.abs(q - w) * 6 - Math.abs(r - w) * 6 - Math.hypot(p.x - x, p.s - s) * 0.03 - w * 0.3; if (v > b) { b = v; p.wall = w; best = p; } } } return best;
  }
  _out(p) { return [Math.cos(p.psi) * p.sd, -Math.sin(p.psi) * p.sd]; }
  _wall(p) { const P = this.C.people, [ox, os] = this._out(p); if (!this.C._tileAt(p.x, p.s)) return 0; for (let d = 2.5; d < 15; d += 0.3) if (P._wall(p.x + ox * d, p.s + os * d)) return d > 3.5 ? d : 0; return 0; }
  _at(obj, p, out, along = 0, face = 0) { const [ox, os] = this._out(p), x = p.x + ox * out + Math.sin(p.psi) * along, s = p.s + os * out + Math.cos(p.psi) * along; obj.position.set(x, this.C.net.H(x, s) + 0.12, -s); obj.rotation.y = Math.atan2(ox, -os) + Math.PI + face; return obj; }
  _bank(p) {
    const g = new THREE.Group(), M = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: e || 0, emissiveIntensity: e ? 0.5 : 0 }), c = document.createElement('canvas'); c.width = 1024; c.height = 160; const q = c.getContext('2d'); q.fillStyle = '#0c3b2e'; q.fillRect(0, 0, 1024, 160); q.fillStyle = '#f3d27a'; q.font = '700 112px "Barlow Condensed", system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('HANSEBANK', 512, 86, 960); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const add = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; }, stone = M(0xcfc6b2), sg = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.5 }), dark = M(0x1c2622, 0x2a2008);
    add(7.4, 0.95, 0.35, sg, 0, 4, 0.3); add(8, 0.25, 0.9, stone, 0, 4.65, 0.35); for (const x of [-3.5, -1.25, 1.25, 3.5]) add(0.42, 3.55, 0.42, stone, x, 1.77, 0.32); add(2, 3.2, 0.12, dark, 0, 1.6, 0.12); add(1.7, 2.6, 0.12, dark, -2.4, 1.7, 0.12); add(1.7, 2.6, 0.12, dark, 2.4, 1.7, 0.12); add(0.05, 1.2, 0.08, M(0xd8b04a), 0.1, 1.4, 0.22);
    this._at(g, p, p.wall, 0); this.C.group.add(g); this.J.objs.push(g); this.p = p;
  }
  /** three men in balaclavas, each with a bag over the shoulder and a gun in the hand */
  _crew(p) {
    this.men = [0, 1, 2].map((i) => { const g = robber(i); this._at(g, p, p.wall - 0.4, (i - 1) * 0.5); g.userData.d = p.wall - 0.4; g.userData.t = -i * 0.7; this.C.group.add(g); return g; });
  }
  _run(dt, veh) {   // out of the door, across the pavement, into the car
    let left = 0; for (const [i, m] of this.men.entries()) { const u = m.userData; if (u.in) continue; u.t += dt; if (u.t < 0) { m.visible = false; left++; continue; } m.visible = true; const tx = veh.x + Math.cos(veh.psi) * (i === 1 ? -1.1 : 1.1) - Math.sin(veh.psi) * (i ? 0.7 : -0.2), ts = veh.s - Math.sin(veh.psi) * (i === 1 ? -1.1 : 1.1) - Math.cos(veh.psi) * (i ? 0.7 : -0.2), x = m.position.x, s = -m.position.z, dx = tx - x, ds = ts - s, d = Math.hypot(dx, ds); if (d < 0.6) { u.in = true; m.visible = false; this.ui.door?.(); continue; } left++; const v = Math.min(5.2 * dt, d); const nx = x + dx / d * v, ns = s + ds / d * v; m.position.set(nx, this.C.net.H(nx, ns) + 0.1 + Math.abs(Math.sin(u.t * 11)) * 0.06, -ns); m.rotation.y = Math.atan2(dx, -ds); u.legs[0].rotation.x = Math.sin(u.t * 11) * 0.95; u.legs[1].rotation.x = -Math.sin(u.t * 11) * 0.95; u.arm.rotation.x = Math.sin(u.t * 11) * 0.7; }
    return left;
  }
  /** a quiet place out of town (or at its edge) with a shed standing beside the road */
  _shed() {
    const J = this.J, C = this.C, N = C.net; let p = null; for (let k = 0; k < 30; k++) { p = J._spot(C.px, C.ps, 1800, 4600, false); if (!p) break; const [ox, os] = this._out(p); let ok = true; for (const d of [8, 16, 26]) for (const a of [-13, 0, 13]) { const x = p.x + ox * d + Math.sin(p.psi) * a, s = p.s + os * d + Math.cos(p.psi) * a; if (N.wet(x, s) > 0 || this.C.people._street(x, s, 1.5) || (C._tileAt(x, s) && this._fence(x, s))) ok = false; } if (ok) break; } return p || J._drive(2300, 1100, 4000);
  }
  _warehouse(p) {
    const g = new THREE.Group(), tex = corrugated(), M = (c, map) => new THREE.MeshStandardMaterial({ color: c, map: map || null, roughness: 0.75, metalness: map ? 0.25 : 0 }), add = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; }, tin = M(0x7d8b8c, tex), roof = M(0x4a5052, tex), dark = M(0x121416), con = M(0x8e8b84);
    add(24, 6.4, 13, tin, 0, 2.7, -7); for (const s of [-1, 1]) { const b = add(24.8, 0.14, 7.1, roof, 0, 6.65, -7 + s * 3.35); b.rotation.x = s * 0.21; } add(6, 4.4, 0.1, dark, -4, 2.2, -0.46); add(3, 4.4, 0.12, M(0xa3492c, tex), -8.6, 2.2, -0.4); add(3, 4.4, 0.12, M(0xa3492c, tex), 0.6, 2.2, -0.4); add(1.1, 2.2, 0.1, M(0x3b4a52), 7, 1.1, -0.45); for (const x of [4, 9.5]) add(1.8, 1, 0.08, M(0x26343c), x, 3.4, -0.46); add(24, 1.2, 14, con, 0, -0.55, -7); add(26, 0.16, 7, con, 0, 0.0, 3);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.4), new THREE.MeshStandardMaterial({ emissive: 0xffd79a, emissiveIntensity: 3 })); l.position.set(-4, 5, -0.2); g.add(l); for (let i = 0; i < 5; i++) add(1.2, 0.9 + (i % 2) * 0.9, 1.2, M(0x7a5a38), 9 + (i % 3) * 1.4 - 2, 0.5 + (i % 2) * 0.4, 0.8 + (i / 3 | 0) * 1.4);
    this._at(g, p, 10, 0); this.C.group.add(g); this.J.objs.push(g);
  }
  /** a wall, a fence or a hedge within a few metres */
  _fence(x, s) { const t = this.C._tileAt(x, s), l = t?.grid.get(this.C._ck(x, s)); if (!l) return false; for (const q of l) { const S = t.S, ax = S[q], as = S[q + 1], vx = S[q + 2] - ax, vs = S[q + 3] - as, u = clamp(((x - ax) * vx + (s - as) * vs) / (vx * vx + vs * vs || 1), 0, 1); if (Math.hypot(x - ax - vx * u, s - as - vs * u) < 5) return true; } return false; }
  _hunt(K, n) { K.hunt({ bank: 'BANKRAUB', run: 'FAHNDUNG' }[this.kind] || 'FLUCHT', n); this.hot = true; this.said = false; }
  /** once the land there is loaded: the nearest plot by the road with nothing on it, no trees either */
  _yard(x, s) {
    const C = this.C, N = C.net, P = C.people, l = new Set(), tmp = [], T = new Set(), W = []; let best = null, b = 1e9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { for (const k of N.near(x + i * 70, s + j * 70, tmp)) l.add(k); const t = C._tileAt(x + i * 70, s + j * 70); if (t) T.add(t); }
    for (const t of T) for (let i = 0; i < t.trees.length; i += 4) if (Math.abs(t.trees[i] - x) < 190 && Math.abs(t.trees[i + 1] - s) < 190) W.push([t.trees[i], t.trees[i + 1]]);
    for (const k of l) { const e = N.edges[k]; if (e.cls < 2 || e.link || e.up || e.len < 40) continue; for (let d = 16; d < e.len - 16; d += 8) for (const sd of e.one ? [1] : [1, -1]) { const o = N.at(e, d, {}), lat = sd * (e.w / 2 + 0.9), p = { x: o.x + o.ts * lat, s: o.s - o.tx * lat, h: o.h, name: e.name, psi: Math.atan2(o.tx, o.ts), sd }, D = Math.hypot(p.x - x, p.s - s); if (D > 150 || D > b || !C._tileAt(p.x, p.s)) continue; const [ox, os] = this._out(p);
      if (W.some(([X, S]) => { const u = (X - p.x) * ox + (S - p.s) * os, v = (X - p.x) * o.tx + (S - p.s) * o.ts; return u > 1 && u < 27 && Math.abs(v) < 16; })) continue; let ok = true; for (let u = 4; u < 27 && ok; u += 3) for (let v = -14; v <= 14; v += 3.5) { const X = p.x + ox * u + o.tx * v, S = p.s + os * u + o.ts * v; if (N.wet(X, S) > 0 || P._street(X, S, 0.5) || P._wall(X, S) || this._fence(X, S)) { ok = false; break; } } if (ok) { b = D; best = p; } } } return best;
  }
  _off() { this.yard = false; const p = this._shed(); this._to(p, 'deliver'); if (this.kind === 'bank') this._warehouse(p); }
  hit(dv) { if (this.kind === 'blood' && this.state === 'carry' && dv > 1) { this.ok = Math.max(0, this.ok - dv * 7); this.ui.toast('CAREFUL!', `${Math.round(this.ok)}%`, 'bad'); } }

  /** @returns what the strip at the top shows, or null */
  update(dt, veh, K) {
    if (this.state === 'off') return null; const J = this.J, T = this.ui.t;
    if (this.state === 'idle') { if (!K.active && (this.next -= dt) < 0) this.ring(); return null; }
    if (this.state === 'ring') { this.t += dt; if (this.t > 0.9 && !this.spoke) { this.spoke = true; this.ui.ring(false); this._say('say'); } this.el.querySelector('u').style.transform = `scaleX(${clamp(1 - this.t / 18, 0, 1)})`; if (this.t > 18) { this._hide(); this.state = 'idle'; this.next = 50; } return null; }
    const c = CALLS[this.kind], at = J.target ? Math.hypot(J.target.x - veh.x, J.target.s - veh.s) : 1e9, stop = at < 11 && veh.speed < 1.4, go = J.nav.text(), bar = J.len ? clamp(1 - J.nav.left / J.len, 0, 1) : 0, ev = (title, sub, b = bar, kind = '') => ({ title, sub, bar: b, kind }); this.t += dt;
    if (this.state === 'drive') {
      if (!this.p && at < 340 && this.C._tileAt(J.target.x, J.target.s)) { const p = this._door(J.target.x, J.target.s) || Object.assign(J.target, { wall: 9 }), len = J.len; this._to(p, 'drive'); J.len = len; this._bank(p); return null; }
      if (stop && this.p) { this.state = 'wait'; this.t = 0; this._say('wait'); } return ev(at < 30 ? 'PARK HERE' : 'TO THE BANK', at < 30 ? T('stop at the kerb by the door') : `${km(J.nav.left)} · ${go}`); }
    if (this.state === 'wait') {
      if (at > 24) { this._fail('You left them behind.'); return null; } if (!this.men && this.t > 4.5) { this._crew(this.p); this.ui.alarm?.(); this.ui.toast('ALARM!', T('They are coming out!'), 'bad'); } if (this.men && !this._run(dt, veh)) { this.men = null; this._say('go', 'urgent'); this._off(); this.state = 'flee'; this.wait = 2.5; return null; } return ev('WAIT', T(this.men ? 'they are getting in' : 'keep the engine running'), clamp(this.t / 9, 0, 1), this.men ? 'warn' : '');
    }
    if (this.state === 'fetch') { if (stop) { this.w += dt; if (this.w > 1) { this._say('go'); if (this.kind === 'run') { this._off(); this.state = 'flee'; this.wait = 9; } else { const sh = this.kind === 'ship', p = sh ? J._drive(7000, 1300, 4300) : J._drive(2300, 1100, 2600); this._to(p, 'carry'); if (sh) this.ui.toast(this.ui.t(this.goods).toUpperCase(), `${this.ui.t('loaded')} · ${this._where(p)}`, 'good'); this.lim = J.len / (sh ? 9 : 10.5) + (sh ? 60 : 30); this.wait = this.kind === 'bag' && Math.random() < 0.65 ? 12 + Math.random() * 14 : 1e9; } } } else this.w = 0; return ev(at < 25 ? 'STOP HERE' : 'PICK UP', `${km(J.nav.left)} · ${go}`); }
    if (this.kind === 'bank' && !this.yard && at < 400 && (this.state === 'flee' || this.state === 'deliver') && this.C._tileAt(J.target.x, J.target.s)) { this.yard = true; const p = this._yard(J.target.x, J.target.s); if (p) { const st = this.state, tm = this.t, len = J.len; this._to(p, st); this._warehouse(p); this.t = tm; J.len = len; return null; } }
    if (this.state === 'flee' || (this.state === 'carry' && (this.hot || this.t > this.wait))) {
      if (!this.hot) { if (this.t > this.wait) this._hunt(K, c.risk); return ev('GO!', `${km(J.nav.left)} · ${go}`, bar, 'good'); }
      if (K.active) { if (!this.said && this.t > this.wait + 3.5) { this.said = true; this._say('cops', 'angry'); } return ev('LOSE THE POLICE', T('get out of sight before you go to the drop'), clamp(1 - K.heat / 20, 0, 1), 'chase'); }
      this.hot = false; this.wait = 1e9; this._say('clear'); if (this.state === 'flee') this.state = 'deliver'; J.nav.to(J.target.x, J.target.s); J.len = Math.max(200, J.nav.left);
    }
    if (this.state === 'deliver' || this.state === 'carry') {
      if (K.active) return ev('LOSE THE POLICE', T('get out of sight before you go to the drop'), clamp(1 - K.heat / 20, 0, 1), 'chase'); if (stop) { this.w += dt; if (this.w > 0.9) { if (this.kind === 'blood') this.bonus = clamp(0.4 + 0.6 * this.ok / 100, 0.4, 1) * (this.t > this.lim ? 0.6 : 1.1); this._pay(); return null; } } else this.w = 0;
      const n = this.kind === 'bank' ? 'TO THE WAREHOUSE' : this.kind === 'blood' ? 'TO THE CLINIC' : this.kind === 'ship' ? 'TO THE CUSTOMER' : 'TO THE DROP', left = Math.ceil(this.lim - this.t); return ev(at < 25 ? 'STOP HERE' : n, `${km(J.nav.left)} · ${go}${this.kind === 'blood' ? ` · ${left > 0 ? left + ' s' : T('late')} · ${Math.round(this.ok)}%` : ''}`, bar, this.kind === 'blood' && (left < 0 || this.ok < 50) ? 'bad' : 'good');
    }
    if (this.state === 'race') { const left = this.lim - this.t; if (at < 24) { this.bonus = 1 + clamp(left / this.lim, 0, 0.4); this._pay(); return null; } if (left < 0) { this._fail('The time ran out.'); return null; } return ev(`${Math.ceil(left)} s`, `${km(J.nav.left)} · ${go}`, clamp(left / this.lim, 0, 1), left < 15 ? 'bad' : 'race'); }
    if (this.state === 'find') {   // somebody nearby drives off, and he must not see you
      const l = this.C.cars.filter((q) => !q.crashed && !q.race && q.v > 3 && !['bus', 'police', 'tractor', 'truck', 'kasten', 'koffer', 'post', 'taxi'].includes(q.kind)).map((q) => [Math.hypot(q.x - veh.x, q.s - veh.s) + (Math.sin(veh.psi) * (q.x - veh.x) + Math.cos(veh.psi) * (q.s - veh.s) > 0 ? 0 : 200), q]).filter(([d]) => d > 25 && d < 380).sort((a, b) => a[0] - b[0]);
      if (l.length) { this.car = l[0][1]; this.car.booked = true; this.need = 65; this.got = this.bad = 0; this.state = 'tail'; J._clear(); this.mark = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xb98cff })); this.C.group.add(this.mark); J.objs.push(this.mark); this.ui.toast('FOLLOW THAT CAR', T('the one with the purple marker'), ''); } else if (this.t > 25) this._fail('He is gone.'); return ev('FOLLOW THAT CAR', T('looking for the car'), 0);
    }
    if (this.state === 'tail') {
      const q = this.car, d = Math.hypot(q.x - veh.x, q.s - veh.s); J.target = q; if (!this.C.cars.includes(q) || q.crashed || d > 420) { this._fail(q.crashed ? 'He has crashed.' : 'You lost him.'); return null; } this.mark.position.set(q.x, q.h + 3.1 + Math.sin(performance.now() / 200) * 0.2, -q.s); this.mark.rotation.y += dt * 2; if ((this.nt = (this.nt || 0) - dt) <= 0) { this.nt = 2; if (d > 130) J.nav.to(q.x, q.s); else J.nav.stop(); }
      const near = d < 25 && veh.speed > 2.5, far = d > 130; if (!near && !far) { this.got += dt; this.bad = Math.max(0, this.bad - dt * 0.4); } else { this.bad += dt * (near ? 1 : 0.5); if ((this.warn = (this.warn || 0) - dt) < 0) { this.warn = 9; this._say(near ? 'close' : 'far', 'angry'); } } if (this.bad > 9) { this._fail(near ? 'He has seen you.' : 'You lost him.'); return null; }
      if (this.got > this.need) { q.pull = true; this.ui.toast('THE HIDING PLACE', this._where({ x: q.x, s: q.s, name: q.e.name }), 'good'); this._pay(); return null; } return ev(near ? 'TOO CLOSE' : far ? 'TOO FAR AWAY' : 'FOLLOW THAT CAR', `${Math.round(d)} m · 25–130 m`, this.got / this.need, near || far ? 'bad' : 'good');
    }
    return null;
  }
}

let RM = null, CT = null;
function corrugated() { if (CT) return CT; const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); for (let x = 0; x < 256; x++) { const v = 205 + Math.round(Math.sin(x / 256 * Math.PI * 2 * 16) * 42); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 64); } for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(110,70,40,${Math.random() * 0.13})`; g.fillRect(Math.random() * 256, Math.random() * 30, 3 + Math.random() * 6, 64); } CT = new THREE.CanvasTexture(c); CT.colorSpace = THREE.SRGBColorSpace; CT.wrapS = CT.wrapT = THREE.RepeatWrapping; CT.repeat.set(3, 1); return CT; }
export function robber(i = 0) {
  const m = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r }); RM ||= { black: m(0x17181b), coat: [m(0x23262c), m(0x2b2622), m(0x1f2a26)], skin: m(0xd8a583), bag: m(0x2f3b2c), strap: m(0x15170f), gun: m(0x0b0c0e, 0.35), boot: m(0x0d0d0e), eye: m(0x101010, 0.3) };
  const G = new THREE.Group(), add = (p, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }, cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), legs = [-0.1, 0.1].map((x) => { const l = new THREE.Group(); l.position.set(x, 0.86, 0); add(l, cap(0.085, 0.62), RM.black, 0, -0.4, 0); add(l, new THREE.BoxGeometry(0.12, 0.1, 0.27), RM.boot, 0, -0.8, 0.05); G.add(l); return l; });
  const b = add(G, cap(0.2, 0.36), RM.coat[i % 3], 0, 1.16, 0); b.scale.set(1.05, 1, 0.72); const h = add(G, new THREE.SphereGeometry(0.125, 14, 12), RM.black, 0, 1.62, 0); h.scale.set(0.92, 1.12, 1); const slit = add(G, new THREE.BoxGeometry(0.15, 0.042, 0.03), RM.skin, 0, 1.645, 0.108); for (const x of [-0.035, 0.035]) add(slit, new THREE.SphereGeometry(0.013, 6, 6), RM.eye, x, 0, 0.016);
  const arm = new THREE.Group(); arm.position.set(-0.27, 1.38, 0); add(arm, cap(0.06, 0.46), RM.coat[i % 3], 0, -0.26, 0); add(arm, new THREE.SphereGeometry(0.055, 8, 8), RM.black, 0, -0.56, 0); G.add(arm); const a2 = new THREE.Group(); a2.position.set(0.27, 1.38, 0); a2.rotation.x = -1.2; add(a2, cap(0.06, 0.42), RM.coat[i % 3], 0, -0.24, 0); add(a2, new THREE.SphereGeometry(0.055, 8, 8), RM.black, 0, -0.5, 0); G.add(a2);
  if (i === 0) { add(G, new THREE.BoxGeometry(0.05, 0.09, 0.62), RM.gun, 0.24, 1.17, 0.62); add(G, new THREE.BoxGeometry(0.045, 0.2, 0.06), RM.gun, 0.24, 1.06, 0.56); add(G, new THREE.BoxGeometry(0.05, 0.15, 0.2), RM.gun, 0.24, 1.14, 0.26); } else { add(G, new THREE.BoxGeometry(0.035, 0.05, 0.2), RM.gun, 0.27, 1.23, 0.58); add(G, new THREE.BoxGeometry(0.035, 0.12, 0.05), RM.gun, 0.27, 1.17, 0.51); }
  const bag = add(G, new THREE.CapsuleGeometry(0.17, 0.42, 6, 12).rotateX(Math.PI / 2), RM.bag, -0.34, 0.98, -0.12); bag.scale.set(0.9, 1, 1); for (const z of [-0.12, 0.12]) add(bag, new THREE.TorusGeometry(0.175, 0.014, 5, 14), RM.strap, 0, 0, z); const st = add(G, new THREE.BoxGeometry(0.045, 0.78, 0.02), RM.strap, -0.04, 1.2, 0.155); st.rotation.z = -0.75; G.userData = { legs, arm }; return G;
}
