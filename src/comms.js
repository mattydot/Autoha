// Radio comms: a small portrait box at the top of the screen where a character talks to you during a run,
// spoken with their voice. Every mode has a host (Jo on the open road, Kommissar Adler for the police
// modes, Viper leading the convoy, Mika judging the drifts, Heike at the haulage desk, Ole on the pit
// wall); in street races your rival talks too. They react to what happens: near misses, crashes, the
// police, overtakes, the last stretch, wins and losses. Lines are picked at random and never repeat
// back to back; a busy moment drops the less important ones.
import { avatarSVG, HAIRS } from './avatar.js';

// extra people who only talk on the radio
export const RADIO_CAST = {
  heike: { name: 'Heike', role: 'Dispatch · Spedition Nord', col: '#ff6a1a', look: { skin: 1, hair: 6, hairCol: 5, eyes: 2, top: 1, topCol: 7, glasses: 2 }, voice: { g: 'f', pitch: 1.05, rate: 1.02, k: 4 } },
  ole: { name: 'Ole', role: 'Race engineer', col: '#33c4ff', look: { skin: 0, hair: 0, hairCol: 4, eyes: 1, top: 2, topCol: 3, hat: 1, facial: 1 }, opts: { accent: '#33c4ff' }, voice: { g: 'm', pitch: 1.0, rate: 1.08, k: 5 } },
};

const LINES = {
  jo: {
    start: ['Road is yours, {name}. Keep it clean.', 'Engine sounds good tonight. Go and use it.', "Radio check. I'm listening, kid.", "Traffic's light. Make it count."],
    near: ['That was close. Do it again.', 'Ha! Threading the needle.', 'You missed that one by a coat of paint.'],
    combo: ['Look at you go! Keep the chain alive!', "That's the stuff. Don't lift now!", 'The whole garage is watching this!'],
    crash: ['Ow. That one is coming out of your pay.', 'Eyes up, {name}!', 'I just fixed that bumper.'],
    wreck: ['That is a lot of pieces. You alright?', "Okay. We'll tow it home. Again."],
    police: ['Blue lights behind you. Lose them!', "Polizei! Don't stop now.", 'They have your plates. Drive!'],
    escaped: ['Gone. Clean getaway.', "They'll be looking for you tomorrow. Worth it."],
    busted: ["They got you. I'll bring the money for the fine.", 'Busted. Happens to the best of us.'],
    flash: ['Smile for the camera.', 'That photo is going to cost you.'],
    target: ['Target done. Nice work.', "That's the number. Bring it home."],
    record: ['New best! I knew you had it.'],
    final: ['Last stretch! Everything you have!', 'Almost there. Do not lift!'],
    lead: ['You are in front. Stay there.', 'Leading! Now keep it.'],
    lost: ['He got past. Get him back!', 'Come on, you can take him!'],
    win: ['YES! That is how you do it!', 'Winner! Drinks are on Jo tonight.'],
    lose: ['Next time. Learn from it.', 'Not tonight. We go again.'],
  },
  adler: {
    start: ['All units: we have speeders on the Autobahn. Go get them.', 'Dispatch to you, {name}. Your sector is quiet. For now.', 'Patrol is live. Watch for the fast ones.'],
    near: ['Careful out there. You are supposed to stop accidents.'],
    combo: ['That is not how we teach it at the academy.'],
    crash: ['Unit, you just hit a civilian. That is a report.', 'Was that necessary?'],
    wreck: ['Officer down! Officer down! ...Okay, you are fine.'],
    police: ['Suspect running. Pursue!', 'Lights on. Go!'],
    escaped: ['We lost them. Get back on patrol.'],
    busted: ['Suspect stopped. Good work.', 'One more off the road. Nice.'],
    target: ['Good shift. The Kommissariat is happy.'],
    win: ['Shift complete. Good work.'], lose: ['Hand in the badge. We will talk tomorrow.'],
  },
  viper: {
    start: ['Stay on my tail. If you lose me, you lose the meet.', "I don't slow down for anyone. Keep up.", 'Follow the green car. Simple.'],
    near: ['Ha. Not bad.', 'Watch the traffic, not me.'],
    combo: ['Okay, now you are showing off.'],
    crash: ['You hit something. I heard it from here.', 'Clean lines, clean lines!'],
    wreck: ['And there goes Jo\'s kid. Into the barrier.'],
    far: ['Where are you? Catch up!', 'I can barely see your lights!', 'You are losing me!'],
    final: ['Meet is close. Stay with me.'],
    target: ['You kept up. Respect.'], win: ['Welcome to the meet.'], lose: ['Told you. Nobody keeps up with Viper.'],
  },
  mika: {
    start: ["Show me some angle. Big angle!", 'Smoke on, music up. Go!', 'The judges are watching. So am I.'],
    combo: ['Yes! Link it, link it!', 'Beautiful. That is the line!', 'Look at that smoke!'],
    drift: ['Huge angle! The crowd loves it!', 'That was a ten. Okay, a nine.', 'So much smoke!'],
    crash: ['Ouch. Barriers are not part of the line.', 'Wall tap! Points gone!'],
    wreck: ['That is not a drift. That is a crash.'],
    target: ['That score is good. Really good.'], record: ['New personal best! Party at the summit!'],
    win: ['You win! The pass is yours tonight.'], lose: ['Messy. Again!'],
  },
  heike: {
    start: ['Heike here. Your load is on, the clock is running.', 'Spedition Nord to driver. Forty tonnes, drive safe.', 'Customer is waiting. No pressure.'],
    crash: ['Was that the load? Tell me that was not the load.', 'Drive like it is your own truck!'],
    wreck: ['Oh no. Oh no no no. The insurance.'],
    deliver: ['Delivery signed for. Next one is ready.', 'Customer is happy. Nice driving.'],
    flash: ['Speed cameras photograph trucks too, you know.'],
    police: ['Why are the police behind my truck?!'],
    target: ['Best shift this week. Coffee is on me.'], win: ['Good shift.'], lose: ['We will talk about this tomorrow.'],
  },
  ole: {
    start: ['Radio check. Tyres are warm, go when the lights go out.', 'Box, box... no, joking. Lights out soon.', 'Data looks good. Bring it home.'],
    crash: ['Contact! Check the car.', 'Damage on the telemetry. Keep going.'],
    lead: ['P1. P1! Hold position.', 'You are leading. Keep it tidy.'],
    lost: ['Lost a place. Plenty of race left.'],
    final: ['Final lap. Give it everything.'],
    win: ['Get in there! Race win!'], lose: ['Points are points. Good effort.'],
  },
  // a street rival: trash talk
  rival: {
    intro: ['You brought THAT to a race?', "I hope you said goodbye to your rep.", 'Try to keep my tail lights in sight.', 'Tonight you learn how the {crew} drive.', 'I have beaten better cars than yours with the handbrake on.', "Don't cry when you lose."],
    lead: ['Bye bye!', 'See you at the finish. Much later.', 'Is your car even switched on?'],
    lost: ['Lucky gap. It will not happen again.', 'Hey! That is my line!', 'Enjoy it while it lasts.'],
    near: ['Watch it! You almost took my mirror!'],
    final: ['This is MY finish line!', 'Not today!'],
    win: ['Too easy.', 'Go home. Practise.', 'Was that your best?'],
    lose: ['...Whatever. Rematch.', 'My tyres were cold.', 'You got lucky. Remember that.', 'Fine. You are fast. Happy?'],
    red: ['Jumped the light? Ha! Amateur!'],
  },
};

// a rival who is not in the cast gets a face and a voice from their name, always the same
function hash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
export function rivalPerson(r, cast = {}) {
  const known = Object.values(cast).find((c) => c.name === r.name || c.name === 'Der ' + r.name);
  if (known) return { ...known, role: r.crew || known.role };
  const h = hash(r.name || 'x'), pk = (n, k) => Math.floor(h / k) % n;
  return { name: r.name, role: r.crew, col: '#ff3b52', look: { skin: pk(6, 1), hair: pk(HAIRS.length - 1, 7), hairCol: pk(7, 11), eyes: pk(5, 13), facial: pk(4, 17), glasses: pk(3, 19) === 1 ? 1 : 0, hat: pk(5, 23) === 0 ? 2 : 0, top: [0, 1, 3][pk(3, 29)], topCol: pk(9, 31) },
    opts: { accent: '#ff3b52' }, voice: { g: '', pitch: 0.75 + (h % 50) / 100, rate: 1.0 + (h % 13) / 100, k: h % 7 } };
}

export class Comms {
  constructor({ voice, voiceOn, you, audio }) {
    this.voice = voice; this.voiceOn = voiceOn; this.you = you; this.audio = audio; this.q = []; this.cur = null; this.t = 0; this.last = {}; this.gap = 0; this.people = {};
    const el = this.el = document.createElement('div'); el.id = 'comms'; el.className = 'comms'; el.setAttribute('data-noi18n', '');
    el.innerHTML = '<i class="face"></i><div><b></b><p></p></div><span class="rx"></span>'; document.body.appendChild(el);
  }
  /** who talks in this run: host id (with its person), and the street rival (optional) */
  setup(hostId, host, rival) { this.host = hostId; this.people = { host, rival }; this.q.length = 0; this.stop(); this.gap = 0; this.quiet = false; this.lastKey = {}; }
  stop() { this.cur = null; this.el.classList.remove('on'); this.voice?.stop(); }
  _fill(t, ctx = {}) { return t.replace(/\{name\}/g, this.you().name).replace(/\{crew\}/g, ctx.crew || 'crew').replace(/\{rival\}/g, ctx.rival || ''); }
  /** something happened: the host (or the rival, with who: 'rival') may say something about it */
  react(key, opts = {}) {
    const who = opts.who || 'host', person = this.people[who], lib = who === 'rival' ? LINES.rival : LINES[this.host];
    if (!person || !lib) return false;
    const list = lib[key]; if (!list?.length) return false;
    const prio = opts.prio ?? (['start', 'intro', 'win', 'lose', 'final', 'wreck', 'police', 'busted'].includes(key) ? 2 : 1);
    if (prio < 2 && (this.gap > 0 || this.cur)) return false;   // busy: small talk is dropped
    let i = Math.floor(Math.random() * list.length); const lk = who + key; if (list.length > 1 && i === this.lastKey[lk]) i = (i + 1) % list.length; this.lastKey[lk] = i;
    this.say(person, this._fill(list[i], { crew: this.people.rival?.role }), opts.mood || moodFor(key, who), prio);
    return true;
  }
  say(person, text, mood = 'neutral', prio = 1) {
    if (prio >= 2 && this.cur && this.cur.prio < 2) this.stop();
    if (this.cur) { if (this.q.length < 2) this.q.push({ person, text, mood, prio }); return; }
    this._show({ person, text, mood, prio });
  }
  _show(m) {
    this.cur = m; this.t = 0; this.minT = 1.6 + m.text.length * 0.045; this.spoken = null;
    const el = this.el; el.querySelector('.face').innerHTML = avatarSVG(m.person.look, { ...m.person.opts, mood: m.mood });
    el.querySelector('b').textContent = m.person.name; el.querySelector('p').textContent = m.text; el.style.setProperty('--c', m.person.col || '#ffb81c');
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on', 'talk'); this._chirp();
    if (this.voiceOn() && !this.quiet) { const tok = {}; this.tok = tok; this.voice.say(m.text, m.person.voice || {}, true).then(() => { if (this.tok === tok) this.spoken = true; }); } else this.spoken = true;
  }
  // the little radio squelch when someone keys the mic
  _chirp() {
    const A = this.audio; if (!A?.ready) return; const c = A.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'square'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.06); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(f).connect(g).connect(A.sfxGain); o.start(t); o.stop(t + 0.1);
  }
  update(dt) {
    this.gap = Math.max(0, this.gap - dt);
    if (!this.cur) return; this.t += dt;
    if (this.spoken && this.t > 0.5) this.el.classList.remove('talk');
    if (this.t > this.minT && (this.spoken || this.t > this.minT + 6)) {
      this.el.classList.remove('on', 'talk'); this.cur = null; this.gap = 3.5;
      const n = this.q.shift(); if (n) setTimeout(() => { if (!this.cur) this._show(n); }, 350);
    }
  }
}
function moodFor(key, who) {
  if (who === 'rival') return { intro: 'smirk', lead: 'smirk', win: 'smirk', lost: 'angry', near: 'angry', final: 'angry', lose: 'sad', red: 'smile' }[key] || 'neutral';
  return { combo: 'smile', near: 'smile', drift: 'smile', target: 'smile', record: 'smile', win: 'smile', escaped: 'smirk', crash: 'angry', wreck: 'sad', lose: 'sad', far: 'angry', busted: 'sad', police: 'angry', lead: 'smile', lost: 'angry' }[key] || 'neutral';
}
