// Cutscenes for the story: a drawn backdrop that slowly pans, the characters' portraits, subtitles typed
// out line by line, spoken by a synthetic voice per character (the phone's text-to-speech in the app,
// the browser's speech in the web version) over a music bed that fits the mood.
//
// A scene is a list of shots:
//   { title: 'CHAPTER 1', sub: 'Hamburg Nights', bg: 'docks', mood: 'night' }      a title card
//   { bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [['jo', 'Text', 'smile'], ...] }
// {name} in a line is the player's name. Tap: finish the line, then the next one. SKIP ends the scene.
import { avatarSVG } from './avatar.js';
import { sceneSVG } from './scenes.js';
import { VoiceBank } from './voicebank.js';

const native = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.TextToSpeech : null);
const FEMALE = /female|zira|susan|hazel|samantha|karen|moira|tessa|serena|victoria|fiona|kate|libby|sonia|aria|jenny|emma|amy|joanna|salli/i;
const MALE = /\bmale|david|george|daniel|alex|fred|ryan|guy|thomas|oliver|arthur|mark|james|brian|matthew/i;

export class Voice {
  constructor(audio) { this.bank = audio ? new VoiceBank(audio) : null; this.web = !native() && 'speechSynthesis' in window; this.nativeVoices = null; this.cur = null; }
  async init() {
    const T = native();
    if (T && !this.nativeVoices) { try { const r = await T.getSupportedVoices(); this.nativeVoices = (r.voices || []).map((v, i) => ({ ...v, i })).filter((v) => /^en/i.test(v.lang)); } catch { this.nativeVoices = []; } }
  }
  // pick a voice for a character: by gender where the names tell, then spread by a number so characters differ
  _webVoice(v) {
    const all = speechSynthesis.getVoices().filter((x) => /^en/i.test(x.lang)); if (!all.length) return null;
    const want = v.g === 'f' ? FEMALE : v.g === 'm' ? MALE : null, pool = want ? all.filter((x) => want.test(x.name) && !(v.g === 'm' && FEMALE.test(x.name))) : all;
    const list = pool.length ? pool : all; return list[(v.k || 0) % list.length];
  }
  /** speak a line; resolves when it ends (or straight away if speech is off or missing) */
  say(text, v, on) {
    this.stop(); if (!on) return Promise.resolve(false);
    // a recorded clip when there is one; resolves like speech does
    if (this.bank && v.vid && v.raw) return this.bank.play(v.vid, v.raw).then((ok) => ok || this._tts(text, v));
    return this._tts(text, v);
  }
  _tts(text, v) {
    const T = native();
    if (T) {
      const opts = { text, lang: 'en-GB', rate: v.rate || 1, pitch: v.pitch || 1, volume: 1, category: 'playback' };
      if (this.nativeVoices?.length) { const nv = this.nativeVoices[(v.k || 0) % this.nativeVoices.length]; if (nv) opts.voice = nv.i; }
      return T.speak(opts).then(() => true, () => false);
    }
    if (!this.web) return Promise.resolve(false);
    return new Promise((res) => {
      try {
        const u = new SpeechSynthesisUtterance(text), vv = this._webVoice(v); if (vv) { u.voice = vv; u.lang = vv.lang; } else u.lang = 'en-GB';
        u.rate = v.rate || 1; u.pitch = v.pitch || 1; let done = false; const fin = (ok) => { if (!done) { done = true; res(ok); } };
        u.onend = () => fin(true); u.onerror = () => fin(false); this.cur = u; speechSynthesis.speak(u);
        setTimeout(() => fin(false), 2500 + text.length * 120);   // some browsers never fire onend
      } catch { res(false); }
    });
  }
  stop() { this.bank?.stop(); const T = native(); if (T) T.stop().catch(() => {}); else if (this.web) speechSynthesis.cancel(); }
}

// the music bed under a scene: a pad chord through a slowly moving filter, an ambience, and a pulse for tense moods
const MOODS = {
  night: { notes: [45, 52, 59, 60, 64], cut: 900, pulse: 0, noise: 0.025 },
  warm: { notes: [48, 55, 59, 64, 67], cut: 1300, pulse: 0, noise: 0.012 },
  tense: { notes: [38, 45, 50, 51], cut: 700, pulse: 1.0, noise: 0.02 },
  boss: { notes: [25, 37, 44, 49, 50], cut: 520, pulse: 1.15, noise: 0.03 },
  win: { notes: [48, 55, 60, 64, 67, 71], cut: 1800, pulse: 0, noise: 0.01 },
};
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
class Bed {
  constructor(audio) { this.a = audio; this.layer = null; this.noiseBuf = null; this.timer = 0; }
  get ok() { return !!(this.a?.ready && this.a.ctx); }
  _noise() { const c = this.a.ctx; if (this.noiseBuf) return this.noiseBuf; const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (this.noiseBuf = b); }
  mood(name) {
    if (!this.ok || this.cur === name) return; this.cur = name; this._fade();
    const c = this.a.ctx, m = MOODS[name] || MOODS.night, t = c.currentTime, out = c.createGain(); out.gain.value = 0; out.gain.linearRampToValueAtTime(0.5, t + 1.6); out.connect(this.a.master);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = m.cut; lp.Q.value = 2; lp.connect(out);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.08; lg.gain.value = m.cut * 0.4; lfo.connect(lg).connect(lp.frequency); lfo.start();
    const nodes = [lfo];
    for (const n of m.notes) for (const det of [-7, 7]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det; g.gain.value = 0.035; o.connect(g).connect(lp); o.start(); nodes.push(o); }
    const ns = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); ns.buffer = this._noise(); ns.loop = true; nf.type = 'bandpass'; nf.frequency.value = 320; nf.Q.value = 0.7; ng.gain.value = m.noise * 4; ns.connect(nf).connect(ng).connect(out); ns.start(); nodes.push(ns);
    this.layer = { out, nodes };
    clearInterval(this.timer); this.next = c.currentTime + 0.3;
    if (m.pulse) this.timer = setInterval(() => { while (this.next < c.currentTime + 0.25) { this._thump(this.next, out); this.next += 1 / m.pulse; } }, 90);
  }
  _thump(at, out) { const c = this.a.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(90, at); o.frequency.exponentialRampToValueAtTime(40, at + 0.25); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.9, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35); o.connect(g).connect(out); o.start(at); o.stop(at + 0.4); }
  whoosh(big) {
    if (!this.ok) return; const c = this.a.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this._noise(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(big ? 4000 : 2400, t + 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? 0.5 : 0.25, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); s.connect(f).connect(g).connect(this.a.master); s.start(t); s.stop(t + 0.8);
    if (big) this._thump(t + 0.4, this.a.master);
  }
  _fade() { if (!this.layer) return; const { out, nodes } = this.layer, t = this.a.ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.3); setTimeout(() => { for (const n of nodes) try { n.stop(); } catch { /* stopped */ } out.disconnect(); }, 1500); this.layer = null; }
  stop() { clearInterval(this.timer); this.cur = null; if (this.ok) this._fade(); }
}

export class Cutscene {
  /** cast: id → { name, look, opts, voice: { g, pitch, rate, k }, col }; you() returns the player's entry */
  constructor({ audio, cast, you, voiceOn, duck }) {
    this.cast = cast; this.you = you; this.voiceOn = voiceOn; this.duck = duck || (() => {});
    this.voice = new Voice(audio); this.bed = new Bed(audio); this.on = false;
    const el = this.el = document.createElement('div'); el.id = 'cut'; el.className = 'cut hidden'; el.setAttribute('data-noi18n', '');
    el.innerHTML = `<div class="cut-bg"></div><div class="cut-vig"></div><div class="cut-actor l"></div><div class="cut-actor r"></div>
      <div class="cut-bar top"><span class="cut-ch"></span></div><div class="cut-bar bot"></div>
      <div class="cut-title"><small></small><b></b><span></span></div>
      <div class="cut-sub"><i class="cut-who"></i><p class="cut-text"></p><span class="cut-next">▶</span></div>
      <button class="cut-skip">SKIP ›</button>`;
    document.body.appendChild(el);
    this.$ = (c) => el.querySelector(c);
    el.addEventListener('pointerdown', (e) => { if (e.target.closest('.cut-skip')) return; e.preventDefault(); this._tap(); });
    this.$('.cut-skip').addEventListener('click', (e) => { e.stopPropagation(); this._end(); });
  }
  who(id) { return id === 'you' ? this.you() : this.cast[id]; }
  /** play a list of shots; resolves when it ends or is skipped */
  play(shots, chapter = '') {
    if (!shots?.length) return Promise.resolve();
    this.shots = shots; this.i = -1; this.on = true; this.chapter = chapter;
    this.el.classList.remove('hidden'); this.el.classList.add('in'); this.duck(true); this.voice.init();
    return new Promise((res) => { this._res = res; this._next(); });
  }
  _end() {
    if (!this.on) return; this.on = false; clearTimeout(this._t); clearInterval(this._typeT); this.voice.stop(); this.bed.stop(); this.duck(false);
    this.el.classList.add('hidden'); this.el.classList.remove('in', 'card'); const r = this._res; this._res = null; r?.();
  }
  _tap() {
    if (!this.on) return;
    if (this.typing) { this._finishType(); return; }
    this._advance();
  }
  _advance() { clearTimeout(this._t); this.voice.stop(); if (this.shot?.lines && ++this.li < this.shot.lines.length) this._line(); else this._next(); }
  _next() {
    clearTimeout(this._t);
    if (++this.i >= this.shots.length) { this._end(); return; }
    const s = this.shot = this.shots[this.i], prev = this.shots[this.i - 1];
    this.bed.mood(s.mood || 'night');
    if (!prev || prev.bg !== s.bg) {
      const bg = this.$('.cut-bg'); bg.innerHTML = sceneSVG(s.bg || 'docks'); bg.className = 'cut-bg kb' + (this.i % 3); void bg.offsetWidth; bg.classList.add('go');
      this.bed.whoosh(!!s.title);
    }
    this.$('.cut-ch').textContent = this.chapter;
    if (s.title) {
      this.el.classList.add('card'); for (const a of ['l', 'r']) this.$('.cut-actor.' + a).className = 'cut-actor ' + a;
      this.$('.cut-title small').textContent = s.kick || ''; this.$('.cut-title b').textContent = s.title; this.$('.cut-title span').textContent = this._fill(s.sub || '');
      this._t = setTimeout(() => this._next(), s.hold || 3200); return;
    }
    this.el.classList.remove('card');
    for (const side of ['l', 'r']) {
      const id = side === 'l' ? s.left : s.right, box = this.$('.cut-actor.' + side);
      if (!id) { box.className = 'cut-actor ' + side; box.innerHTML = ''; box.dataset.id = ''; continue; }
      if (box.dataset.id !== id) { box.dataset.id = id; box.dataset.mood = ''; box.className = 'cut-actor ' + side; void box.offsetWidth; }
      box.classList.add('in');
    }
    this.li = 0; this._line();
  }
  _fill(t) { return t.replace(/\{name\}/g, this.you().name); }
  _paint(side, id, mood) {
    const box = this.$('.cut-actor.' + side), c = this.who(id); if (!c || box.dataset.mood === mood) return;
    box.dataset.mood = mood; box.innerHTML = avatarSVG(c.look, { ...c.opts, mood });
  }
  _line() {
    const s = this.shot, [id, raw, mood] = s.lines[this.li], text = this._fill(raw), c = this.who(id) || { name: id, voice: {} };
    for (const side of ['l', 'r']) {
      const sid = side === 'l' ? s.left : s.right; if (!sid) continue;
      const box = this.$('.cut-actor.' + side); this._paint(side, sid, sid === id ? mood || 'neutral' : box.dataset.mood || 'neutral');
      box.classList.toggle('on', sid === id); box.classList.toggle('dim', sid !== id);
    }
    const who = this.$('.cut-who'); who.textContent = c.name; who.style.setProperty('--c', c.col || '#ffb81c');
    const p = this.$('.cut-text'); p.textContent = ''; this.$('.cut-next').classList.remove('show');
    const box = [...this.el.querySelectorAll('.cut-actor')].find((b) => b.dataset.id === id);
    box?.classList.add('talk'); this.talkBox = box;
    // type the text out while the voice speaks
    let k = 0; this.typing = true; this.full = text; clearInterval(this._typeT);
    this._typeT = setInterval(() => { k += 2; p.textContent = text.slice(0, k); if (k >= text.length) this._finishType(); }, 50);
    const token = {}; this.tok = token; const t0 = performance.now();
    const vid = c.voice?.vid || id;
    { const nx = s.lines[this.li + 1], nc = nx && this.who(nx[0]); if (nx) this.voice.bank?.preload(nc?.voice?.vid || nx[0], nx[1]); }   // fetch the next line now
    this.voice.say(text, { ...c.voice, vid, raw }, this.voiceOn()).then((spoke) => {
      if (this.tok !== token || !this.on) return;
      this.talkBox?.classList.remove('talk');
      const read = spoke ? 700 : Math.max(0, 1400 + text.length * 55 - (performance.now() - t0));
      this._t = setTimeout(() => { if (this.tok === token && this.on && !this.typing) this._advance(); else if (this.tok === token && this.on) this._t = setTimeout(() => this._advance(), 900); }, read);
    });
  }
  _finishType() {
    clearInterval(this._typeT); this.typing = false; this.$('.cut-text').textContent = this.full; this.$('.cut-next').classList.add('show');
    if (!this.voiceOn()) setTimeout(() => this.talkBox?.classList.remove('talk'), 300);
  }
}
