// The rhythm of the city: which day of the week it is and what the hour brings. Rush hour and quiet nights, a
// weekend market and match nights on the squares, people and drivers who notice what you do, and drivers who
// remember you the next time. Shop opening hours are drawn by the window shaders (hamburg-near.js, uHour).
import * as THREE from 'three';
import { SQUARES } from './hamburg-modern.js';
import { clamp } from './course.js';

const R = Math.random, pick = (l) => l[R() * l.length | 0], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bump = (h, a, b, soft = 0.7) => clamp((h - a) / soft + 0.5, 0, 1) * clamp((b - h) / soft + 0.5, 0, 1);
/** how full the streets are at this hour (1 = an ordinary afternoon); day 0 is Sunday */
export function bustle(h, day) {
  const free = day === 0 || day === 6, night = Math.max(bump(h, 22.8, 24.6, 1.6), bump(h, -0.6, 5, 1.6)), eve = bump(h, 19.5, 22.8, 1);
  let q = 1 - 0.72 * night - 0.25 * eve * (1 - night); if (free) q *= day ? 0.95 : 0.8; else q += 0.6 * Math.max(bump(h, 6.8, 9.2), bump(h, 15.8, 18.4)); return q;
}
export const isRush = (h, day) => day > 0 && day < 6 && ((h > 6.8 && h < 9.2) || (h > 15.8 && h < 18.4));
export const marketOpen = (h, day) => (day === 6 && h > 7.5 && h < 18) || (day === 0 && h > 8.5 && h < 16);
export const matchOn = (h, day) => (day === 6 || day === 3 || day === 5) && h > 18.4 && h < 22.4;
// two made-up clubs
const CLUBS = [{ n: 'ELBE 04', c: [0.05, 0.16, 0.62], k: [0.92, 0.93, 0.96] }, { n: 'HAFENKICKER', c: [0.66, 0.04, 0.05], k: [0.93, 0.9, 0.86] }];
const FIRST = ['Frau', 'Herr'], LAST = ['Petersen', 'Yilmaz', 'Kowalski', 'Hansen', 'Brandt', 'Novak', 'Schröder', 'Okafor', 'Lorenz', 'Behrens', 'Costa', 'Winkler', 'Iversen', 'Demir', 'Paulsen', 'Rossi', 'Krause', 'Nguyen', 'Thiessen', 'Marković'];
const ANGRY = ['You again! Keep your distance!', 'I still have the dent from last time!', 'Watch it! I know your car!'], KIND = ['Thanks for stopping last time!', 'Good to see you again!', 'After you, my friend!'];
const PEOPLE_CARS = new Set(['compact', 'sedan', 'wagon', 'suv', 'city', 'hatch', 'mpv', 'crossover', 'coupe', 'pickup', 'roadster', 'classic', 'oldie', 'offroad', 'limo', 'ev']);

/** a stall: table with goods, four posts and a striped awning (white corners take the colour of the instance) */
function stallGeo(goods) {
  const p = [], n = [], c = [], C = new THREE.Color(), add = (g, col) => { const G = g.index ? g.toNonIndexed() : g, P = G.attributes.position, N = G.attributes.normal; if (col === null) C.setRGB(1, 1, 1); else C.set(col); for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); c.push(C.r, C.g, C.b); } };
  const bx = (a, b, d, x, y, z) => new THREE.BoxGeometry(a, b, d).translate(x, y, z), ball = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z); let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  add(bx(2.7, 0.06, 1.15, 0, 0.86, 0), 0x9a7348); add(bx(2.72, 0.72, 0.03, 0, 0.5, 0.57), 0xe9e4d6); for (const x of [-1.36, 1.36]) for (const z of [-0.75, 0.85]) add(bx(0.05, z > 0 ? 2.15 : 2.5, 0.05, x, z > 0 ? 1.07 : 1.25, z), 0xc9c9c4);
  for (let i = 0; i < 8; i++) { const g = bx(0.36, 0.035, 2.05, 0, 0, 0).rotateX(0.2).translate(-1.26 + i * 0.36, 2.36, 0.12); add(g, i % 2 ? 0xf4f1e8 : null); add(bx(0.36, 0.2, 0.02, -1.26 + i * 0.36, 2.05, 1.13), i % 2 ? 0xf4f1e8 : null); }
  for (let k = 0; k < 5; k++) { const x = -1.08 + k * 0.54; add(bx(0.5, 0.13, 0.95, x, 0.95, 0).rotateX(0), 0x7d5a35); const [col, r] = goods[k % goods.length]; for (let i = 0; i < 12; i++) { const X = x - 0.17 + (i % 3) * 0.17, Z = -0.33 + (i / 3 | 0) * 0.22; if (r > 0) add(ball(r, X + rnd() * 0.02, 1.05 + rnd() * 0.03, Z), col); else if (i % 2) { add(bx(0.02, 0.24, 0.02, X, 1.1, Z), 0x3f7a35); add(ball(-r, X, 1.26 + rnd() * 0.08, Z), rnd() < 0.5 ? col : 0xf6e9c8); } else add(ball(0.09, X, 1.08, Z), 0x3f7a35); } }
  for (const x of [-1.9, 1.85]) { add(bx(0.6, 0.3, 0.42, x, 0.17, 0.1), 0x4b7a4a); add(bx(0.55, 0.28, 0.4, x + 0.03, 0.47, 0.1), 0xb58a52); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
const GOODS = [[[0xd23b1f, 0.085], [0xe89a1c, 0.09], [0x7fae2f, 0.085], [0xe8c91e, 0.08], [0x8a2f58, 0.07]], [[0xe0486a, -0.075], [0xf0b429, -0.075], [0x9a5fc0, -0.07], [0xe8e4f4, -0.075]], [[0xc58a42, 0.12], [0xb37433, 0.11], [0xe8c874, 0.13], [0xd9a05a, 0.1]]], AWN = [[0.72, 0.1, 0.09], [0.08, 0.34, 0.2], [0.08, 0.2, 0.46], [0.85, 0.5, 0.06]];

/** the drivers you have met: who you hit, who you apologised to. Kept on the device. */
class Memory {
  constructor() { try { this.l = JSON.parse(localStorage.getItem('ar-drivers') || '[]').filter((q) => q && q.n && q.k).slice(0, 14); } catch { this.l = []; } }
  save() { try { localStorage.setItem('ar-drivers', JSON.stringify(this.l)); } catch { /* private window */ } }
  add(kind, colour) { let n; for (let i = 0; i < 20; i++) { n = pick(FIRST) + ' ' + pick(LAST); if (!this.l.some((q) => q.n === n)) break; } const w = { n, k: kind, c: colour, sc: 0 }; this.l.push(w); if (this.l.length > 14) this.l.shift(); return w; }
}

export class Pulse {
  constructor(city) { this.c = city; this.mem = new Memory(); const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', 'vColor = color; if (color.r > 0.99 && color.g > 0.99 && color.b > 0.99) vColor *= instanceColor.rgb;'); }; this.sec = []; this.msgs = []; this.day = 6; this.h = 13; this.quiet = 0; this.im = GOODS.map((g) => { const m = new THREE.InstancedMesh(stallGeo(g), mat, 6); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.setColorAt(0, new THREE.Color(1, 1, 1)); city.group.add(m); return m; }); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.V = new THREE.Vector3(); this.O = new THREE.Vector3(1, 1, 1); this.U = new THREE.Vector3(0, 1, 0); this.C = new THREE.Color(); this.reset(); }
  reset() { this.endMarket(); this.endMatch(); this.was = ''; this.met = new Set(); this.sorry = null; this.seenM = this.seenF = false; }
  get factor() { return bustle(this.h, this.day); }
  get people() { return clamp(0.25 + 0.75 * this.factor, 0.3, 1.25); }
  /** the way a square faces (towards its street), as it was built */
  frame([x, s]) { const N = this.c.net, P = {}; let b = 1e9, fx = 0, fs = 1; for (const k of N.near(x, s, [])) { const e = N.edges[k]; if (e.cls < 2 || e.link) continue; N.proj(e, x, s, P); if (P.dist < b) { b = P.dist; const o = N.at(e, P.d, {}), l = Math.hypot(o.x - x, o.s - s) || 1; fx = (o.x - x) / l; fs = (o.s - s) / l; } } return (u, v) => [x + fs * u + fx * v, s - fx * u + fs * v]; }
  free(x, s, r) { const P = this.c.people; for (let a = 0; a < 6; a++) { const X = x + Math.cos(a * 1.047) * r, S = s + Math.sin(a * 1.047) * r; if (P._wall(X, S) || P._street(X, S, -0.6)) return false; } return !P._wall(x, s); }
  man(x, s, psi, f) { const P = this.c.people, p = P._look({ x, s, psi, st: true, sit: 0, v: 0, home: 'p' + x.toFixed(1) + ',' + s.toFixed(1) }); f?.(p); P.l.push(p); return p; }
  leave(l) { for (const p of l) { p.home = undefined; p.st = true; p.pose = 0; p.gone = true; } }
  square(veh, r) { let q = null, b = r; for (const z of SQUARES) { const d = Math.hypot(z[0] - veh.x, z[1] - veh.s); if (d < b) { b = d; q = z; } } return q; }

  /* ---------- weekend market ---------- */
  startMarket(q) {
    const c = this.c; if (!c._tileAt(q[0], q[1])) return; const at = this.frame(q), M = this.market = { q, st: [], men: [] }; let n = 0; const max = c.low ? 7 : 14;
    for (const [r, k] of [[21, 13], [27, 17], [9.5, 6]]) for (let i = 0; i < k && n < max; i++) { const a = i / k * 6.283 + r, [x, s] = at(Math.cos(a) * r, Math.sin(a) * r); if (!this.free(x, s, 2.1) || M.st.some((t) => Math.hypot(t.x - x, t.s - s) < 4.8)) continue; const psi = Math.atan2(q[0] - x, q[1] - s); M.st.push({ x, s, psi, g: n % 3, a: n % 4 }); n++; }
    const cnt = [0, 0, 0]; for (const t of M.st) { const im = this.im[t.g], i = cnt[t.g]++; im.setMatrixAt(i, this.M.compose(this.V.set(t.x, c.net.H(t.x, t.s) + 0.24, -t.s), this.Q.setFromAxisAngle(this.U, Math.PI - t.psi), this.O)); im.setColorAt(i, this.C.setRGB(...AWN[t.a])); t.sec = { kind: 'tram', x: t.x, s: t.s, psi: t.psi, h: 0, L: 1.6, W: 3, m: 9000, I: 3e4, vx: 0, vs: 0, r: 0, v: 0, t: {}, mesh: im };
      const f = Math.sin(t.psi), g = Math.cos(t.psi), put = (u, v, psi, fn) => { const x = t.x + f * v + g * u, s = t.s + g * v - f * u; if (!c.people._wall(x, s)) M.men.push(this.man(x, s, psi, fn)); }; put(0, -1.05, t.psi, (p) => { p.c1 = [0.86, 0.86, 0.82]; }); for (let k = 0; k < (c.low ? 1 : 1 + (R() * 3 | 0)); k++) put(-0.9 + k * 0.85 + R() * 0.3, 1.35 + R() * 0.7, t.psi + Math.PI + (R() - 0.5)); }
    this.im.forEach((m, i) => { m.count = cnt[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }
  endMarket() { if (this.market) this.leave(this.market.men); this.market = null; for (const m of this.im) m.count = 0; }

  /* ---------- match night: the game on the big screen of the square ---------- */
  startMatch(q) {
    const c = this.c; if (!c._tileAt(q[0], q[1])) return; const at = this.frame(q), [x0, s0] = at(0, q[3] ? 0 : 11), F = this.match = { q, x: x0, s: s0, men: [], sc: [0, 0], next: 14 + R() * 16, joy: 0 }, max = c.low ? 14 : 44; for (let i = 0; i < 160 && F.men.length < max; i++) { const a = R() * 6.283, r = 6 + R() * 9, x = x0 + Math.sin(a) * r, s = s0 + Math.cos(a) * r; if (c.people._wall(x, s) || c.people._street(x, s, -0.4) || F.men.some((p) => Math.hypot(p.x - x, p.s - s) < 0.75)) continue; const t = R() < 0.62 ? 0 : 1; F.men.push(this.man(x, s, Math.atan2(x0 - x, s0 - s), (p) => this.fan(p, t))); }
  }
  fan(p, t) { const k = CLUBS[t]; p.club = t; p.c1 = k.c; p.c3 = R() < 0.6 ? k.k : k.c; p.pose = 0; return p; }
  endMatch() { if (this.match) this.leave(this.match.men); this.match = null; }

  /* ---------- drivers who remember ---------- */
  /** somebody you know may be the next to come along: their kind of car, or null */
  known() { if (!this.mem.l.length || R() > 0.13 || this.c.cars.some((c) => c.who)) return null; const l = this.mem.l.filter((w) => w.sc && !this.met.has(w.n)); return l.length ? pick(l) : null; }
  meet(c, w) { c.who = w; const p = c.mesh.userData.paint; if (w.c !== undefined && p?.color) p.color.setHex(w.c); }
  hit(c, hard) {
    if (!PEOPLE_CARS.has(c.kind)) return; const w = c.who || this.mem.add(c.kind, c.mesh.userData.paint?.color?.getHex()); c.who = w; this.met.add(w.n); w.sc = Math.max(-3, Math.min(0, w.sc) - (hard ? 2 : 1)); this.mem.save(); this.sorry = { c, w, t: 0, n: 0, told: false };
  }
  say(w, text, good) { this.msgs.push({ type: 'say', name: w.n, text, good }); }
  drivers(dt, veh) {
    const c0 = this.c, v = Math.hypot(veh.vx || 0, veh.vs || 0), S = this.sorry;
    if (S) { const d = Math.hypot(S.c.x - veh.x, S.c.s - veh.s); S.n += dt; if (!S.told && S.n > 1.6 && v < 14) { S.told = true; this.msgs.push({ type: 'tip', a: 'SAY SORRY', b: 'Stop beside the driver for a moment. They will remember it.' }); }
      if (d < 13 && v < 1.2) { S.t += dt; if (S.t > 2.6) { S.w.sc = 1; this.mem.save(); this.say(S.w, 'All right. Thanks for stopping.', true); this.msgs.push({ type: 'pay', n: -50 }); this.sorry = null; if (!S.c.crashed) S.c.hold = 0; } else if (!S.c.crashed) S.c.hold = Math.max(S.c.hold || 0, 0.5); } else if (S.t > 0) S.t -= dt; if (d > 90 || S.n > 45) this.sorry = null; }
    for (const c of c0.cars) { const w = c.who; if (c.shy > 0) c.shy -= dt; if (c.hurry > 0) c.hurry -= dt; if (!w || !w.sc || c.crashed || this.met.has(w.n)) continue; const dx = veh.x - c.x, ds = veh.s - c.s, d = Math.hypot(dx, ds); if (d > 24) continue; this.met.add(w.n);
      if (w.sc < 0) { this.say(w, pick(ANGRY), false); this.msgs.push({ type: 'honk', long: true }); if (w.sc < -1) c.shy = 7; w.sc = Math.min(w.sc + 0.5, -0.5); }
      else { this.say(w, pick(KIND), true); this.msgs.push({ type: 'honk' }); c.shy = 5; if (w.sc < 3) { w.sc++; if (w.sc === 3) this.msgs.push({ type: 'pay', n: 100 }); } } this.mem.save(); }
  }
  /** the horn: people look up, cars in front get a move on, somebody honks back */
  horn(veh) {
    const n = this.c.people.react('horn', veh.x, veh.s, veh.psi); let back = 0; for (const c of this.c.cars) { if (c.crashed) continue; const dx = c.x - veh.x, ds = c.s - veh.s, d = Math.hypot(dx, ds); if (d > 32) continue; const f = dx * Math.sin(veh.psi) + ds * Math.cos(veh.psi); if (f > 0 && Math.cos(wrap(c.psi - veh.psi)) > 0.5) { c.hurry = 4; if (!this.sorry || this.sorry.c !== c) c.hold = Math.min(c.hold || 0, 0.3); } if (R() < 0.3) back++; } if (back) this.msgs.push({ type: 'honk', delay: 0.35 + R() * 0.5 }); return n;
  }
  crash(x, s, hard) { this.c.people.react(hard ? 'crash' : 'bump', x, s); if (hard && this.c.people.l.some((p) => Math.hypot(p.x - x, p.s - s) < 45)) this.msgs.push({ type: 'gasp' }); }

  update(dt, veh, sky) {
    const c = this.c, h = this.h = sky?.time ?? 13, day = this.day = (sky?.day ?? 6) % 7; this.sec.length = 0; if ((this.t = (this.t || 0) - dt) < 0) {
      this.t = 0.6; const mk = marketOpen(h, day), ft = matchOn(h, day); if (this.market && (!mk || Math.hypot(this.market.q[0] - veh.x, this.market.q[1] - veh.s) > 330)) this.endMarket(); if (this.match && (!ft || Math.hypot(this.match.q[0] - veh.x, this.match.q[1] - veh.s) > 330)) { const F = this.match; if (!ft && Math.hypot(F.x - veh.x, F.s - veh.s) < 150) this.msgs.push({ type: 'tip', a: 'FULL TIME', b: `${CLUBS[0].n} ${F.sc[0]} : ${F.sc[1]} ${CLUBS[1].n}` }); this.endMatch(); }
      const q = mk || ft ? this.square(veh, 260) : null; if (q) { if (mk && !this.market) this.startMarket(q); if (ft && !this.match) this.startMatch(q); }
      const now = isRush(h, day) ? 'rush' : h > 23 || h < 4.6 ? 'night' : ''; if (now !== this.was) { this.was = now; if (now === 'rush') this.msgs.push({ type: 'tip', a: 'RUSH HOUR', b: h < 12 ? 'Everybody is on the way to work' : 'Everybody is on the way home' }); if (now === 'night') this.msgs.push({ type: 'tip', a: 'QUIET NIGHT', b: 'The streets are almost empty until morning' }); }
      for (const m of [this.market, this.match]) if (m) for (const p of m.men) if (p.gone) { p.gone = false; if (!c.people.l.includes(p)) c.people.l.push(p); } }
    if (this.market) { const d = Math.hypot(this.market.q[0] - veh.x, this.market.q[1] - veh.s); if (d < 90) for (const t of this.market.st) this.sec.push(t.sec); if (d < 75 && !this.seenM) { this.seenM = true; this.msgs.push({ type: 'tip', a: 'WEEKEND MARKET', b: 'Fruit, flowers and fresh bread on the square' }); } }
    const F = this.match; if (F) { const d = Math.hypot(F.x - veh.x, F.s - veh.s); if (d < 85 && !this.seenF) { this.seenF = true; this.msgs.push({ type: 'tip', a: 'MATCH NIGHT', b: `${CLUBS[0].n} – ${CLUBS[1].n}` }); } F.next -= dt; F.joy = Math.max(0, F.joy - dt);
      if (F.next < 0) { const t = R() < 0.58 ? 0 : 1; F.sc[t]++; F.next = 26 + R() * 34; F.joy = 6; F.by = t; for (const p of F.men) { p.pose = p.club === t ? 2 : 0; p.pt = p.club === t ? 4 + R() * 2.5 : 0; } if (d < 170) { this.msgs.push({ type: 'cheer', loud: clamp(1 - d / 190, 0.1, 1) }); if (d < 110) this.msgs.push({ type: 'goal', b: `${CLUBS[0].n} ${F.sc[0]} : ${F.sc[1]} ${CLUBS[1].n}` }); for (let i = 0; i < 3; i++) c.onSteam?.(F.x + (R() - 0.5) * 14, c.net.H(F.x, F.s) + 1.8, F.s + (R() - 0.5) * 14); } }
      for (const p of F.men) { if (p.pt > 0) { p.pt -= dt; if (p.pt <= 0) p.pose = 0; } else if (R() < dt * 0.05) { p.pose = R() < 0.6 ? 2 : 4; p.pt = 1 + R() * 2; } } if (d < 120 && (this.mt = (this.mt || 0) - dt) < 0) { this.mt = 0.9; this.msgs.push({ type: 'crowd', loud: clamp(1 - d / 125, 0.05, 1) }); } }
    this.drivers(dt, veh); return this.msgs.splice(0);
  }
}
