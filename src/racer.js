// The racing driver AI: one RacerBrain per rival. It knows nothing about the mode it is in; the mode gives it
// the road ahead (curvature, width, grip) and everything on it, and the brain drives.
//
//  1. LINE    the smoothest way through the bends ahead inside the road's edges (out - in - out), found by relaxing
//             a string of points; a less skilled driver stays nearer his own side.
//  2. SPEED   the fastest speed at every point of that line that the tyres can hold, then backwards from each bend
//             with the braking the grip allows: that gives the braking points, and it shortens or lengthens in the wet.
//  3. PLAN    a few times a second (his reaction time) he imagines about twenty-five ways to go on: this far left or
//             right of the line, flat out, lifting, or braking. Each is played four seconds ahead against where the
//             traffic, the other racers and the player will be, and scored: contact, close calls, being on the wrong
//             side with someone coming or round a blind bend, ground made, and how much he has to swerve.
//  4. HANDS   the car follows the plan through a damped, grip-limited steering response, so it never jumps.
//
// Everyone has his own temper (how late he brakes, how brave he is, how much room he leaves, how quickly he
// reacts), so a pack spreads out and takes different ways round the same car.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const G = 9.81, N = 34, H = 8, T = 4, DT = 0.25, STEPS = Math.round(T / DT);

export const TEMPERS = {
  // hang: seconds he sits back behind another racer until he goes for it; g, top, go: cornering, top speed and pull
  attacker: { brave: 1.25, room: 0.35, late: 1.06, react: 0.13, defend: 0.3, line: 0.95, hang: 0.4, g: 0.99, top: 1.01, go: 1.04 },
  smooth: { brave: 0.9, room: 0.6, late: 0.99, react: 0.16, defend: 0.2, line: 1, hang: 0.9, g: 1.04, top: 0.99, go: 0.97 },
  patient: { brave: 0.65, room: 0.85, late: 0.95, react: 0.2, defend: 0.1, line: 0.9, hang: 1.3, g: 0.97, top: 1.02, go: 0.95 },
  blocker: { brave: 0.95, room: 0.5, late: 1.0, react: 0.15, defend: 1, line: 0.85, hang: 0.7, g: 1, top: 1, go: 1 },
};
const NAMES = Object.keys(TEMPERS);

export class RacerBrain {
  /** @param o { skill 0.8..1.1, vmax m/s, a0 m/s2 from rest, temper, k (place in the pack) } */
  constructor(o) {
    this.skill = o.skill; this.vmax = o.vmax; this.a0 = o.a0; this.name = o.temper || NAMES[(o.k ?? (Math.random() * 4) | 0) % 4]; this.t = TEMPERS[this.name];
    this.vmax *= this.t.top; this.a0 *= this.t.go;
    this.latG = (o.latG || 1.75) * G * this.t.g * (0.93 + 0.1 * clamp((o.skill - 0.8) / 0.3, 0, 1)); this.dec = (o.dec || 0.92) * G;
    this.line = new Float32Array(N); this.kap = new Float32Array(N); this.vp = new Float32Array(N); this.lineD = null;
    this.off = 0; this.mode = 0; this.wait = Math.random() * 0.2; this.latV = 0; this.brake = false; this.latA = 0; this.mood = Math.random() * 100;
  }

  /** the line and the speeds for the next N * H metres; road: { K(d), hw, wet grip 0..1, side } */
  _path(b, road) {
    const L = this.line, kap = this.kap, vp = this.vp, D0 = Math.floor(b.d / H) * H;
    const hi = road.hw - 1.05, lo = road.oncoming ? Math.min(0.75, hi * 0.35) : -hi, home = road.home ?? 0, K = this._K || (this._K = new Float32Array(N));
    if (this.lineD === null) L.fill(clamp(b.lat, lo, hi)); else { const sh = Math.round((D0 - this.lineD) / H); if (sh > 0) for (let i = 0; i < N; i++) L[i] = L[Math.min(N - 1, i + sh)]; }
    this.lineD = D0;
    for (let i = 0; i < N; i++) K[i] = road.K(D0 + i * H);
    // relax towards l'' = -K (a straight line through the world) inside the edges, with a light pull to his own side
    for (let it = 0; it < 14; it++) for (let i = 1; i < N; i++) { const nx = i < N - 1 ? L[i + 1] : L[i - 1]; L[i] = clamp(((L[i - 1] + nx + K[i] * H * H * this.t.line) / 2) * 0.985 + home * 0.015, lo, hi); }
    const g = road.grip, lat = this.latG * g, dec = this.dec * g * this.t.late;
    for (let i = 0; i < N; i++) { const a = L[Math.max(0, i - 1)], c = L[i], e = L[Math.min(N - 1, i + 1)], k = Math.abs(K[i] + (i && i < N - 1 ? (a - 2 * c + e) / (H * H) : 0) * 0.7); kap[i] = k; vp[i] = Math.min(this.vmax, Math.sqrt(lat / Math.max(k, 1e-5))); }
    for (let i = N - 2; i >= 0; i--) vp[i] = Math.min(vp[i], Math.sqrt(vp[i + 1] ** 2 + 2 * dec * H));
  }
  _at(A, d) { const f = clamp((d - this.lineD) / H, 0, N - 1.001), i = f | 0; return lerp(A[i], A[i + 1], f - i); }

  /** how far he can see round the bend at distance d */
  _sight(road, d) { let turn = 0; for (let q = 0; q < 260; q += 13) { turn += Math.abs(road.K(d + q)) * 13; if (turn > 0.55) return q + 25; } return 400; }

  _plan(b, road, agents) {
    const t = this.t, hi = road.hw - 1.05, near = this._near || (this._near = []); near.length = 0; const near2 = this._onc || (this._onc = []); near2.length = 0;
    for (const a of agents) { if (a.v < -1 && a.d > b.d - 8) near2.push(a); const g = a.d - b.d; if (g > -30 && g < 40 + (b.v + Math.max(0, -a.v)) * T * 1.1) near.push(a); }
    const sight = road.oncoming ? this._sight(road, b.d) : 1e9;
    // room for an overtake: the next oncoming car more than about six seconds off, and that much road in sight
    const out = b.lat < 0.35; let clear = true;
    if (road.oncoming) { const need = 5.6 / Math.sqrt(t.brave), v1 = b.v + 3; if (sight < 399 && sight < v1 * 2.6 / t.brave) clear = false; for (const c of near2) if ((c.d - b.d) / (v1 - c.v) < (b.v < 4 ? 3.5 : need)) clear = false; }
    let best = 1e18, bo = 0, bm = 0;
    const offs = this._offs || (this._offs = []); offs.length = 0; const span = hi * 2; for (let o = -span; o <= span + 0.01; o += span / 7) offs.push(o); offs.push(0, this.off);
    for (const o of offs) for (let m = 0; m < 4; m++) {   // m: 0 flat out (to the profile), 1 match whoever is ahead, 2 brake, 3 flat out and back in after 2.2 s
      if (m === 2 && b.v < 6) continue; if (m === 3 && !(road.oncoming && b.lat + o < 1 && this._at(this.line, b.d) + o < 0.2)) continue;
      if (road.oncoming && !out && this._at(this.line, b.d) + o < 0.4 && !clear) continue;   // no gap in the oncoming traffic, or he cannot see one: stay in
      let d = b.d, lat = b.lat, lv = this.latV, v = b.v, cost = m === 3 ? 0.1 : m * 0.6, t0 = this._at(this.line, d) + o; if (Math.abs(o) > 0.05 && (t0 > hi + span / 7 || t0 < -hi - span / 7)) continue;
      cost += Math.abs(o) * 0.35 + Math.abs(o - this.off) * 0.55 + (m !== this.mode ? 0.25 : 0);
      for (let k = 1; k <= STEPS && cost < best; k++) {
        const tt = k * DT, fade = 1 - tt / (T * 1.35), want = clamp(this._at(this.line, d) + (m === 3 && tt > 2.2 ? 0 : o), -hi, hi);
        lv += (4.4 * (want - lat) - 4.0 * lv) * DT; lv = clamp(lv, -3.6, 3.6); lat += lv * DT;
        let vt = this._at(this.vp, d); if (m === 2) vt = Math.max(0, v - 7 * road.grip * DT * 1.01);
        v += clamp(vt - v, -this.dec * road.grip * DT, this.a0 * (1 - (v / this.vmax) ** 2) * DT); d += v * DT; let lift = false;
        for (const a of near) {
          const ad = a.d + a.v * tt, al = a.lat + (a.lv || 0) * Math.min(tt, 0.8), g = ad - d, len = (a.L + b.L) / 2, wid = (a.W + b.W) / 2, side = Math.abs(al - lat) - wid;
          if (m === 1 && g > 0 && g < len + 4 + v * 0.5 && side < 0.5 && a.v >= 0) { v = Math.min(v, Math.max(a.v * 0.98, v - 8 * road.grip * DT)); lift = true; }
          const gap = Math.abs(g) - len, clear = 1.2 + Math.abs(v - a.v) * (a.v < 0 ? 0.28 : 0.1);
          if (gap < clear && side < t.room + 0.25 && !(a.v < 0 && al * lat < 0 && side > 0.3)) {
            const hit = gap < 0.4 && side < 0.12, dv = Math.abs(v - a.v);
            if (hit) cost += (a.v < 0 ? 260 : 60 + dv * 5) * fade; else cost += (a.v < 0 ? 26 : 5) * (1 - clamp(gap / clear, 0, 1)) * (1 - clamp(side / (t.room + 0.25), 0, 1)) * fade;
          }
          // racers do not sit on each other's bumper or in a row: a small push out of line behind another racer
          if (a.racer && g > 0 && g < 22 && side < 0.3) cost += 0.55 * t.brave * fade;
        }
        if (lift) cost += 0.1; cost += Math.max(0, 230 - (d - b.d)) * 0.055 * t.brave;   // ground not made: standing still is never the answer
        if (road.oncoming && lat < 0.3) { const need = (v + 26) * 2.6 / t.brave; cost += (0.12 + (sight < need ? 1.6 * (1 - sight / need) : 0)) * fade; }   // the wrong side: not for long, and not round a blind bend
      }
      if (cost >= best) continue;
      // still out there at the end of the plan: is there time to finish the pass before the next oncoming car?
      if (road.oncoming && lat < 0.75) for (const c of near2) { const g = c.d + c.v * T - d; if (g > -4) { const tt = g / (v - c.v); if (tt < 3.2) cost += 90 * (1 - tt / 3.2) + 8; } }
      
      // a blocker covers the side the car behind is coming up
      if (t.defend > 0.15) for (const a of near) if (a.racer && a.d < b.d - 3 && a.d > b.d - 22 && a.v > b.v - 1) cost += Math.min(3, Math.abs(a.lat - clamp(t0, -hi, hi))) * 0.35 * t.defend;
      if (cost < best) { best = cost; bo = o; bm = m; }
    }
    this.off = bo; this.mode = bm;
  }

  /**
   * one frame. b: the car { d, lat, v, L, W } (changed in place); agents: [{ d, lat, v (along the road, minus = coming
   * towards us), lv, L, W, racer }]; push: a factor on his top speed (a little catching up). Returns the acceleration.
   */
  drive(b, dt, road, agents, push = 1) {
    this.mood += dt; this.wait -= dt;
    if (road.oncoming && b.lat < 0.9) this.wait = Math.min(this.wait, 0.06);   // on the wrong side he watches the road like a hawk
    if (this.wait <= 0 || this.lineD === null) { this.wait = this.t.react * (0.8 + Math.random() * 0.4); this._path(b, road); this._plan(b, road, agents); }
    // stood still behind something that is not moving: go round it on the side with more room, slowly, once nobody is coming
    this.stuck = b.v < 0.6 ? (this.stuck || 0) + dt : 0; this.round = Math.max(0, (this.round || 0) - dt);
    if (this.stuck > 0.8 && !this.round) { let ob = null; for (const o of agents) { const g0 = o.d - b.d; if (g0 > 0 && g0 < 14 && Math.abs(o.v) < 1 && Math.abs(o.lat - b.lat) < 2.4 && (!ob || o.d < ob.d)) ob = o; }
      if (ob && !agents.some((o) => o.v < -1 && o.d > b.d && o.d - b.d < 14 - o.v * 4)) { this.round = 8; this.roundTo = ob.lat > 0 ? ob.lat - 2.7 : ob.lat + 2.7; } }
    const g = road.grip, hi = road.hw - 1.05, look = b.d + 0.35 * b.v, target = clamp(this._at(this.line, look) + this.off + Math.sin(this.mood * 0.7) * 0.08, -hi, hi);
    if (this.round) this.mode = 0;
    // alongside another racer: hold a door's width between them; if there is no room for both, the one behind gives way
    let tgt = this.round ? clamp(this.roundTo, -hi, hi) : target, yieldV = 1e9;
    for (const o of agents) { if (!o.racer || (this.round && Math.abs(o.v) < 1)) continue; const g0 = o.d - b.d, len = (o.L + b.L) / 2; if (Math.abs(g0) > len + 1.5) continue;
      const need = (o.W + b.W) / 2 + 0.3, sd = b.lat >= o.lat ? 1 : -1, edge = o.lat + (o.lv || 0) * 0.25 + sd * need;
      if (sd > 0 ? tgt < edge : tgt > edge) { tgt = edge; if (Math.abs(edge) > hi + 0.3 || Math.abs(b.lat - o.lat) < need - 0.15) { tgt = clamp(edge, -hi, hi); if (g0 > 0 || (g0 === 0 && sd < 0)) yieldV = Math.min(yieldV, Math.max(0, o.v - 3)); } } }
    // steering: critically damped, inside what the tyres have left after the bend itself
    const w = 2.3 * (0.92 + 0.15 * this.skill), used = b.v * b.v * Math.abs(road.K(b.d)), left = Math.max(2.2, this.latG * g - used * 0.7);
    const aMax = Math.min(left, 1.5 + b.v * 0.35), a = clamp(w * w * (tgt - b.lat) - 2 * w * this.latV, -aMax, aMax);
    this.latA += (a - this.latA) * Math.min(1, dt * 14); this.latV = clamp(this.latV + this.latA * dt, -Math.min(4.5, 0.7 + b.v * 0.16), Math.min(4.5, 0.7 + b.v * 0.16));
    b.lat += this.latV * dt; if (b.lat > hi + 0.6 || b.lat < -hi - 0.6) { b.lat = clamp(b.lat, -hi - 0.6, hi + 0.6); this.latV *= 0.5; }
    // pedals: the speed profile a moment ahead, less whatever the plan says about the car in front
    let vt = Math.min(this._at(this.vp, b.d + b.v * 0.12), this._at(this.vp, b.d)) * Math.min(1.06, push); if (vt > this.vmax * 0.97) vt = this.vmax * push;
    const wid = (o) => Math.abs(o.lat + (o.lv || 0) * 0.3 - (b.lat + this.latV * 0.3)) < (o.W + b.W) / 2 + 0.15;
    for (const o of agents) { const gap = o.d - b.d - (o.L + b.L) / 2; if (gap > -1 && o.v >= -0.5 && gap < 130 && wid(o)) vt = Math.min(vt, Math.max(0, o.v) + Math.sqrt(2 * this.dec * g * 0.8 * Math.max(0, gap - 1.5)));
      if (o.racer && gap > 0 && gap < 60 && wid(o) && o.v > 12) vt = Math.min(vt, o.v + (gap - this.t.hang * b.v) * 0.7); }   // sit back a little: no train of bumpers
    if (this.round) { vt = 6; for (const o of agents) { const g0 = o.d - b.d - (o.L + b.L) / 2; if (g0 > -(o.L + b.L) && g0 < 2 && Math.abs(o.v) < 1 && Math.abs(o.lat - b.lat) < (o.W + b.W) / 2 + 0.15) vt = g0 < 0.4 ? 0 : 0.5; } }
    else if (vt < 2.5 && b.v < 3 && Math.abs(tgt - b.lat) > 0.4) vt = 2.5;   // boxed in behind something parked: creep out round it
    vt = Math.min(vt, yieldV); if (this.mode === 2) vt = Math.min(vt, b.v - 3);
    const drive = this.a0 * (0.88 + 0.14 * this.skill) * Math.min(1, 0.35 + 0.65 * g) * Math.max(0.05, 1 - (b.v / (this.vmax * push)) ** 2.2);
    const acc = clamp((vt - b.v) * 3.2, -this.dec * g * 1.08, drive);
    this.brake = acc < -1.8; b.v = Math.max(0, b.v + acc * dt); b.d += b.v * dt; return acc;
  }
  /** knocked: his line is gone, he gathers the car up from here */
  bump(side) { this.latV = clamp(this.latV + side, -5, 5); this.wait = Math.min(this.wait, 0.05); }
}

/** what an NPC or rival has under its wheels in this weather, 0.3..1: the same loss the player's tyres have */
export const npcGrip = (sky) => Math.max(0.3, 1 - 0.38 * (sky.wet || 0) - 0.12 * (sky.cur?.storm || 0) - 0.55 * (sky.snowCover || 0));
