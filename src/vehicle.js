import { PACE } from './pace.js';
// Player vehicle dynamics. No three.js here, so it can be tested on its own.
//
// Coordinates: x is lateral (+ right), s is distance along the road (+ ahead),
// psi is heading (0 = straight down the road, + = nose to the right), r is yaw
// rate (+ = turning right).
//
// Model: a planar rigid body on two axles. Each axle gets a lateral tyre force
// from its slip angle (it peaks, then falls off, so a car past the limit
// slides instead of turning harder), longitudinal drive/brake force, load
// transfer under braking and acceleration, and a friction circle so braking or
// accelerating while turning eats into the grip available for cornering.
// Grip is sampled under each of the four wheels, so one side on oil really
// does lose grip and pulls the car round. A car sliding sideways fast enough
// can trip and roll over.
export const G = 9.81;
// tyre-model calibration: with it a car rated 1.00 g holds about 1.0 g in a steady dry turn on the Autobahn
export const GK = 0.9;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// cornering grip on top of the car's rated grip, in every mode. Real road tyres hold about 1 g, which
// in a game makes every bend feel like a crawl (Nürburgring turn 1 under 40 mph), so the tyres hold
// 1.8x their rating sideways at low speed, rising to about 2.15x from ~215 km/h, the way downforce and
// race rubber would. Braking and traction stay at the real numbers (the friction circle is an ellipse).
export const cornerGrip = (u) => 1.8 + 0.35 * clamp((Math.abs(u) - 15) / 45, 0, 1);
const sgn = (v) => (v < 0 ? -1 : 1);
// normalised lateral force: peaks at ~6.5 degrees of slip, then falls to ~60% when sliding
export const tyre = (alpha) => Math.sin(1.6 * Math.atan(13 * alpha));

// drift mode tuning: rear grip taken off, share of the extra cornering grip kept, front share of the drive on
// all-wheel-drive cars, how much rear side grip wheelspin removes
export const DRIFT = { rear: 0.12, cg: 1, split: 0.1, spin: 0.3 };
// the drift-mode handling model (Vehicle._drift): grip scale, front grip over the rear, steering lock (rad)
// and speed (rad/s), auto counter-steer share, wheelspin (where it starts and how far the engine can push
// past the rear's grip, how much side grip it takes), handbrake side-grip loss, speed kept in a slide,
// yaw damping, and the angle (rad) past which the car is helped back before it spins
export const DRIFT_FEEL = { grip: 1.15, front: 1.8, lock: 0.62, steerRate: 4.5, assist: 1.1, spinFrom: 0.55, powerCap: 1.3, spinLoss: 0.4, hbLoss: 0.7, keep: 0.65, yawDamp: 1.2, spinAt: 0.8, catchK: 3, keepLift: 0.3, thrYaw: 0.8, flick: 1.6, hbDrag: 0.55, aim: 0.5, pull: 1.3, slideDrive: 0.7 };   // tuned with a button-input bench (all cars hold 25-70 degrees, none spin, letting go straightens the car)   // tuned with a closed-loop drift driver: every car can hold a 25-40° slide
export class Vehicle {
  constructor(spec) { this.events = []; this.setSpec(spec); this.reset(0, 0, 0); }

  setSpec(spec) {
    const b = spec.body; this.spec = spec;
    this.m = spec.mass; this.wb = b.wb; this.L = b.L; this.W = b.W; this.H = b.H;
    const front = spec.front ?? (b.midEngine ? 0.42 : spec.id === 'maybach' ? 0.53 : 0.51);   // static front weight share
    this.a = this.wb * (1 - front); this.b = this.wb * front;                     // CG to front / rear axle
    this.h = spec.cg ?? (b.midEngine ? 0.43 : spec.id === 'maybach' ? 0.6 : spec.id === 'rs6' ? 0.55 : 0.5);
    this.I = this.m * (b.L * b.L + b.W * b.W) / 12 * (spec.yawI ?? 1);
    this.track = b.W - 0.32;
    this.down = spec.aero ?? 0.05; this.downMax = spec.aeroMax ?? 0.08;   // downforce at 250 km/h and its cap, share of weight
    this.gripG = spec.grip ?? 1;                       // the car's lateral grip in g (src/specs.js)
    const n = spec.gears, v1 = (spec.vmax > 380 ? 100 : spec.vmax < 260 ? 60 : 74) / 3.6, vN = spec.vmax * 1.03 / 3.6;
    this.gearV = Array.from({ length: n }, (_, g) => v1 * Math.pow(vN / v1, g / (n - 1)));
    this.P = spec.ps * 735.5 * 0.86 * (spec.cal?.kP ?? 1); this.vmax = spec.vmax / 3.6; this.kd = this.P / Math.pow(this.vmax, 3);
  }

  reset(x, s, v) {
    Object.assign(this, {
      x, s, vx: 0, vs: v, psi: 0, r: 0, delta: 0, ax: 0, ay: 0, rpm: this.spec.idle, gear: 1, shiftT: 0,
      rolling: false, phi: 0, omega: 0, yc: this.H / 2, vy: 0, rolls: 0, settled: false,
      back: false, backT: 0, damage: 0, wrecked: false, flats: 0, skid: 0, wheelspin: 0, mu: 1, muBase: 1, thrAudio: 0, onSlick: false, sliding: false,
    });
    this.events.length = 0;
    while (this.gear < this.gearV.length && v > this.gearV[this.gear - 1] * 0.8) this.gear++;
  }

  /** manual gearbox: up (+1) or down (-1); the clutch is automatic. A downshift that would over-rev is refused */
  shift(d) {
    if (!this.manual || this.shiftT > 0) return false; const g = clamp(this.gear + d, 1, this.gearV.length); if (g === this.gear) return false;
    if (d < 0 && Math.abs(this.u) > this.gearV[g - 1] * 1.04) { this.events.push({ type: 'overrev' }); return false; }
    this.gear = g; this.shiftT = 0.11; return true;
  }
  // the automatic clutch slips when pulling away, so the engine never stalls: revs held up a little with the throttle
  _clutch(thr, spec) { const r = thr > 0.05 && Math.abs(this.u) < this.gearV[this.gear - 1] * 0.45 ? spec.redline * (0.3 + 0.25 * thr) : 0; this.slipV = r ? this.gearV[this.gear - 1] * 0.8 : 0; return r; }
  /** the brake held once the car stands still puts it in reverse; the pedals then swap: brake drives back, throttle stops it.
   * inp.noRev: standing on the brake is what is asked for (start line, passenger getting in). Returns the pedals as the car sees them */
  _pedals(h, inp, u) {
    if (this.back) {
      if (inp.noRev || u > 0.4 || (inp.throttle > 0.05 && u > -0.4) || (inp.brake < 0.05 && this.speed < 0.3)) { this.back = false; this.backT = 0; return inp; }
      return { ...inp, throttle: 0, brake: inp.throttle, rev: inp.brake };
    }
    this.backT = !inp.noRev && inp.brake > 0.5 && inp.throttle < 0.3 && this.speed < 0.45 ? this.backT + h : 0;
    if (this.backT > 0.3) { this.back = true; this.gear = 1; } return inp;
  }
  get gearText() { return this.back ? 'R' : this.gear; }
  get v() { return this.vs; }                                   // speed along the road
  get speed() { return Math.hypot(this.vx, this.vs); }
  get u() { return this.vx * Math.sin(this.psi) + this.vs * Math.cos(this.psi); }   // forward, car frame
  get w() { return this.vx * Math.cos(this.psi) - this.vs * Math.sin(this.psi); }   // sideways, car frame
  get sideways() { return Math.abs(this.w) / Math.max(this.speed, 1); }              // 0 straight .. 1 fully sideways
  get footW() { return Math.abs(this.L * Math.sin(this.psi)) + Math.abs(this.W * Math.cos(this.psi)); }

  /**
   * Drift mode: its own handling model, made for buttons and a phone as much as for a stick.
   * - the brake is a handbrake: it locks the rear wheels, so the tail lets go and the car slows
   * - throttle sets the angle: wheelspin takes the rear's side grip, lifting gives it back; the
   *   throttle ramps in, so a button press is not an all-or-nothing yank (and huge engines are capped)
   * - the front wheels counter-steer on their own as the slide builds (DRIFT_FEEL.assist), so holding
   *   the wheel into the bend with the throttle on holds the drift; let go and the car straightens
   * - a slide keeps most of its speed while on the throttle, and past ~80 degrees it still spins
   */
  _drift(h, inp, env) {
    const D = this.driftFeel || DRIFT_FEEL, spec = this.spec, m = this.m, a = this.a, b = this.b, wb = this.wb;
    const fx = Math.sin(this.psi), fs = Math.cos(this.psi), rx = fs, rs = -fx;
    const u = this.vx * fx + this.vs * fs, w = this.vx * rx + this.vs * rs, au = Math.abs(u), sp = Math.hypot(u, w);
    // grip
    const t2 = this.track / 2, mu = env.mu;
    const pFx = this.x + fx * a, pFs = this.s + fs * a, pRx = this.x - fx * b, pRs = this.s - fs * b;
    const muFL = mu(pFx - rx * t2, pFs - rs * t2), muFR = mu(pFx + rx * t2, pFs + rs * t2);
    const muRL = mu(pRx - rx * t2, pRs - rs * t2), muRR = mu(pRx + rx * t2, pRs + rs * t2);
    const g0 = this.gripG * GK * D.grip * (1 - 0.14 * (this.flats || 0));
    const muF = (muFL + muFR) / 2 * g0 * D.front, muR = (muRL + muRR) / 2 * g0;
    this.mu = (muF + muR) / 2; this.muBase = env.base; this.onSlick = Math.min(muFL, muFR, muRL, muRR) < env.base * 0.45;
    const surfDrag = (env.drag ? env.drag(this.x, this.s) : 0) * (spec.body.offroad ? 0.5 : 1);
    // throttle and handbrake ramp in (buttons are on/off)
    this.dThr = (this.dThr || 0) + clamp(inp.throttle - (this.dThr || 0), -h * 6, h * 4);
    this.dHb = (this.dHb || 0) + clamp(inp.brake - (this.dHb || 0), -h * 8, h * 10);
    const thrIn = this.dThr, hb = this.dHb;
    const beta = Math.atan2(w, Math.max(au, 0.5)), slide = clamp((Math.abs(beta) - 0.08) / 0.3, 0, 1) * clamp(sp / 6, 0, 1);
    // gearbox: in a slide the wheels spin faster than the car goes, so the revs sit higher
    const spinV = au + slide * thrIn * 14;
    let rpm = Math.max(spec.idle, spec.redline * spinV / this.gearV[this.gear - 1]);
    if (this.shiftT > 0) this.shiftT -= h;
    else if (this.manual) { /* the player shifts */ }
    else if (rpm > spec.redline * 0.965 && this.gear < this.gearV.length && au > this.gearV[this.gear - 1] * 0.8) { this.gear++; this.shiftT = 0.13; }
    else if (this.gear > 1 && au < this.gearV[this.gear - 2] * 0.55) { this.gear--; this.shiftT = 0.1; }
    const rawD = spec.redline * spinV / this.gearV[this.gear - 1]; this.limiter = this.manual && rawD > spec.redline * 0.995;
    rpm = clamp(Math.max(rawD, this.manual ? this._clutch(inp.throttle, spec) : 0), spec.idle, spec.redline);
    const rn = rpm / spec.redline, curve = Math.min(1, (this.manual ? 0.06 : 0.25) + rn / (this.manual ? 0.84 : 0.78)) * (rn > 0.975 ? 1 - (rn - 0.975) * 6 : 1);
    const thr = this.limiter ? 0 : this.shiftT > 0 ? thrIn * 0.4 : thrIn;
    let Fdrive = u > -1 ? thr * this.P * curve / Math.max(au, 6, this.manual ? this.slipV || 0 : 0) : 0;
    if (thrIn < 0.05 && au > 2) Fdrive = -0.04 * m * G * (0.3 + rn);
    // in a slide the throttle mostly sets the angle: the speed climbs much more slowly, so the line holds
    if (Fdrive > 0) Fdrive *= 1 - D.slideDrive * slide * clamp((sp - 12) / 10, 0, 1);
    this.rpm += (rpm - this.rpm) * Math.min(1, h * 16); this.thrAudio = thr;
    // axle loads
    this.aeroShare = Math.min(this.downMax, this.down * (u / 69.4) ** 2);
    const down = this.aeroShare * m * G, dz = clamp(m * this.ax * this.h / wb, -0.25 * m * G, 0.25 * m * G);
    const FzF = Math.max(0.2 * m * G, m * G * b / wb - dz + down * 0.4), FzR = Math.max(0.2 * m * G, m * G * a / wb + dz + down * 0.6);
    // steering: quick, plenty of lock, and it counter-steers into the slide by itself
    const dmax = clamp(D.lock - au * 0.0035, 0.3, D.lock);
    const target = clamp(inp.steer * dmax + D.assist * beta * clamp(sp / 5, 0, 1), -0.75, 0.75);
    this.delta += clamp(target - this.delta, -h * D.steerRate, h * D.steerRate);
    // tyres
    const uu = Math.max(au, 3);
    const aF = Math.atan2(w + a * this.r, uu) - this.delta * sgn(u), aR = Math.atan2(w - b * this.r, uu);
    let FyF = -muF * FzF * tyre(aF), FyR = -muR * FzR * tyre(aR);
    // rear: drive (all-wheel-drive cars send a little to the front), wheelspin, handbrake
    const split = spec.awd ? 0.15 : 0, capR = muR * FzR;
    const FdR = Fdrive * (1 - split), spin = Fdrive > 0 ? clamp(Math.min(FdR, capR * D.powerCap) / capR - D.spinFrom, 0, 1) : 0;
    let FxF = Fdrive * split, FxR = Fdrive > 0 ? Math.min(FdR, capR * 0.95) : FdR;
    FyR *= 1 - D.spinLoss * Math.min(1, spin / (D.powerCap - D.spinFrom));
    if (hb > 0.05 && au > 0.5) {   // locked rear wheels: they slide, so little side grip and a steady drag
      FyR *= 1 - D.hbLoss * hb; FxR = -sgn(u) * capR * D.hbDrag * hb + FxR * (1 - hb);
      FxF -= sgn(u) * muF * FzF * 0.45 * hb * (1 - Math.min(1, Math.abs(inp.steer) * 1.5)) * (1 - slide);   // with the wheel straight it brakes the fronts too, so it still stops
    }
    // friction circle (front)
    let k = Math.hypot(FxF, FyF), lim = muF * FzF; if (k > lim) { FxF *= lim / k; FyF *= lim / k; }
    this.wheelspin = clamp(spin * 1.6, 0, 1);
    // sum in the car frame
    const cd = Math.cos(this.delta), sd = Math.sin(this.delta);
    let FX = FxF * cd - FyF * sd + FxR - this.kd * (env.dragMul ?? 1) * u * Math.abs(u) - (au > 0.3 ? sgn(u) * (0.012 + 0.055 * (this.flats || 0) + surfDrag * (0.5 + au / 20) * Math.min(1, au / 3)) * m * G : 0);
    let FY = FxF * sd + FyF * cd + FyR;
    const FXg = env.grade ? -m * G * env.grade(this.x, this.s, this.psi) : 0;
    let Mz = a * (FxF * sd + FyF * cd) - b * FyR;
    // momentum: on the throttle, a slide scrubs off much less speed than the tyres alone would
    if (slide > 0 && sp > 3) {
      const ex = u / sp, ey = w / sp, along = FX * ex + FY * ey;
      if (along < 0) { const keep = slide * (D.keepLift + (D.keep - D.keepLift) * clamp(thrIn * 1.4, 0, 1)) * (1 - hb); FX -= along * keep * ex; FY -= along * keep * ey; }
    }
    // yaw: a little damping, and a soft limit past ~70 degrees so big angles stay catchable
    Mz -= this.I * this.r * D.yawDamp;
    // throttle sets the angle: on it the tail swings further out, off it the car straightens
    if (slide > 0.2 && sp > 6) Mz -= sgn(beta) * (thrIn - 0.5) * D.thrYaw * this.I * slide * clamp(sp / 12, 0, 1);
    // a flick of the wheel on the throttle at speed kicks the tail out (button players have no clutch kick)
    if (slide < 0.5 && au > 9 && thrIn > 0.5 && Math.abs(inp.steer) > 0.6) Mz += sgn(inp.steer) * sgn(u) * D.flick * this.I * (1 - slide * 2) * clamp((au - 9) / 8, 0, 1);
    // aim: in a slide the wheel turns the car's nose the way you steer (in: more angle, out: straighter)
    if (slide > 0.1 && sp > 5) Mz += inp.steer * sgn(u) * D.aim * this.I * slide * clamp(sp / 10, 0, 1);
    const over = Math.abs(beta) - D.spinAt;
    if (over > 0 && sp > 4) Mz += sgn(beta) * Math.min(over, 0.6) * this.I * D.catchK * clamp(sp / 10, 0, 1);
    // integrate
    this.vx += ((FX + FXg) * fx + FY * rx) / m * h; this.vs += ((FX + FXg) * fs + FY * rs) / m * h; this.r += Mz / this.I * h;
    // pull: the way the car travels turns towards where its nose points, so a slide goes where you aim it
    if (D.pull && slide > 0 && sp > 4 && u > 0) { const phi = Math.atan2(this.vx, this.vs); let e = this.psi - phi; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI;
      const p2 = phi + e * Math.min(1, D.pull * slide * h), v2 = Math.hypot(this.vx, this.vs); this.vx = v2 * Math.sin(p2); this.vs = v2 * Math.cos(p2); }
    if (this.speed < 0.3 && inp.throttle < 0.05) { this.vx *= 0.8; this.vs *= 0.8; this.r *= 0.8; }
    this.psi += this.r * h; if (this.psi > Math.PI) this.psi -= 2 * Math.PI; else if (this.psi < -Math.PI) this.psi += 2 * Math.PI;
    this.x += this.vx * h * PACE; this.s += this.vs * h * PACE;
    this.ax = FX / m; this.ay = FY / m;
    this.skid = Math.max(clamp((Math.abs(aR) - 0.1) / 0.25, 0, 1) * clamp(sp / 8, 0, 1), this.wheelspin * 0.8, hb > 0.3 && au > 3 ? 0.8 * hb : 0);
    this.sliding = Math.abs(beta) > 0.2 && sp > 5;
    this.trail = 0;
  }

  /** env: { mu(x, s) -> grip at a point, base: weather grip, assist: bool } */
  step(h, inp, env) {
    if (this.rolling) return this._tumble(h);
    const raw = inp; inp = this._pedals(h, inp, this.u); const back = this.back;
    if (env.drift && !back) return this._drift(h, raw, env);
    const spec = this.spec, m = this.m, a = this.a, b = this.b, wb = this.wb, dr = env.drift || 0, rwd = !spec.awd || dr > 0;   // drift mode (env.drift): every car drives like a tail-happy rear-driver
    const fx = Math.sin(this.psi), fs = Math.cos(this.psi), rx = fs, rs = -fx;
    const u = this.vx * fx + this.vs * fs, w = this.vx * rx + this.vs * rs, au = Math.abs(u);

    // grip under each wheel
    const t2 = this.track / 2, mu = env.mu;
    const pFx = this.x + fx * a, pFs = this.s + fs * a, pRx = this.x - fx * b, pRs = this.s - fs * b;
    const muFL = mu(pFx - rx * t2, pFs - rs * t2), muFR = mu(pFx + rx * t2, pFs + rs * t2);
    const muRL = mu(pRx - rx * t2, pRs - rs * t2), muRR = mu(pRx + rx * t2, pRs + rs * t2);
    // performance tyres, wider at the back: in the dry the car is stable and
    // understeers at the limit. Water takes the rear's margin away first, so
    // in rain and storms the tail lets go much more easily.
    // braking while steering for too long: weight comes off the rear and it starts to step out
    if (inp.brake > 0.3 && Math.abs(inp.steer) > 0.45 && au > 12) this.trail = Math.min(2, (this.trail || 0) + h);
    else this.trail = Math.max(0, (this.trail || 0) - h * 2.5);
    const trail = clamp((this.trail - (rwd ? 0.6 : 0.8)) / 1.6, 0, 1);
    // rear-wheel drive: the tail is livelier: less margin at the rear, it steps out under power in a
    // corner and swings round more when trail-braking. All-wheel drive stays planted.
    const power = rwd ? clamp(inp.throttle * Math.abs(inp.steer) * 1.4 - 0.5, 0, 1) * clamp((40 - au) / 20, 0, 1) : 0;
    const wetLoss = clamp(1 - env.base, 0, 1), rearBias = (1.12 - wetLoss * (env.wetRear ?? 0.22) + (rwd ? 0.02 : 0.03)) * (1 - (rwd ? 0.02 : 0.01) * trail) * (1 - 0.035 * (spec.drift || 1) * power);
    // game feel: extra grip at low speed so the car is nimble in traffic, and in the 70-150 km/h band so
    // sweeping corners and quick direction changes there are easy, the way they are in a real sports car
    const low = clamp(1 - au / 36, 0, 1), mid = clamp((au - 12) / 10, 0, 1) * clamp((52 - au) / 14, 0, 1);
    // each car's own grip (GK turns the tyre model's peak into that many g); a little extra in town and
    // in the weaving band keeps traffic dodging lively, the rest follows the car's real grip
    const land = !!env.land, agile = (1 + 0.15 * low + 0.06 * mid + (land ? 0.12 + 0.1 * low : 0)) * this.gripG * GK;
    // shredded tyres (spike strip): far less grip, and the rims drag
    const flat = 1 - 0.14 * (this.flats || 0);
    const muF = (muFL + muFR) / 2 * 1.05 * agile * flat, muR = (muRL + muRR) / 2 * 1.05 * rearBias * agile * flat * (1 - DRIFT.rear * dr);
    this.mu = (muF + muR) / 2; this.muBase = env.base;
    this.onSlick = Math.min(muFL, muFR, muRL, muRR) < env.base * 0.45;   // oil or milk, not a wheel on the grass

    const surfDrag = (env.drag ? env.drag(this.x, this.s) : 0) * (spec.body.offroad ? 0.5 : 1);   // grass / mud / rough ground; off-road tyres cope better
    // gearbox and engine
    let rpm = Math.max(spec.idle, spec.redline * au / this.gearV[this.gear - 1]);
    if (this.shiftT > 0) this.shiftT -= h;
    else if (this.manual) { /* the player shifts */ }
    else if (rpm > spec.redline * 0.965 && this.gear < this.gearV.length) { this.gear++; this.shiftT = 0.13; }
    else if (this.gear > 1 && au < this.gearV[this.gear - 2] * (inp.throttle > 0.8 ? 0.8 : 0.55)) { this.gear--; this.shiftT = 0.1; }
    const rawN = spec.redline * au / this.gearV[this.gear - 1]; this.limiter = this.manual && rawN > spec.redline * 0.995;
    rpm = clamp(Math.max(rawN, this.manual ? this._clutch(inp.throttle, spec) : 0), spec.idle, spec.redline);
    const rn = rpm / spec.redline;
    // env.cgMix (Autobahn mode only, on the Autobahn itself) keeps only part of the extra cornering grip:
    // lane changes at 250 km/h want a calmer car than the circuits do
    const cg = (land ? cornerGrip(au) : 1 + (cornerGrip(au) - 1) * (env.cgMix ?? 1)) * (1 - dr) + dr * (1 + (cornerGrip(au) - 1) * DRIFT.cg);
    const curve = Math.min(1, (this.manual ? 0.06 : 0.25) + rn / (this.manual ? 0.84 : 0.78)) * (rn > 0.975 ? 1 - (rn - 0.975) * 6 : 1);
    const thr = this.shiftT > 0 || this.limiter ? 0 : inp.throttle;
    let Fdrive = u > -1 ? thr * this.P * curve / Math.max(au, 6, this.manual ? this.slipV || 0 : 0) : 0;
    // per-car calibration (src/specs.js cal): kP (in setSpec) scales the power so 0-200 matches the real car with the
    // same top speed, kL the pull and the traction at launch (fading out by ~125 km/h) so 0-100 does
    const cal = spec.cal, kLow = cal ? 1 + ((cal.kL ?? 1) - 1) * clamp((35 - au) / 10, 0, 1) : 1;
    if (cal && Fdrive > 0) Fdrive *= kLow;
    if (this.damage > 40 && Fdrive > 0) Fdrive *= 1 - 0.3 * clamp((this.damage - 40) / 60, 0, 1);   // a badly damaged car loses power
    if (inp.throttle < 0.05 && au > 2) Fdrive = -0.04 * m * G * (0.3 + rn);          // engine braking
    else if (this.nos && Fdrive > 0) Fdrive *= 1 + this.nos;                          // nitrous
    if (back) Fdrive = -(inp.rev || 0) * Math.min(0.34 * m * G * Math.min(1, this.mu + 0.1), this.P * 0.5 / Math.max(au, 4)) * clamp((10.5 - au) / 2.5, 0, 1) + (inp.rev ? 0 : clamp(-u, -1, 1) * 0.05 * m * G);   // reverse: gentle, up to about 35 km/h
    this.rpm += (rpm - this.rpm) * Math.min(1, h * 16); this.thrAudio = back ? (inp.rev || 0) * 0.55 : thr;

    // axle loads: weight, longitudinal load transfer, downforce
    this.aeroShare = Math.min(this.downMax, this.down * (u / 69.4) ** 2);
    const down = this.aeroShare * m * G, dz = m * this.ax * this.h / wb;
    const FzF = Math.max(0.15 * m * G, m * G * b / wb - dz + down * 0.38);
    const FzR = Math.max(0.15 * m * G, m * G * a / wb + dz + down * 0.62);

    // steering: the angle that is available shrinks with speed, but always
    // allows about 1.5x what dry tyres can hold, so yanking the wheel can
    // break traction (and on a wet road it easily does)
    // below ~130 km/h the steering gets quicker and a little sharper; above that it is unchanged
    // plus a fixed margin (~1.4 deg at the road wheels) so high-speed steering has real authority, like a
    // driver turning the wheel 20 degrees; enough to break traction if overdone
    const hi = clamp((au - 55) / 25, 0, 1);   // above ~200 km/h: a touch calmer, as it was before the pace change
    let dmax = clamp(((1.5 + 0.6 * low + 0.7 * mid) * cg * G * wb / Math.max(au, 4) ** 2 + (env.steerAdd ?? 0.025 * Math.min(1, env.base * env.base)) * (1 + 0.6 * mid)) * (1 - 0.22 * hi), 0.006, 0.55);
    // country roads, ramps and off-road: a more direct rack with more lock, for hairpins and tight bends
    if (land) { const lk = clamp((2.4 + 0.8 * low) * cg * G * wb / Math.max(au, 4) ** 2 + 0.045, 0.01, 0.62), f = clamp((42 - au) / 17, 0, 1); dmax = Math.max(dmax, dmax + (lk - dmax) * f); }   // full extra lock below ~90 km/h, none from ~150
    // the Autobahn asks for a calmer wheel than the circuits (env.steerScale, set by the Autobahn mode only)
    if (env.steerScale && !land) dmax *= env.steerScale;
    // steering lock: never tighter than the car's turning circle (with the low-speed rear steer counted in)
    dmax = Math.min(dmax, Math.atan(wb / (spec.turnR ?? 6)) / (1 + 0.45 * low * low));
    const beta = Math.atan2(w, Math.max(au, 0.5));
    let target = inp.steer * dmax + (this.flats ? Math.sin(this.s * 0.9) * 0.012 * this.flats * Math.min(1, au / 20) : 0);   // flat tyres tug the wheel
    if (env.assist && !back && !land && Math.abs(inp.steer) < 0.05 && Math.abs(beta) < 0.3 && au > 3) {
      // hands-off: a driver keeping the car straight down the road
      const kg = env.straighten ?? 6, rd = clamp(-this.psi * kg, -0.35 * kg / 2.2, 0.35 * kg / 2.2);   // let go and it snaps straight: quick lane darts settle crisply
      target = clamp((rd + (rd - this.r) * (env.damp ?? 0.8)) * wb / au, -dmax * 0.8, dmax * 0.8);
    } else if (env.assist && !back && !land && Math.abs(inp.steer) < 0.05 && Math.abs(beta) >= 0.3 && Math.abs(beta) < 0.75 && au > 5) {
      // hands-off in a slide: catch it with opposite lock, like a driver would
      target = clamp(beta * 0.9 - this.r * 0.08, -0.3, 0.3);
    }
    if (this.pull && !this.driftFeel) target += this.pull * dmax * Math.min(1, au / 15);   // a bent front corner: the car pulls to that side
    const rate = h * Math.max(dmax, Math.abs(target)) / ((0.15 - 0.08 * low) * (spec.steerLag ?? 1));   // heavy cars turn the wheels in more slowly
    this.delta += clamp(target - this.delta, -rate, rate);

    // tyre slip angles and lateral forces
    const uu = Math.max(au, 3);
    // rear-wheel steering at low speed: rear wheels turn against the fronts, so the car turns in faster
    const dR = -this.delta * 0.45 * low * low;
    const aF = Math.atan2(w + a * this.r, uu) - this.delta * sgn(u), aR = Math.atan2(w - b * this.r, uu) - dR * sgn(u);
    // braking moves weight forward; road cars (and their stability control) keep the rear planted
    // anyway, so the rear's cornering grip only drops a little under braking instead of letting go
    const FzR0 = m * G * a / wb, FzRy = Math.max(FzR, FzR0 * (inp.brake > 0.2 ? 1.0 : 0.9));
    // the extra cornering grip (cg) must not let braking's weight shift pile even more grip on the nose,
    // or every trail-braked bend ends in a spin: the front's sideways grip counts the load shift only a little
    const FzFy = Math.min(FzF, m * G * b / wb * 1.06 + down * 0.38);
    let FyF = -muF * FzFy * tyre(aF), FyR = -muR * FzRy * tyre(aR) * 0.96;

    // longitudinal: brakes with ABS, drive with a sporty traction control
    let FxF = 0, FxR = 0;
    const brake = inp.brake * m * G * 1.1 * (spec.brakeMul ?? 1), bk = spec.brakeMul ?? 1;   // upgraded brakes bite harder
    // ABS: braking only uses the grip that cornering leaves over, so the car
    // stays steerable; the rear is held back further (EBD) so the tail stays put.
    // On oil there is hardly any grip to share, so the car still slides.
    if (au > 0.3 && brake > 0) {
      const leftF = Math.sqrt(Math.max(0, (muF * FzF) ** 2 - FyF * FyF)), leftR = Math.sqrt(Math.max(0, (muR * FzR) ** 2 - FyR * FyR));
      FxF -= sgn(u) * Math.min(brake * 0.7, 0.92 * bk * Math.max(leftF, 0.35 * muF * FzF));
      FxR -= sgn(u) * Math.min(brake * 0.3, 0.7 * bk * Math.max(leftR, 0.3 * muR * FzR));
    }
    const split = spec.awd ? (dr ? DRIFT.split : 0.4) : spec.fwd && !dr ? 1 : 0;   // front-wheel drive: all of it at the front
    FxF += Fdrive * split; FxR += Fdrive * (1 - split);
    // traction control eases off with the wheel turned, so the bigger cornering grip does not turn every
    // throttle-on exit into a spin; rear drive still steps out a little (and more in the wet)
    if (Fdrive > 0 && !dr) { const tc = 1.05 - (env.tcK ?? 0.2) * Math.min(1, Math.abs(inp.steer)) * clamp((au - 8) / 10, 0, 1); FxF = Math.min(FxF, tc * kLow * muF * FzF); FxR = Math.min(FxR, tc * kLow * muR * FzR); }
    this.wheelspin = Fdrive > 0 ? clamp(((split >= 1 ? Fdrive / (muF * FzF) : Fdrive * (1 - split) / (muR * FzR)) - 0.85) * 3, 0, 1) : 0;

    // friction circle per axle
    // (under power at launch the per-car kL lets sticky tyres pull a little past it, as the real car does)
    const kGo = Fdrive > 0 ? Math.max(1, kLow) : 1;
    let k = Math.hypot(FxF, FyF), lim = muF * FzF * kGo; if (k > lim) { FxF *= lim / k; FyF *= lim / k; }
    k = Math.hypot(FxR, FyR); lim = muR * FzRy * kGo; if (k > lim) { FxR *= lim / k; FyR *= lim / k; }
    FyF *= cg; FyR *= cg * (1 + 0.07 * clamp((au - 40) / 30, 0, 1)) * (dr ? 1 - DRIFT.spin * clamp(Math.abs(FxR) / (muR * FzRy + 1) - 0.5, 0, 0.5) * 2 : 1);   // drift: wheelspin takes the rear's side grip   // the extra cornering grip, sideways only; a little more at the back at high speed keeps fast bends stable

    // sum in the car frame
    const cd = Math.cos(this.delta), sd = Math.sin(this.delta);
    const cr = Math.cos(dR), sr = Math.sin(dR);
    const Fnos = this.nos > 0 && u > 0 && Fdrive > 0 ? this.nos * m * G * 0.3 * Math.min(1, au / 12) : 0;   // nitrous: a shove past the tyres' limit (game feel over strict physics)
    const FX = Fnos + FxF * cd - FyF * sd + FxR * cr - FyR * sr - this.kd * (env.dragMul ?? 1) * u * Math.abs(u) - (au > 0.3 ? sgn(u) * (0.012 + 0.055 * (this.flats || 0) + surfDrag * (0.5 + au / 20) * Math.min(1, au / 3)) * m * G : 0);
    const FY = FxF * sd + FyF * cd + FxR * sr + FyR * cr;
    // hills: gravity along the car (env.grade gives the rise per metre in the direction the car points)
    const FXg = env.grade ? -m * G * env.grade(this.x, this.s, this.psi) : 0;
    let Mz = a * (FxF * sd + FyF * cd) - b * (FxR * sr + FyR * cr);
    // uneven grip left/right: the side that grips more pulls harder
    const sF = (muFL - muFR) / (muFL + muFR + 1e-6), sR = (muRL - muRR) / (muRL + muRR + 1e-6);
    Mz += (FxF * sF + FxR * sR) * t2;
    // stability control: damps yaw while the car is still roughly pointing where it goes.
    // It works with the grip it has, so it is much weaker in the wet.
    if (env.assist && u > 5 && Math.abs(beta) < 0.35) {
      const muA = this.mu * cg * (1 + this.aeroShare), rRef = clamp(au * (this.delta - dR) / wb, -muA * G / au, muA * G / au);
      // limited authority (it can only brake single wheels), and it loses most of it on water
      const auth = 0.1 * cg * m * G * wb * clamp(1 - wetLoss * (env.wetEsc ?? 0.9), 0.35, 1) * (env.esc ?? 1) * (1 - 0.3 * trail) * (1 - 0.3 * power);
      Mz -= clamp((this.r - rRef) * this.I * 7 * this.mu, -auth, auth) * (1 - Math.abs(beta) / 0.35);
    }

    // integrate
    this.vx += ((FX + FXg) * fx + FY * rx) / m * h; this.vs += ((FX + FXg) * fs + FY * rs) / m * h; this.r += Mz / this.I * h;
    if (this.speed < 0.3 && inp.throttle < 0.05 && !(back && inp.rev > 0.05)) { this.vx *= 0.8; this.vs *= 0.8; this.r *= 0.8; }
    this.psi += this.r * h; if (this.psi > Math.PI) this.psi -= 2 * Math.PI; else if (this.psi < -Math.PI) this.psi += 2 * Math.PI;
    this.x += this.vx * h * PACE; this.s += this.vs * h * PACE;
    this.ax = FX / m; this.ay = FY / m;

    // telemetry for sound, smoke, skid marks
    const slipMax = Math.max(Math.abs(aR), Math.abs(aF + this.delta * sgn(u) * 0));
    this.skid = Math.max(clamp((slipMax - 0.1) / 0.25, 0, 1) * clamp(this.speed / 8, 0, 1), this.wheelspin * 0.7,
      inp.brake > 0.5 && au > 3 ? clamp((inp.brake * 1.1 - this.mu) * 2, 0, 1) * 0.6 : 0);
    this.sliding = Math.abs(beta) > 0.2 && this.speed > 5;

    // rollover: a car sliding sideways can dig its tyres in and trip.
    // The more grip, the more likely; on ice it just slides.
    const wa = Math.abs(this.w);
    if (env.canRoll && wa > 13 && this.sideways > 0.6) {
      const p = clamp((wa - 13) / 14, 0, 1) * Math.pow(clamp(this.mu, 0.2, 1), 3) * 0.16;
      if (Math.random() < p * h) this.startRoll(sgn(this.w), wa);
    }
  }

  startRoll(dir, wa) {
    if (this.rolling) return;
    this.rolling = true; this.rolls = 0; this.rollDir = dir;
    if (wa < 17) {
      // slower slides: the trailing wheels lift and the car leans up onto two wheels first;
      // it only goes over if the slide carries it past the tipping point
      this.tipping = true; this.omega = dir * (0.6 + wa * 0.05); this.vy = 0;
      this.events.push({ type: 'tip', strength: clamp(wa / 20, 0.2, 0.8) });
    } else {
      this.tipping = false; this.wrecked = true;
      this.omega = dir * clamp(wa * 0.8, 5, 15); this.vy = 1.6 + wa * 0.17;
      this.events.push({ type: 'roll', strength: clamp(wa / 20, 0.3, 1) });
    }
  }

  // after a trip: the body tumbles about its long axis while sliding to a stop
  _tumble(h) {
    const half = Math.PI / 2, ycMin = (p) => (this.W / 2) * Math.abs(Math.sin(p)) + (this.H / 2) * Math.abs(Math.cos(p));
    if (this.tipping) {
      // up on two wheels: the sideways slide keeps pushing it over, gravity pulls it back
      const sp = this.speed, wa = Math.abs(this.w), tipA = Math.atan2(this.W, this.H), a = Math.abs(this.phi);
      if (sp > 0.01) { const d = Math.min(sp, 0.55 * G * h); this.vx -= this.vx / sp * d; this.vs -= this.vs / sp * d; }
      this.r *= Math.exp(-h * 1.2); this.psi += this.r * h; this.x += this.vx * h * PACE; this.s += this.vs * h * PACE;
      const push = clamp((wa - 6) / 6, 0, 1.8) * 3.4, fall = 4.1 * Math.sin(tipA - a);
      this.omega += this.rollDir * (push - fall) * h; this.phi += this.omega * h; this.yc = ycMin(this.phi);
      if (Math.abs(this.phi) > tipA) {                         // past the balance point: it goes over
        this.tipping = false; this.wrecked = true; this.omega = this.rollDir * Math.max(Math.abs(this.omega), 2.5) * 1.3;
        this.events.push({ type: 'roll', strength: 0.5 });
      } else if (this.phi * this.rollDir <= 0) {               // drops back onto its wheels
        this.rolling = false; this.tipping = false; this.phi = 0; this.omega = 0; this.yc = this.H / 2; this.vy = 0;
        this.events.push({ type: 'land', strength: clamp(a, 0.2, 0.8) });
      }
      this.skid = 0.6; this.rpm += (this.spec.idle - this.rpm) * h; return;
    }
    const ground = this.yc <= ycMin(this.phi) + 0.04, sp = this.speed;
    if (ground && sp > 0.01) { const d = Math.min(sp, 0.6 * G * h); this.vx -= this.vx / sp * d; this.vs -= this.vs / sp * d; }
    this.r *= Math.exp(-h * (ground ? 1.6 : 0.3)); this.psi += this.r * h;
    this.x += this.vx * h * PACE; this.s += this.vs * h * PACE;
    const before = Math.floor(this.phi / half);
    this.phi += this.omega * h; this.vy -= G * h; this.yc += this.vy * h;
    if (Math.floor(this.phi / half) !== before && ground) {     // an edge or face hits the ground
      this.omega *= 0.86; this.events.push({ type: 'impact', strength: clamp(Math.abs(this.omega) / 14, 0.15, 0.7) });
    }
    const floor = ycMin(this.phi);
    if (this.yc < floor) {
      if (this.vy < -1.2) { this.events.push({ type: 'impact', strength: clamp(-this.vy / 6, 0.2, 1) }); this.vy = -this.vy * 0.3; this.omega *= 0.75; this.vx *= 0.9; this.vs *= 0.9; }
      else this.vy = Math.max(this.vy, 0);
      this.yc = floor;
    }
    if (ground) this.omega -= sgn(this.omega) * Math.min(Math.abs(this.omega), 3 * h);
    if (ground && Math.abs(this.omega) < 1.8) {                 // settle on whichever side is nearest
      const t = Math.round(this.phi / half) * half;
      this.omega *= Math.exp(-h * 6); this.phi += (t - this.phi) * Math.min(1, h * 5);
    }
    this.rolls = Math.abs(this.phi) / (2 * Math.PI);
    this.settled = sp < 0.6 && Math.abs(this.omega) < 0.3;
    this.skid = 0; this.ax = 0; this.ay = 0; this.rpm += (this.spec.idle - this.rpm) * h * 3;
  }
}
