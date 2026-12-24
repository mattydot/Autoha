// Recorded voices. Every scripted line (story scenes and radio) was spoken ahead of time by a neural voice
// model with a fixed voice profile per character (see tools/voices/profiles.json and make_voices.py) and
// ships as a small Opus clip in assets/voice/. A line is found by its speaker's voice id and its text as
// written in the script (before {name} is filled in). Lines without a clip fall back to the device's
// text-to-speech.
import { VOICE_KEYS } from './voice-index.js';

export function voiceKey(vid, raw) {
  let h = 5381; const s = vid + '|' + raw;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
export const hasClip = (vid, raw) => !!vid && !!raw && VOICE_KEYS.has(voiceKey(vid, raw));

export class VoiceBank {
  constructor(audio) { this.a = audio; this.cache = new Map(); this.src = null; this.out = null; }
  _out() {
    if (this.out) return this.out;
    const c = this.a.ctx, g = c.createGain(); g.gain.value = 1.1;
    // a touch of warmth: phone speakers make dry voices sound thin
    const lo = c.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 220; lo.gain.value = 2;
    g.connect(lo).connect(this.a.master); return (this.out = g);
  }
  async _buf(key) {
    if (this.cache.has(key)) return this.cache.get(key);
    const p = fetch(`assets/voice/${key}.ogg`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => this.a.ctx.decodeAudioData(b));
    this.cache.set(key, p); if (this.cache.size > 60) this.cache.delete(this.cache.keys().next().value);
    p.catch(() => this.cache.delete(key)); return p;
  }
  /** fetch a clip ahead of time (the next line of a scene) */
  preload(vid, raw) { if (this.a.ready && hasClip(vid, raw)) this._buf(voiceKey(vid, raw)).catch(() => {}); }
  /** play a line; resolves true when it has finished, false if there is no clip (or it could not play) */
  async play(vid, raw) {
    this.stop(); if (!this.a.ready || !hasClip(vid, raw)) return false;
    const tok = {}; this.tok = tok;
    let buf; try { buf = await this._buf(voiceKey(vid, raw)); } catch { return false; }
    if (this.tok !== tok) return true;
    const c = this.a.ctx, s = c.createBufferSource(); s.buffer = buf; s.connect(this._out()); this.src = s;
    return new Promise((res) => { s.onended = () => { if (this.src === s) this.src = null; res(true); }; s.start(); });
  }
  stop() { this.tok = null; if (this.src) { try { this.src.onended = null; this.src.stop(); } catch { /* already stopped */ } this.src = null; } }
}
