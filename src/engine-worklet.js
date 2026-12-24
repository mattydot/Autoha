// Physically-inspired engine synthesiser.
// Every cylinder fires once per 720° cycle and excites a pair of decaying
// exhaust resonances. Summing the pulses gives the engine's firing-order
// harmonics; uneven spacing/level gives each layout its own rumble.
class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 900, minValue: 300, maxValue: 12000, automationRate: 'k-rate' },
      { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super(); this.sp = 0; this.dk = 0.99; this.rs = 22222;
    this.phase = 0; this.rpm = 900; this.thr = 0; this.boost = 0; this.bov = 0; this.prevThr = 0;
    this.lp = [0, 0]; this.lp2 = [0, 0]; this.hp = [0, 0]; this.hpx = [0, 0]; this.nz = 0; this.wph = 0; this.popT = 1; this.popA = 0;
    this.setCfg({ cyl: 6, f1: 150, f2: 520, bright: 0.7, decay: 90, rasp: 0.3, turbo: 0.4, pops: 0.5, uneven: 0.08, gain: 1, redline: 7000 });
    this.port.onmessage = (e) => this.setCfg(e.data);
  }
  setCfg(c) {
    this.cfg = c; const n = c.cyl; this.cyls = [];
    for (let i = 0; i < n; i++) {
      // firing offset within the cycle, with layout-specific irregularity
      let off = i / n;
      if (n === 8) off += [0, 0.03, -0.035, 0.02, 0, -0.03, 0.035, -0.02][i] * c.uneven * 2.2;   // cross-plane burble
      else if (n === 10) off += (i % 2 ? 0.0125 : -0.0125);                                         // 90°/54° V10
      else off += (((i * 7919) % 13) / 13 - 0.5) * 0.01 * c.uneven;
      const bank = i % 2;
      const lvl = 1 + (((i * 2971) % 7) / 7 - 0.5) * c.uneven * (n === 8 ? 1.4 : 0.8);
      const f1 = c.f1 * (bank ? 1.04 : 0.97), f2 = c.f2 * (bank ? 0.96 : 1.05), w1 = 6.283185307 * f1 / sampleRate, w2 = 6.283185307 * f2 / sampleRate;
      this.cyls.push({ off: ((off % 1) + 1) % 1, e: 0, prev: 0, lvl, pan: bank ? 0.62 : 0.38, ps: Math.sin(i * 0.17), pc: Math.cos(i * 0.17), s1: 0, c1: 1, s2: 0, c2: 1, r1c: Math.cos(w1), r1s: Math.sin(w1), r2c: Math.cos(w2), r2s: Math.sin(w2) });
    }
    this.norm = 1.6 / Math.sqrt(n);
  }
  process(_, outputs, params) {
    const L = outputs[0][0], R = outputs[0][1] || L, c = this.cfg, dt = 1 / sampleRate, TAU = 6.283185307;
    const rpmT = params.rpm[0], thrT = params.throttle[0];
    if (this.prevThr > 0.6 && thrT < 0.2 && this.boost > 0.45 && c.turbo > 0.1) this.bov = this.boost;   // blow-off
    const lift = thrT < 0.05 && this.rpm > c.redline * 0.42;
    this.prevThr = thrT;
    for (let i = 0; i < L.length; i++) {
      this.rpm += (rpmT - this.rpm) * 0.0015; this.thr += (thrT - this.thr) * 0.004;
      const rn = this.rpm / c.redline, thr = this.thr;
      this.phase += this.rpm / 120 * dt; if (this.phase >= 1) this.phase -= 1;
      const load = 0.22 + 0.78 * thr;
      const decay = c.decay * (0.7 + rn * 1.6);
      let l = 0, r = 0, env = 0;
      // each pulse is a pair of decaying resonances, stepped by rotation (a few multiplies per sample, no sin/exp)
      if ((i & 31) === 0) { this.dk = Math.exp(-decay * dt * 1); }
      const dk = this.dk, b2 = c.bright * (0.25 + 0.75 * thr) * (0.5 + rn) * 0.8;
      for (let k = 0; k < this.cyls.length; k++) {
        const cy = this.cyls[k]; let p = this.phase + cy.off; if (p >= 1) p -= 1;
        if (p < cy.prev) { cy.e = cy.lvl * (0.86 + Math.random() * 0.28); cy.s1 = cy.ps; cy.c1 = cy.pc; cy.s2 = 0; cy.c2 = 1; }
        cy.prev = p;
        if (cy.e < 1e-4) continue;
        const e = cy.e; cy.e = e * dk;
        const s = e * (cy.s1 + b2 * cy.s2);
        let t1 = cy.s1 * cy.r1c + cy.c1 * cy.r1s; cy.c1 = cy.c1 * cy.r1c - cy.s1 * cy.r1s; cy.s1 = t1;
        t1 = cy.s2 * cy.r2c + cy.c2 * cy.r2s; cy.c2 = cy.c2 * cy.r2c - cy.s2 * cy.r2s; cy.s2 = t1;
        l += s * (1 - cy.pan); r += s * cy.pan; env += e;
      }
      // intake / exhaust rasp: noise gated by the firing pulses
      this.rs ^= this.rs << 13; this.rs ^= this.rs >>> 17; this.rs ^= this.rs << 5; const white = (this.rs | 0) / 2147483648;   // xorshift noise: cheaper than Math.random this.nz += (white - this.nz) * 0.35;
      const rasp = this.nz * env * c.rasp * (0.15 + thr) * (0.3 + rn) * 0.55;
      // overrun pops and crackles
      if (lift && c.pops > 0 && Math.random() < c.pops * 0.00018 * (0.4 + rn)) { this.popT = 0; this.popA = 0.5 + Math.random() * 0.9; }
      this.popT += dt; const pop = this.popA * Math.exp(-this.popT * 130) * (Math.random() * 2 - 1) * 1.6 * c.pops;
      // turbo whistle + blow-off
      this.boost += ((thr * Math.min(1, rn * 1.9)) - this.boost) * 0.00006;
      // spool: a soft breath of air that rises with boost (no pure tone: a sine up at 3-10 kHz whined through phone speakers)
      this.sp += (white - this.sp) * (0.05 + this.boost * 0.1);
      const whistle = this.sp * this.boost * this.boost * c.turbo * 0.06;
      this.bov *= 0.99985; const bov = this.bov > 0.02 ? white * this.bov * c.turbo * 0.22 * (0.6 + 0.4 * Math.sin(TAU * 38 * this.popT)) : 0; if (this.bov > 0.02) this.bov -= dt * 2.2;
      const amp = this.norm * load * (0.55 + 0.6 * rn) * c.gain;
      // tone: off-throttle is duller, full throttle opens up
      const a = Math.min(0.95, 0.06 + 0.22 * thr + 0.3 * rn * (0.4 + 0.6 * thr) + c.bright * 0.12);
      for (let ch = 0; ch < 2; ch++) {
        let x = (ch ? r : l) * 2 * amp + (rasp + pop) * c.gain + whistle + bov;
        this.lp[ch] += (x - this.lp[ch]) * a; this.lp2[ch] += (this.lp[ch] - this.lp2[ch]) * Math.min(0.98, a * 1.8);
        x = this.lp2[ch];
        const y = x - this.hpx[ch] + 0.996 * this.hp[ch]; this.hpx[ch] = x; this.hp[ch] = y;   // DC / sub-rumble blocker
        { let u = y * 1.7; u = u > 3 ? 3 : u < -3 ? -3 : u; x = u * (27 + u * u) / (27 + 9 * u * u) * 0.62; }   // tanh, rational approximation
        (ch ? R : L)[i] = x;
      }
    }
    // self-heal: if the filter states ever go bad, start them again instead of staying broken
    if (!(Math.abs(this.lp[0] + this.lp2[0] + this.hp[0] + this.lp[1] + this.lp2[1] + this.hp[1]) < 1e4)) { this.lp = [0, 0]; this.lp2 = [0, 0]; this.hp = [0, 0]; this.hpx = [0, 0]; this.sp = 0; this.nz = 0; this.popA = 0; this.bov = 0; for (const cy of this.cyls) { cy.e = 0; cy.s1 = cy.s2 = 0; cy.c1 = cy.c2 = 1; } }
    return true;
  }
}
registerProcessor('engine', EngineProcessor);

// Safety guard in front of the speakers: a broken sample (NaN / infinity, from any glitch anywhere upstream) is
// replaced by silence and the level is hard-limited, so one bad moment can never lock the whole sound up or blast
// a whine. It tells the game when it had to step in.
class GuardProcessor extends AudioWorkletProcessor {
  constructor() { super(); this.bad = 0; this.told = 0; }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0]; let bad = 0;
    for (let ch = 0; ch < out.length; ch++) {
      const o = out[ch], x = inp[ch] || inp[0];
      if (!x) { o.fill(0); continue; }
      for (let i = 0; i < o.length; i++) { const v = x[i]; if (v !== v || v > 1e4 || v < -1e4) { o[i] = 0; bad++; } else o[i] = v > 1.5 ? 1.5 : v < -1.5 ? -1.5 : v; }
    }
    if (bad) { this.bad += bad; if (currentTime - this.told > 1) { this.told = currentTime; this.port.postMessage(this.bad); } }
    return true;
  }
}
registerProcessor('guard', GuardProcessor);
