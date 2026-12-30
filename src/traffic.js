// Traffic AI: lane discipline, overtaking, braking, indicators, merging out of
// closed lanes, making room for the police. Every car is also a rigid body:
// after a hard hit it stops driving and slides, spins and comes to rest,
// hazard lights on, as an obstacle for everyone else.
import * as THREE from 'three';
import { LANES, ROAD, PACE } from './world.js';
import { TrafficFactory, TRAFFIC_KINDS, EVERYDAY, MATS, LOD_MATS, setFar, LOD, lodFor } from './cars.js';
const EVERY_SUM = EVERYDAY.reduce((a, [, w]) => a + w, 0);
function everyday() { let r = Math.random() * EVERY_SUM; for (const [k, w] of EVERYDAY) if ((r -= w) < 0) return k; return 'sedan'; }
// fast cars in the left lane: mostly sporty saloons and estates, now and then a tuned or blacked-out one (no supercars)
const FAST = ['m3', 'm3', 'rs6', 'rs6', 'maybach', 'r6', 'm5b', 'kay', 'xm', 'g4', 'gtb'];
import { sat, resolve } from './physics.js';
import { npcGrip } from './racer.js';

const KMH = 1 / 3.6;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;
const MASS = { compact: 1250, sedan: 1500, wagon: 1650, suv: 2150, van: 2600, truck: 16000, kasten: 5200, koffer: 6400, m3: 1730, rs6: 2075, maybach: 2350, v10: 1490, r6: 1520, m5b: 1940, police: 2075, swat: 3800, tractor: 4200, city: 1050, hatch: 1350, mpv: 1700, crossover: 1550, bus: 2300, coupe: 1600, g4: 3020, kay: 2220, xm: 2710, gtb: 1520 };

export class Traffic {
  constructor(world) {
    this.world = world; this.factory = new TrafficFactory(); world.factory = this.factory;
    this.cars = []; this.oncoming = []; this.pool = {}; this.density = 1; this.police = null;
    this.spawnT = 0;
    // the everyday kinds now; the rest later in the gaps between frames (or the moment one is needed)
    this.warmQ = [...new Set([...TRAFFIC_KINDS, 'truck', 'kasten', 'koffer', 'tractor', ...FAST, 'police', 'swat'])];
    for (const k of ['hatch', 'sedan', 'truck']) this.factory._template(k);
  }
  warmLater() {
    const step = () => { const k = this.warmQ.shift(); if (!k) return; this.factory._template(k); setTimeout(step, 30); };
    setTimeout(step, 300);
  }
  _get(kind) {
    const p = this.pool[kind] || (this.pool[kind] = []);
    const mesh = p.pop() || this.factory.create(kind);
    mesh.visible = true; this.world.frame.add(mesh); return mesh;
  }
  _release(c) { c.mesh.visible = false; this.world.frame.remove(c.mesh); (this.pool[c.kind] || (this.pool[c.kind] = [])).push(c.mesh); }
  reset() { for (const c of this.cars) this._release(c); for (const c of this.oncoming) this._release(c); this.cars = []; this.oncoming = []; this._needFill = true; }

  _kindFor(lane) {
    const r = Math.random();
    if (lane === 2) return r < 0.5 ? 'truck' : r < 0.58 ? (Math.random() < 0.5 ? 'kasten' : 'koffer') : r < 0.66 ? 'van' : everyday();
    if (lane === 0 && r < 0.13) return FAST[(Math.random() * FAST.length) | 0];
    return r < 0.08 ? 'van' : everyday();
  }
  // Traffic comes in waves, like on a real motorway: dense platoons where everybody does 90-130 and
  // the left lane is as full as the others, then looser stretches where the fast lane opens up.
  // 0 = loose, 1 = packed. Slow variation over a few km plus a shorter ripple.
  heavyAt(s) { const w = 0.5 + 0.5 * Math.sin(s / 1900 + 1.3 * Math.sin(s / 770)); return w * w * (3 - 2 * w); }
  _speedFor(kind, lane, s = 0) {
    if (kind === 'truck') return rand(80, 92) * KMH;
    if (kind === 'kasten' || kind === 'koffer') return rand(84, 98) * KMH;
    if (this.density > 0.8 && Math.random() < this.heavyAt(s)) return (lane === 2 ? rand(84, 108) : lane === 1 ? rand(98, 124) : rand(112, 142)) * KMH;
    if (lane === 2) return rand(98, 125) * KMH;
    if (lane === 1) return rand(120, 152) * KMH;
    return rand(155, 215) * KMH;
  }
  _free(lane, s, back, fwd, ignore, player) {
    for (const c of this.cars) { if (c === ignore) continue; if ((c.lane === lane || c.toLane === lane || Math.abs(c.x - LANES[lane]) < 2.2) && c.s - c.L / 2 < s + fwd && c.s + c.L / 2 > s - back) return false; }
    if (this.world.laneClosed(lane, s + fwd * 0.5)) return false;
    return true;
  }
  /** create a car; used for normal traffic and by the police */
  add(kind, lane, s, v, extra = {}) {
    const mesh = this._get(kind), m = MASS[kind] || 1500, L = mesh.userData.L, W = mesh.userData.W;
    const c = { kind, mesh, s, lane, toLane: lane, lc: 0, x: LANES[lane], vs: v, vx: 0, psi: 0, r: 0, vd: v, L, W, m, I: m * (L * L + W * W) / 12,
      ind: 0, brake: 0, passed: false, patience: rand(2, 7), flashed: 0, crashed: false, stopped: false, hitT: 0, ...extra };
    mesh.position.set(c.x, 0, -s); mesh.rotation.set(0, 0, 0);
    this.cars.push(c); return c;
  }
  _spawn(player, active) {
    const r = Math.random(), dense = this.density > 0.8; const lane = r < (dense ? 0.36 : 0.44) ? 2 : r < (dense ? 0.72 : 0.84) ? 1 : 0;
    let s = player.s + rand(430, 700);
    // in the loose stretches most spawns are skipped, in the platoons almost none
    if (dense && Math.random() > 0.3 + 0.7 * this.heavyAt(s)) return;
    const kind = this._kindFor(lane), v = this._speedFor(kind, lane, s);
    if (v > player.v + 8 && active && Math.random() < 0.6) { // faster than the player -> appears from behind
      if (Math.abs(LANES[lane] - player.x) < 2.6) return; s = player.s - rand(140, 190);
    }
    if (this.world.laneClosed(lane, s) || this.world.closureAhead(lane, s, 250) < 250) return;
    if (!this._free(lane, s, dense ? 30 : 70, dense ? 30 : 70)) return;
    const c = this.add(kind, lane, s, v); c.passed = s < player.s;
  }
  /** at the start of a run: put the traffic on the road right away instead of letting it trickle in */
  fill(player) {
    const n = this._target(player);
    for (let i = 0; i < n * 4 && this.cars.length < n; i++) {
      const lane = (Math.random() * 3) | 0, s = player.s + rand(45, 700);
      if (Math.abs(LANES[lane] - player.x) < 2 && s < player.s + 80) continue;
      if (this.density > 0.8 && Math.random() > 0.3 + 0.7 * this.heavyAt(s)) continue;
      if (!this._free(lane, s, 26, 26)) continue;
      const kind = this._kindFor(lane); this.add(kind, lane, s, this._speedFor(kind, lane, s));
    }
  }
  _target(player) { return Math.round((40 + Math.min(12, player.s / 2000)) * Math.pow(this.density, 1.4)); }
  _spawnOncoming(player) {
    const lane = (Math.random() * 3) | 0, kind = this._kindFor(lane);
    const s = player.s + rand(900, 1500);
    for (const c of this.oncoming) if (c.lane === lane && Math.abs(c.s - s) < 60) return;
    const mesh = this._get(kind);
    const c = { kind, mesh, s, lane, x: ROAD.mirror - LANES[lane], vs: this._speedFor(kind, lane) };
    mesh.rotation.set(0, Math.PI, 0); mesh.position.set(c.x, 0, -s); this.oncoming.push(c);
  }

  flashAt(player) { // Lichthupe: ask the car ahead to move over
    let best = null;
    for (const c of this.cars) if (!c.crashed && !c.police && c.s > player.s && c.s - player.s < 160 && Math.abs(c.x - player.x) < 1.6 && (!best || c.s < best.s)) best = c;
    if (best) best.flashed = 1.2;
  }

  /** a car took an impulse: decide whether the driver keeps control */
  // npc: a bump between two computer cars; a racer or suspect is a skilled driver and shrugs off the small ones
  knock(c, dv, npc = false) {
    if (c.crashed) return;
    if (dv > (c.police ? 6 : c.rival && npc ? 9 : 3.5) || Math.abs(c.r) > (c.police ? 0.6 : c.rival && npc ? 1.2 : 0.35) || c.kind === 'truck' && dv > 2) { c.crashed = true; c.ind = 0; c.brake = 1; c.lc = 0; }
    else { c.hitT = 1.5; c.r = 0; c.psi *= 0.5; }
  }

  update(dt, player, sky, active) {
    const world = this.world, night = sky.night, blink = (performance.now() % 700) < 350, hazard = (performance.now() % 800) < 400;
    const civil = this.cars.filter((c) => !c.police).length;
    if (active && this._needFill) { this._needFill = false; this.fill(player); }
    const target = active ? this._target(player) : 0;
    this.spawnT -= dt;
    if (civil < target && this.spawnT <= 0) { this._spawn(player, active); this.spawnT = 0.05; }
    if (this.oncoming.length < 12 * this.density) this._spawnOncoming(player);
    const G = this.G = npcGrip(sky), wetSlow = 1 - 0.14 * sky.wet - 0.2 * sky.snowCover;
    const police = this.cars.filter((c) => c.police && !c.crashed);

    // country roads: a few cars each way on the road the player is on (and the Landstraße)
    const land = world.land, offA = active && !land.onAutobahn(player.x, player.s);
    if (offA && (this._landT = (this._landT || 0) - dt) <= 0) { this._landT = 0.6; this._spawnLand(player); }

    for (const c of this.cars) {
      if (c.crashed) { this._slide(c, dt); continue; }
      if (c.land) { this._landDrive(c, dt, player, active); this._visual(c, dt, night, blink, sky); continue; }
      if (c.police && this.police) { this.police.control(c, dt, player, this); this._visual(c, dt, night, blink, sky); continue; }
      if (c.rival && this.events) { this.events.control(c, dt, player, this); this._visual(c, dt, night, blink, sky); continue; }

      // --- longitudinal: follow the leader --------------------------------
      let lead = null, gap = 1e9;
      const consider = (s, L, x, W, v) => { const g = s - L / 2 - (c.s + c.L / 2); if (g > -2 && g < gap && Math.abs(x - c.x) < (W + c.W) / 2 + 0.25) { gap = g; lead = v; } };
      for (const o of this.cars) if (o !== c) consider(o.s, o.L, o.x, o.W, o.crashed ? 0 : o.vs);
      if (active) consider(player.s, player.L, player.x, player.footW, player.wrecked ? 0 : player.v);
      for (const o of world.obstacles) consider(o.s, Math.abs(o.L * Math.cos(o.psi)) + 1, o.x, Math.abs(o.L * Math.sin(o.psi)) + o.W, 0);
      // a closed lane ahead acts like a stopped car at the start of the closure
      const dClose = world.closureAhead(c.lane, c.s, 450);
      if (dClose < 450 && c.lc <= 0) { const g = dClose - c.L / 2 - 4; if (g < gap) { gap = g; lead = 0; } }
      const lim = world.limitAt(c.s);
      let vt = (lim ? Math.min(c.vd, (lim + 6) * KMH * (c.kind === 'truck' ? 0.7 : 1)) : c.vd) * wetSlow;
      vt = Math.max(vt, lead === 0 ? 0 : 50 * KMH);
      const safe = (this.density > 0.8 ? 4 + c.vs * 0.62 : 6 + c.vs * 0.9) * PACE * (2 - G);   // dense traffic runs on short gaps
      if (lead !== null && gap < safe * 1.6) vt = Math.min(vt, gap < safe ? lead * Math.max(0, gap / safe) : lead);
      if (lead === 0 && gap < 12 * PACE) vt = 0;
      const acc = clamp((vt - c.vs) * 1.2, (gap < 8 ? -9 : -6) * G, c.kind === 'truck' ? 0.6 : 2.2 * G);
      c.vs = Math.max(0, c.vs + acc * dt); c.brake = acc < -1.2 ? 1 : 0;
      c.s += c.vs * dt * PACE;

      // --- lane changes -----------------------------------------------------
      const x0 = c.x;
      if (c.lc > 0) {
        c.lc -= dt;
        if (c.lc < 1.6) { const k = 1 - Math.max(0, c.lc) / 1.6, e = k * k * (3 - 2 * k); c.x = LANES[c.lane] + (LANES[c.toLane] - LANES[c.lane]) * e; }
        if (c.lc <= 0) { c.lane = c.toLane; c.x = LANES[c.lane]; c.ind = 0; }
      } else {
        if (c.hitT > 0) c.hitT -= dt;
        // a jam with the Rettungsgasse open: cars that have stopped there move aside (left lane left, the others right)
        const gz = this.gasse && c.vs < 4 && c.s > this.gasse.s0 && c.s < this.gasse.s1, tx = gz ? LANES[c.lane] + (c.lane === 0 ? -1.35 : 1.25) : LANES[c.lane];
        c.x += (tx - c.x) * Math.min(1, dt * (gz ? 0.8 : 1.5));                 // drift back after a nudge
        const blocked = lead !== null && gap < safe * 1.5 && lead < c.vd - 3;
        const playerNear = (lane, back, fwd) => active && Math.abs(LANES[lane] - player.x) < 2.9 && player.s > c.s - back - (player.v - c.vs) * 2.2 * PACE && player.s < c.s + fwd;
        const policeBehind = police.some((p) => p.s < c.s && c.s - p.s < 90 && Math.abs(p.x - c.x) < 1.8 && p.vs > c.vs)
          || (this.playerSiren && player.s < c.s && c.s - player.s < 110 && Math.abs(player.x - c.x) < 1.8 && player.v > c.vs);   // Polizei mode: make way for the player
        let to = -1;
        if (dClose < 450) { // must merge out of a closed lane
          const t = c.lane === 2 ? 1 : c.lane === 0 ? 1 : (world.laneClosed(2, c.s + dClose + 5) ? 0 : 2);
          if (this._free(t, c.s, 25, 30, c) && !playerNear(t, 10, 12)) to = t;
        } else if (c.flashed > 0 || policeBehind) { c.flashed -= dt; if (c.lane < 2 && this._free(c.lane + 1, c.s, 30, 45, c) && !playerNear(c.lane + 1, 12, 14)) to = c.lane + 1; }
        else if (blocked) { c.patience -= dt * (lead < 3 ? 4 : 1) * (this.density > 0.8 ? 1.8 : 1); if (c.patience <= 0 && c.lane > 0 && this._free(c.lane - 1, c.s, 55, 40, c) && !playerNear(c.lane - 1, 14, 12)) { to = c.lane - 1; } }
        else if (c.lane < 2 && c.kind !== 'truck' ? Math.random() < dt * 0.12 : c.lane === 1 && Math.random() < dt * 0.3) { if (this._free(c.lane + 1, c.s, 40, 160, c) && !playerNear(c.lane + 1, 14, 20) && world.closureAhead(c.lane + 1, c.s, 500) > 500) to = c.lane + 1; }
        // dense traffic: drivers jockey for whichever lane is moving, either way, with a short glance at the mirror
        if (to < 0 && this.density > 0.8 && c.kind !== 'truck' && blocked && Math.random() < dt * 0.5) {
          const t = c.lane < 2 && Math.random() < 0.5 ? c.lane + 1 : c.lane - 1;
          if (t >= 0 && t <= 2 && this._free(t, c.s, 22, 30, c) && !playerNear(t, 10, 10) && world.closureAhead(t, c.s, 300) > 300) to = t;
        }
        if (to >= 0 && to !== c.lane) { c.toLane = to; c.lc = 2.5; c.ind = to < c.lane ? -1 : 1; c.patience = rand(3, 9); }
      }
      c.vx = (c.x - x0) / Math.max(dt, 1e-4); c.psi = Math.atan2(c.vx, Math.max(c.vs, 5) * PACE); c.r = 0;
      this._visual(c, dt, night, blink, sky);
    }
    MATS.head.emissiveIntensity = 0.9 + night * 5 + (sky.cur.rain + sky.cur.fog * 60) * 1.5;

    // wrecks and police can run into other cars
    for (let i = 0; i < this.cars.length; i++) for (let j = i + 1; j < this.cars.length; j++) {
      const a = this.cars[i], b = this.cars[j];
      if (!(a.crashed || b.crashed || a.police || b.police || a.rival || b.rival) || a.noHit || b.noHit || a.broken || b.broken || Math.abs(a.s - b.s) > 20 || Math.abs(a.x - b.x) > 4) continue;
      const hit = sat(a, b); if (!hit) continue;
      const j0 = resolve(a, b, hit, 0.15, 0.4);
      if (j0 > 0) { this.knock(a, j0 / a.m, true); this.knock(b, j0 / b.m, true); }
    }
    for (const c of this.cars) if (c.crashed) { for (const i of c.mesh.userData.ind.l) i.visible = hazard; for (const i of c.mesh.userData.ind.r) i.visible = hazard; }

    for (const c of this.oncoming) { c.s -= c.vs * dt * PACE; c.mesh.position.z = -c.s; const spin = c.vs * dt * PACE / c.mesh.userData.wheelR; for (const w of c.mesh.userData.wheels) w.rotation.z -= spin;
      c.mesh.userData.tail.emissiveIntensity = 0.3 + night * 1.5; }

    // level of detail: full cars near the player, stand-ins further out
    for (const c of this.cars) lodFor(c.mesh, Math.abs(c.s - player.s));
    for (const c of this.oncoming) lodFor(c.mesh, Math.abs(c.s - player.s));
    LOD_MATS.lamps.color.setScalar(0.5 + night * 0.6 + sky.cur.fog * 0.4);
    // despawn
    this.cars = this.cars.filter((c) => {
      if (c.land && (c.gone || Math.abs(c.s - player.s) > 1000)) { this._release(c); return false; }
      // a wreck that has sat still for half a minute is towed away (never right in front of the player), so a pile-up cannot block the road for good
      if (c.crashed && c.stillT > 30 && !c.police && !c.rival && Math.abs(c.s - player.s) > 25 * PACE) { c.gone = true; this._release(c); return false; }
      if (c.rival && !c.crashed) { if (c.gone || Math.abs(c.s - player.s) > 2500) { this._release(c); return false; } return true; }
      const far = c.police ? (c.leaving && c.s < player.s - 300) || c.s < player.s - 900 || (c.crashed && c.s < player.s - 260) : c.s < player.s - 240 || c.s > player.s + 900;
      if (far) { this._release(c); return false; } return true;
    });
    this.oncoming = this.oncoming.filter((c) => { if (c.s < player.s - 120) { this._release(c); return false; } return true; });
  }

  // keep about six cars on the country roads near the player, some of them coming the other way
  _spawnLand(player) {
    const L = this.world.land, mine = L.roadAt(player.x, player.s), here = this.cars.filter((c) => c.land).length;
    if (here >= 6) return;
    const roads = L.roadsAt(player.s + 400).filter((r) => r.kind === 'land' || r.kind === 'kreis');
    const r = mine && (mine.kind === 'land' || mine.kind === 'kreis') && Math.random() < 0.75 ? mine : roads[(Math.random() * roads.length) | 0];
    if (!r) return;
    const dir = Math.random() < 0.55 ? -1 : 1, tractor = dir > 0 && Math.random() < 0.16;
    const s = player.s + (dir > 0 ? rand(260, 600) : rand(450, 900)); if (!r.has(s)) return;
    for (const c of this.cars) if (c.land === r && c.dir === dir && Math.abs(c.s - s) < 60) return;
    const kind = tractor ? 'tractor' : Math.random() < 0.1 ? 'van' : everyday();
    const vd = (tractor ? rand(24, 32) : r.kind === 'kreis' ? rand(68, 85) : rand(82, 102)) / 3.6;
    const c = this.add(kind, 0, s, vd * dir, { land: r, dir, vd, speed: vd, passed: dir > 0 ? false : false });
    c.x = r.xAt(s) + dir * this._laneOff(r);
  }
  _laneOff(r) { return r.kind === 'land' ? 2.2 : r.kind === 'kreis' ? 1.75 : 0; }
  // drive along a country road: keep right, slow for curves and for whoever is ahead in the lane
  _landDrive(c, dt, player, active) {
    let r = c.land;
    const look = c.s + c.dir * 35, k = r.has(look) ? Math.abs(r.curv(look)) : 0;
    const vCurve = k > 2e-4 ? Math.sqrt(3.2 * (this.G ?? 1) / (k * PACE)) : 99;
    let vt = Math.min(c.vd, vCurve, (r.limitAt(c.s) || 100) / 3.6 + 1);
    let gap = 1e9, lead = null; const lx = (s) => r.xAt(s) + c.dir * this._laneOff(r);
    for (const o of this.cars) { if (o === c || !o.land || o.land !== r || o.dir !== c.dir) continue; const g = (o.s - c.s) * c.dir - (o.L + c.L) / 2; if (g > -2 && g < gap) { gap = g; lead = o.crashed ? 0 : o.speed; } }
    // the player in this lane, or merging into it (e.g. off a ramp): give way
    if (active && Math.abs(player.x - lx(player.s)) < 4.6) { const g = (player.s - c.s) * c.dir - (player.L + c.L) / 2; if (g > -2 && g < gap) { gap = g; lead = Math.max(0, player.v * c.dir); } }
    const safe = (5 + c.speed * 0.8) * PACE;
    if (lead !== null && gap < safe * 1.6) vt = Math.min(vt, gap < safe ? lead * Math.max(0, gap / safe) : lead);
    const acc = clamp((vt - c.speed) * 1.1, (gap < 8 ? -9 : -5) * (this.G ?? 1), c.kind === 'tractor' ? 0.5 : 2);
    c.speed = Math.max(0, c.speed + acc * dt); c.brake = acc < -1.2 ? 1 : 0;
    c.s += c.dir * c.speed * dt * PACE;
    if (!r.has(c.s)) { if (r.joins && r.joins.has(c.s)) c.land = r = r.joins; else { c.gone = true; return; } }
    const sl = r.slope(c.s); c.x = lx(c.s);
    c.vs = c.dir * c.speed; c.vx = sl * c.vs; c.psi = Math.atan2(c.vx, c.vs); c.r = 0; c.ind = 0;
  }

  // a car out of control: tyres locked, sliding and spinning to a stop
  _slide(c, dt) {
    const sp = Math.hypot(c.vx, c.vs);
    if (sp > 0.05) { const d = Math.min(sp, 7.5 * dt); c.vx -= c.vx / sp * d; c.vs -= c.vs / sp * d; } else { c.vx = c.vs = 0; c.stopped = true; c.stillT = (c.stillT || 0) + dt; }
    c.r *= Math.exp(-dt * 1.8); c.psi += c.r * dt; c.x += c.vx * dt * PACE; c.s += c.vs * dt * PACE;
    const b = this.world.bounds(c.s, c.x), hw = (Math.abs(c.L * Math.sin(c.psi)) + Math.abs(c.W * Math.cos(c.psi))) / 2;
    if (c.x + hw > b.max) { c.x = b.max - hw; c.vx = -Math.abs(c.vx) * 0.2; c.r *= 0.6; }
    if (c.x - hw < b.min) { c.x = b.min + hw; c.vx = Math.abs(c.vx) * 0.2; c.r *= 0.6; }
    c.lane = LANES.reduce((best, l, i) => (Math.abs(l - c.x) < Math.abs(LANES[best] - c.x) ? i : best), 0); c.toLane = c.lane;
    c.brake = 1; c.mesh.position.set(c.x, 0, -c.s); c.mesh.rotation.y = -c.psi;
    const spin = c.vs * dt / c.mesh.userData.wheelR * 0.2; for (const w of c.mesh.userData.wheels) w.rotation.z -= spin;
    c.mesh.userData.tail.emissiveIntensity = 7;
  }

  _visual(c, dt, night, blink, sky) {
    const m = c.mesh, u = m.userData;
    m.position.set(c.x, 0, -c.s); m.rotation.y = -c.psi;
    const spin = c.vs * (c.dir || 1) * dt * PACE / u.wheelR; for (const w of u.wheels) w.rotation.z -= spin;
    u.tail.emissiveIntensity = c.brake ? 7 : 0.25 + night * 1.6 + sky.cur.rain * 0.8;
    for (const i of u.ind.l) i.visible = c.ind < 0 && blink; for (const i of u.ind.r) i.visible = c.ind > 0 && blink;
  }
}
