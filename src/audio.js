// Audio graph: engine worklet, wind/road/rain beds, one-shot effects.
import { Radio } from './radio.js';
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export class GameAudio {
  constructor() { this.ready = false; this.vol = { master: 0.8, music: 0.7, engine: 0.8, sfx: 0.8 }; }

  async init() {
    if (this.ready || this._starting) return; this._starting = true;
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: matchMedia('(pointer: coarse)').matches ? 0.06 : 'interactive' });   // phones get a ~60 ms buffer: a busy frame can't make the sound crackle, and the engine still answers the throttle quickly
    // if the phone takes the sound away (a call, a notification, Bluetooth, another app) ask for it back at once,
    // and again on the next touch: before, the audio could stay dead until the game was restarted
    ctx.onstatechange = () => { if (ctx.state !== 'running' && ctx.state !== 'closed' && !this._hidden) setTimeout(() => this.resume(), 300); };
    for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, () => this.resume(), { passive: true });
    let guardOk = false;
    try { await ctx.audioWorklet.addModule(new URL('./engine-worklet.js', import.meta.url)); guardOk = true; } catch (e) { console.warn('audio worklet unavailable', e); }
    this._worklet = guardOk;
    // every channel reaches the speakers through a guard (see engine-worklet.js): a glitch silences one sample, not the game
    this.guard = (node, name) => { if (!guardOk) return node; const g = new AudioWorkletNode(ctx, 'guard', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }); g.port.onmessage = (e) => this._guardHit(name, e.data); node.connect(g); return g; };
    // every filter is remembered: if a glitch ever leaves one stuck on bad values, heal() resets them all
    this._filters = []; { const mk = ctx.createBiquadFilter.bind(ctx); ctx.createBiquadFilter = () => { const f = mk(); this._filters.push(new WeakRef(f)); return f; }; }
    this.master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15;
    this.guard(this.master, 'master').connect(limiter).connect(ctx.destination);
    this.musicGain = ctx.createGain(); this.engineGain = ctx.createGain(); this.sfxGain = ctx.createGain();
    // a gentle shelf takes the edge off everything above 5 kHz, where small speakers get shrill
    this.tame = ctx.createBiquadFilter(); this.tame.type = 'highshelf'; this.tame.frequency.value = 5000; this.tame.gain.value = -6; this.guard(this.tame, 'fx').connect(this.master);
    for (const g of [this.engineGain, this.sfxGain]) g.connect(this.tame);
    // the radio through a filter that a tunnel closes down, plus the crackle of a weak signal
    this.radioLp = ctx.createBiquadFilter(); this.radioLp.type = 'lowpass'; this.radioLp.frequency.value = 20000; this.musicSoft = ctx.createBiquadFilter(); this.musicSoft.type = 'highshelf'; this.musicSoft.frequency.value = 6000; this.musicSoft.gain.value = -5;   // takes the whistle out of bright synth leads on phone speakers
    this.guard(this.musicGain.connect(this.musicSoft).connect(this.radioLp), 'music').connect(this.master);
    // tunnel and bridge echo: two short delays feeding back, dull and wide
    this.echo = ctx.createGain(); this.echo.gain.value = 0; const eLp = ctx.createBiquadFilter(); eLp.type = 'lowpass'; eLp.frequency.value = 2400;
    const dA = ctx.createDelay(1), dB = ctx.createDelay(1), fb = this._echoFb = ctx.createGain(); dA.delayTime.value = 0.083; dB.delayTime.value = 0.137; fb.gain.value = 0.42;
    this.echoIn = ctx.createGain(); this.echoIn.connect(eLp); eLp.connect(dA); eLp.connect(dB); dA.connect(fb); dB.connect(fb); fb.connect(eLp); dA.connect(this.echo); dB.connect(this.echo); this.guard(this.echo, 'echo').connect(this.master);

    // shared noise buffer
    const len = ctx.sampleRate * 3, buf = this.noise = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // engine
    try {
      if (!this._worklet) throw new Error('no worklet');   // loaded once, at the top of init()
      this.engine = new AudioWorkletNode(ctx, 'engine', { numberOfInputs: 0, outputChannelCount: [2] });
      // a touch of cabin resonance + exhaust body
      const body = ctx.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 180; body.Q.value = 0.8; body.gain.value = 4;
      const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 7500;
      this.engineLevel = ctx.createGain(); this.engineLevel.gain.value = 0;
      this.engine.connect(body).connect(top).connect(this.engineLevel).connect(this.engineGain); this.engineLevel.connect(this.echoIn);
    } catch (e) { console.warn('Engine worklet unavailable', e); }

    // looping beds
    const bed = (type, freq, q) => { const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(this.sfxGain); src.start(0, Math.random() * 2); return { f, g }; };
    this.wind = bed('bandpass', 500, 0.5); this.road = bed('lowpass', 220, 0.7); this.rain = bed('highpass', 2400, 0.3); this.scrape = bed('bandpass', 2600, 1.5);
    // tyre screech: narrow band noise, wobbling in pitch
    this.screech = bed('bandpass', 1300, 2.2); const wob = ctx.createOscillator(), wg = ctx.createGain(); wob.frequency.value = 7; wg.gain.value = 140; wob.connect(wg).connect(this.screech.f.frequency); wob.start();
    const sq = ctx.createBiquadFilter(); sq.type = 'peaking'; sq.frequency.value = 2200; sq.Q.value = 1.5; sq.gain.value = 2; this.screech.g.disconnect(); this.screech.g.connect(sq).connect(this.sfxGain);
    // drift: a lower, steadier howl than a lock-up screech, its pitch and level following the slip angle
    this.slide = bed('bandpass', 800, 1.8); { const w2 = ctx.createOscillator(), g2 = ctx.createGain(); w2.frequency.value = 4.3; g2.gain.value = 60; w2.connect(g2).connect(this.slide.f.frequency); w2.start(); }
    { const hum = ctx.createBiquadFilter(); hum.type = 'peaking'; hum.frequency.value = 1500; hum.Q.value = 1.5; hum.gain.value = 3; this.slide.g.disconnect(); this.slide.g.connect(hum).connect(this.sfxGain); }
    // town centres: a crowd's babble (two voice bands, chopped at a syllable rhythm) and distant traffic rumble
    this.city = ctx.createGain(); this.city.gain.value = 0; this.city.connect(this.sfxGain);
    for (const [f, q, rate, depth] of [[650, 2.2, 3.1, 0.55], [1500, 3, 4.7, 0.6], [2600, 4, 6.3, 0.5]]) {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const am = ctx.createGain(); am.gain.value = 1 - depth; const lfo = ctx.createOscillator(); lfo.frequency.value = rate; const lg = ctx.createGain(); lg.gain.value = depth; lfo.connect(lg).connect(am.gain);
      const lv = ctx.createGain(); lv.gain.value = f < 1000 ? 0.5 : 0.32; src.connect(bp).connect(am).connect(lv).connect(this.city); src.start(0, Math.random() * 2); lfo.start(); }
    this.rumble = bed('lowpass', 160, 0.8);
    // police helicopter: low rotor noise chopped by a ~13 Hz blade rhythm
    this.heli = bed('lowpass', 260, 0.9); { const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 13; lg.gain.value = 0.5; const am = ctx.createGain(); am.gain.value = 0.5;
      this.heli.g.disconnect(); this.heli.g.connect(am).connect(this.sfxGain); lfo.connect(lg).connect(am.gain); lfo.start(); }
    // Martinshorn: two horns alternating between 440 and 585 Hz
    this.sirenOut = ctx.createGain(); this.sirenOut.gain.value = 0; this.sirenPan = ctx.createStereoPanner();
    const sirenLp = ctx.createBiquadFilter(); sirenLp.type = 'lowpass'; sirenLp.frequency.value = 2600;
    this.sirenOsc = [];
    for (const [mul, type] of [[1, 'sawtooth'], [1.003, 'square']]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = 512 * mul;
      const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 1 / 1.3; const lg = ctx.createGain(); lg.gain.value = 72 * mul; lfo.connect(lg).connect(o.frequency);
      const og = ctx.createGain(); og.gain.value = type === 'square' ? 0.25 : 0.5; o.connect(og).connect(sirenLp); o.start(); lfo.start(); this.sirenOsc.push(o); }
    sirenLp.connect(this.sirenOut).connect(this.sirenPan).connect(this.sfxGain);

    this.radio = new Radio(ctx, this.musicGain);
    this.ready = true; this.applyVolumes();
  }
  // a guard had to step in. Once is a blip; if it keeps happening something is stuck holding bad values (a filter,
  // the echo loop): reset every filter and flush the echo, so the sound comes back by itself within a second
  _guardHit(name, n) {
    const now = performance.now(); console.warn('audio guard stepped in:', name, n);
    if (this._lastHit && now - this._lastHit < 1600 && !(now - (this._healAt || 0) < 2500)) this.heal();
    this._lastHit = now;
  }
  heal() {
    this._healAt = performance.now();
    this._filters = this._filters.filter((r) => { const f = r.deref(); if (!f) return false; const t = f.type; f.type = t === 'lowpass' ? 'highpass' : 'lowpass'; f.type = t; return true; });
    const fb = this._echoFb; if (fb) { const g = fb.gain.value; fb.gain.cancelScheduledValues(0); fb.gain.value = 0; setTimeout(() => { fb.gain.value = g; }, 400); }
    console.warn('audio healed');
  }
  resume() { if (this.ctx && this.ctx.state !== 'running' && !this._hidden) this.ctx.resume(); }
  /** tab or app in the background: silence everything (engine, radio, your own files); back in front: carry on */
  setHidden(h) {
    this._hidden = h; if (!this.ctx) return;
    const el = this.radio?.el;
    if (h) { this._elWasPlaying = !!(el && !el.paused); if (this._elWasPlaying) el.pause(); this.ctx.suspend(); }
    else { this.ctx.resume(); if (this._elWasPlaying) el.play().catch(() => {}); this._elWasPlaying = false; }
  }
  applyVolumes() {
    if (!this.ready) return; const v = this.vol, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(v.master, t, 0.05); this.musicGain.gain.setTargetAtTime(v.music * 1.25, t, 0.05);
    this.engineGain.gain.setTargetAtTime(v.engine, t, 0.05); this.sfxGain.gain.setTargetAtTime(v.sfx, t, 0.05);
  }
  setEngine(spec) { if (this.engine) this.engine.port.postMessage({ ...spec.sound, redline: spec.redline }); }

  // called every frame
  update(st) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    if (!Number.isFinite(st.rpm) || !Number.isFinite(st.throttle) || !Number.isFinite(st.speed)) return;   // a bad frame must never stop the game loop
    if (this.engine) {
      this.engine.parameters.get('rpm').setTargetAtTime(st.rpm, t, 0.03);
      this.engine.parameters.get('throttle').setTargetAtTime(st.throttle, t, 0.03);
      this.engineLevel.gain.setTargetAtTime(st.engineOn ? (st.interior ? 0.55 : 0.72) : 0, t, 0.08);
    }
    const v = st.speed, k = st.bedsOn ? 1 : 0;
    this.wind.g.gain.setTargetAtTime(k * Math.min(0.6, Math.pow(v / 70, 2) * 0.45), t, 0.1); this.wind.f.frequency.setTargetAtTime(350 + v * 13, t, 0.1);   // the wind roars early: speed should sound fast
    this.road.g.gain.setTargetAtTime(k * Math.min(0.5, v / 90 * 0.4) * (1 + st.wet * 0.5), t, 0.1); this.road.f.frequency.setTargetAtTime(140 + v * 3 + st.wet * 500, t, 0.1);
    this.rain.g.gain.setTargetAtTime(st.rain * 0.3 * (st.bedsOn ? 1 : 0.5), t, 0.3);
    this.scrape.g.gain.setTargetAtTime(k * st.scrape * 0.55, t, 0.03);
    this.screech.g.gain.setTargetAtTime(k * (st.skid || 0) * 0.32, t, 0.04); this.screech.f.frequency.setTargetAtTime(Math.min(1700, 1100 + v * 6), t, 0.1);   // capped: higher up a narrow squeal turns into a whistle
    this.heli.g.gain.setTargetAtTime((st.heli || 0) * 0.9, t, 0.3);
    const sl = clamp01(((st.slip || 0) - 7) / 28) * clamp01((v - 4) / 10);
    this.slide.g.gain.setTargetAtTime(k * sl * (0.22 + 0.12 * (st.throttle || 0)), t, 0.05); this.slide.f.frequency.setTargetAtTime(Math.min(1500, 650 + (st.slip || 0) * 6 + v * 4), t, 0.08);
    const cy = k * (st.city || 0), busy = 1 - 0.6 * (st.night || 0);
    this.city.gain.setTargetAtTime(cy * 0.16 * busy * (1 - clamp01(v / 40) * 0.4), t, 0.6); this.rumble.g.gain.setTargetAtTime(cy * 0.12 * busy, t, 0.6);
    if (cy > 0.3 && Math.random() < 0.0018 * busy) this._honk();   // somebody in the next street leans on the horn
    // tunnels and bridges: the engine echoes off the walls; in a tunnel the radio fades to a crackle
    const tun = st.tunnel || 0; this.echo.gain.setTargetAtTime(Math.min(1, tun) * 0.55 + (st.bridge || 0) * 0.3, t, 0.12);
    this.radioLp.frequency.setTargetAtTime(tun > 0.5 ? 1800 : 20000, t, 0.25);
    if (!this.crackle) { const C = this.ctx, src = C.createBufferSource(); src.buffer = this.noise; src.loop = true; const hp = C.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2500; this.crackle = C.createGain(); this.crackle.gain.value = 0; src.connect(hp).connect(this.crackle).connect(this.musicGain); src.start(); }
    this.crackle.gain.setTargetAtTime(tun > 0.5 && this.radio?.station >= 0 ? (Math.random() < 0.3 ? 0.06 + Math.random() * 0.12 : 0.012) : 0, t, 0.02);
    const sr = st.siren || { level: 0, pan: 0, cents: 0 };
    this.sirenOut.gain.setTargetAtTime(sr.level * 0.22, t, 0.15); this.sirenPan.pan.setTargetAtTime(sr.pan, t, 0.1);
    for (const o of this.sirenOsc) o.detune.setTargetAtTime(sr.cents, t, 0.2);
  }

  _burst({ dur = 0.3, type = 'lowpass', f0 = 800, f1 = 200, q = 0.7, gain = 0.5, pan = 0, delay = 0, attack = 0.005 }) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    src.connect(f).connect(g).connect(p).connect(this.sfxGain); src.start(t, Math.random() * 2, dur + 0.1);
  }
  _tone(freq, dur, type = 'sine', gain = 0.2, f1) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.sfxGain); o.start(t); o.stop(t + dur + 0.02);
  }
  whoosh(pan, strength) { this._burst({ dur: 0.38, type: 'bandpass', f0: 1500 + strength * 900, f1: 260, q: 0.9, gain: 0.22 + 0.4 * strength, pan, attack: 0.07 }); }
  crash(strength) { this._burst({ dur: 0.9, f0: 3200, f1: 120, gain: 0.5 + strength * 0.5 }); this._tone(110, 0.45, 'sine', 0.7, 32); this._burst({ dur: 0.5, type: 'highpass', f0: 4000, f1: 6000, gain: 0.3 * strength, delay: 0.06 }); }
  pop(loud) { this._burst({ dur: 0.07, type: 'bandpass', f0: 900, f1: 300, q: 0.8, gain: 0.35 * loud, pan: (Math.random() - 0.5) * 0.4, attack: 0.002 }); this._tone(60 + Math.random() * 40, 0.06, 'sine', 0.25 * loud, 30); }
  impact(strength) { this._burst({ dur: 0.35 + strength * 0.4, f0: 1800, f1: 90, gain: 0.3 + strength * 0.5 }); this._tone(70 + Math.random() * 30, 0.3, 'sine', 0.4 * strength, 30);
    this._burst({ dur: 0.25, type: 'bandpass', f0: 3800, f1: 2500, q: 3, gain: 0.15 * strength, delay: 0.02 }); }
  glass() { for (let i = 0; i < 6; i++) this._burst({ dur: 0.12, type: 'highpass', f0: 5000 + Math.random() * 3000, f1: 7000, gain: 0.08, delay: i * 0.025 + Math.random() * 0.02, pan: Math.random() - 0.5 }); }
  busted() { this._tone(330, 0.6, 'triangle', 0.12); setTimeout(() => this._tone(440, 0.6, 'triangle', 0.12), 650); }
  thunder(delay) { this._burst({ dur: 3.8, f0: 500, f1: 45, gain: 0.85, delay, attack: 0.05, pan: Math.random() - 0.5 }); this._burst({ dur: 1.2, f0: 2200, f1: 300, gain: 0.3, delay, attack: 0.01 }); }
  blitz() { this._tone(700, 0.06, 'sine', 0.08); this._burst({ dur: 0.12, type: 'highpass', f0: 5000, f1: 3000, gain: 0.3 }); }
  _honk() { const ctx = this.ctx, t = ctx.currentTime, g = ctx.createGain(), p = ctx.createStereoPanner(), lp = ctx.createBiquadFilter(); lp.frequency.value = 900; p.pan.value = Math.random() * 1.6 - 0.8;
    const d = 0.18 + Math.random() * 0.35, n = Math.random() < 0.4 ? 2 : 1; g.gain.value = 0; for (let k = 0; k < n; k++) { const t0 = t + k * (d + 0.12); g.gain.setTargetAtTime(0.035, t0, 0.01); g.gain.setTargetAtTime(0, t0 + d, 0.02); }
    for (const f of [380 + Math.random() * 60, 470 + Math.random() * 60]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + n * (d + 0.12) + 0.2); }
    g.connect(lp).connect(p).connect(this.sfxGain); }
  /** people: a gasp, the murmur of a crowd, a goal */
  gasp() { for (let i = 0; i < 5; i++) this._burst({ dur: 0.45 + Math.random() * 0.3, type: 'bandpass', f0: 700 + Math.random() * 500, f1: 420, q: 5, gain: 0.1, delay: 0.25 + Math.random() * 0.25, pan: Math.random() * 1.4 - 0.7, attack: 0.09 }); }
  crowd(loud) { for (let i = 0; i < 3; i++) this._burst({ dur: 1.5, type: 'bandpass', f0: 320 + Math.random() * 420, f1: 300 + Math.random() * 300, q: 2.4, gain: 0.075 * loud, delay: Math.random() * 0.5, pan: Math.random() * 1.2 - 0.6, attack: 0.5 }); }
  cheer(loud) { for (let i = 0; i < 12; i++) this._burst({ dur: 2.2 + Math.random() * 2, type: 'bandpass', f0: 650 + Math.random() * 500, f1: 480 + Math.random() * 300, q: 3, gain: 0.13 * loud, delay: i * 0.05 + Math.random() * 0.3, pan: Math.random() * 1.6 - 0.8, attack: 0.25 }); }
  /** the double clang of a tram bell */
  /** a club heard through its wall: only the bass gets out */
  clubBeat(loud, off, step) { if (!off) { this._tone(118, 0.2, 'sine', 0.34 * loud, 46); this._burst({ dur: 0.07, type: 'lowpass', f0: 420, f1: 160, gain: 0.07 * loud }); } else this._tone([55, 55, 65.4, 49][(step >> 2) % 4] * 2, 0.17, 'triangle', 0.13 * loud, [55, 55, 65.4, 49][(step >> 2) % 4] * 1.9); }
  tramBell() { for (const d of [0, 0.24]) setTimeout(() => { this._tone(1180, 0.32, 'sine', 0.05); this._tone(1770, 0.2, 'sine', 0.022); }, d * 1000); }
  click() { this._tone(520, 0.045, 'sine', 0.1); }   // soft and low: a high triangle blip was shrill on phones
  /** the phone on the dashboard: a soft two-note ring until somebody picks up */
  phoneRing(on) { clearInterval(this._ph); this._ph = 0; if (!on) return; const r = () => { for (const [d, f] of [[0, 784], [0.13, 988], [0.42, 784], [0.55, 988]]) setTimeout(() => this._ph && this._tone(f, 0.11, 'sine', 0.07), d * 1000); }; this._ph = setInterval(r, 1700); r(); }
  alarmBell() { for (let i = 0; i < 26; i++) setTimeout(() => this._tone(i % 2 ? 1320 : 1240, 0.1, 'triangle', 0.035), i * 130); }
  thud() { this._tone(92, 0.12, 'sine', 0.22); }
  bonus() { this._tone(494, 0.1, 'sine', 0.16); setTimeout(() => this._tone(659, 0.16, 'sine', 0.16), 70); }
  tuning() { this._burst({ dur: 0.18, type: 'bandpass', f0: 3000, f1: 800, q: 4, gain: 0.12 }); }
  horn(on) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime;
    if (on && !this._horn) { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.02); const os = [420, 505].map((f) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(g); o.start(); return o; });
      const lp = ctx.createBiquadFilter(); lp.frequency.value = 2400; g.connect(lp).connect(this.sfxGain); this._horn = { g, os }; }
    else if (!on && this._horn) { const h = this._horn; this._horn = null; h.g.gain.setTargetAtTime(0, t, 0.02); for (const o of h.os) o.stop(t + 0.2); }
  }
}
