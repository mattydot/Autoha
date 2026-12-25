// Radio comms: a small portrait box at the top of the screen where a character talks to you during a run,
// spoken with their voice. Every mode has a host (Jo on the open road, Kommissar Adler for the police
// modes, Viper leading the convoy, Mika judging the drifts, Heike at the haulage desk, Ole on the pit
// wall); in street races your rival talks too. They react to what happens: near misses, crashes, the
// police, overtakes, the last stretch, wins and losses. Lines are picked at random and never repeat
// back to back; a busy moment drops the less important ones.
import { avatarSVG, HAIRS } from './avatar.js';

// extra people who only talk on the radio
export const RADIO_CAST = {
  heike: { name: 'Heike', role: 'Dispatch · Spedition Nord', col: '#ff6a1a', look: { skin: 1, hair: 6, hairCol: 5, eyes: 2, top: 1, topCol: 7, glasses: 2 , shape: 2, lines: 1}, voice: { g: 'f', pitch: 1.05, rate: 1.02, k: 4 } },
  ole: { name: 'Ole', role: 'Race engineer', col: '#33c4ff', look: { skin: 0, hair: 0, hairCol: 4, eyes: 1, top: 2, topCol: 3, hat: 1, facial: 1 , shape: 2, lines: 1}, opts: { accent: '#33c4ff' }, voice: { g: 'm', pitch: 1.0, rate: 1.08, k: 5 } },
};

// What each host says. Written to be spoken: contractions, half sentences, each person's own words.
// Jo: Hamburg mechanic in her fifties, dry and gruff, soft underneath. Adler: a tired, formal police
// commissioner. Viper: calm, few words. Mika: a drift MC who never sits still. Heike: a brisk, motherly
// dispatcher. Ole: an unflappable race engineer. No player names in spoken lines:
// the recordings can't say yours, so the subtitle never shows a name the voice doesn't say.
const LINES = {
  jo: {
    start: ["Right. Road's yours. Keep it clean.", "Engine sounds happy tonight. Go on, use it.", "Radio check... yeah, I've got you. Off you go.", "Traffic's light. Don't waste it."],
    near: ["Ooh. That was close.", "Ha! Through the gap. Again!", "You missed him by a coat of paint, kid."],
    combo: ["Look at you go! Keep it going, keep it going!", "That's it. That's it! Don't lift now.", "Mensch, the whole garage is watching this."],
    crash: ["Ow. That's coming out of your pay.", "Eyes up!", "I literally just fixed that bumper."],
    wreck: ["Okay... that's a lot of pieces. You alright?", "Right. I'll get the tow truck. Again."],
    police: ["Blue lights behind you. Lose them!", "Polizei! Don't you dare stop.", "They've got your plates. Just drive!"],
    escaped: ["And... gone. Clean getaway.", "They'll be looking for you tomorrow. Worth it, though."],
    busted: ["They got you. I'll bring the money for the fine. Again.", "Busted. Happens to the best of us, kid."],
    flash: ["Smile for the camera.", "Ha. That photo's gonna cost you."],
    target: ["That's the target. Nice work.", "There's your number. Bring it home."],
    record: ["New best! I knew you had it in you."],
    final: ["Last stretch! Everything you've got!", "Nearly there. Do not lift!"],
    lead: ["You're in front. Stay there.", "Leading! Now keep it."],
    lost: ["He got past. Go and get him back!", "Come on, you can take him."],
    win: ["Yes! That's how you do it!", "Winner! Drinks are on me tonight."],
    lose: ["Next time. Learn from it.", "Not tonight, kid. We go again."],
  },
  adler: {
    start: ["All units. Speeders reported on the Autobahn. Go and get them.", "Dispatch to patrol. Your sector's quiet. For now.", "Patrol is live. Watch for the fast ones."],
    near: ["Careful, Kollege. You're meant to prevent accidents."],
    combo: ["That is not how we teach it at the academy."],
    crash: ["You just hit a civilian. That's a report. A long one.", "Was that... strictly necessary?"],
    wreck: ["Officer down! Officer... no. You're fine. Get up."],
    police: ["Suspect is running. Pursue!", "Lights on. Go, go!"],
    escaped: ["We lost them. Back on patrol."],
    busted: ["Suspect stopped. Good work.", "One more off the road. Gut gemacht."],
    target: ["Good shift. Even the Kommissariat is happy."],
    win: ["Shift complete. Good work."], lose: ["Hand in the badge. We'll talk tomorrow."],
  },
  viper: {
    start: ["Stay on my tail. Lose me, you lose the meet.", "I don't slow down. Keep up.", "Green car. Follow it. Simple."],
    near: ["Hm. Not bad.", "Watch the traffic. Not me."],
    combo: ["Now you're showing off."],
    crash: ["You hit something. I heard it from here.", "Clean lines. Clean."],
    wreck: ["...And there goes Jo's kid. Into the barrier."],
    far: ["Where are you? Catch up.", "I can barely see your lights.", "You're losing me."],
    final: ["Meet's close. Stay with me."],
    target: ["You kept up. Respect."], win: ["Welcome to the meet."], lose: ["Told you. Nobody keeps up."],
  },
  mika: {
    start: ["Show me some angle. Big angle!", "Smoke on, music up. Let's go!", "Judges are watching. So am I, no pressure."],
    combo: ["Yes yes yes! Link it, link it!", "Oh, beautiful. That's the line!", "Look at all that smoke!"],
    drift: ["Huge angle! The crowd's losing it!", "That was a ten. Okay... a nine.", "So much smoke, I can't even see you!"],
    crash: ["Ouch. Barriers aren't part of the line, babe.", "Wall tap! There go the points."],
    wreck: ["Okay, that's not a drift. That's a crash."],
    target: ["That score's good. Like, really good."], record: ["New personal best! Party at the summit!"],
    win: ["You win! The pass is yours tonight."], lose: ["Bit messy. Again!"],
  },
  heike: {
    start: ["Moin, Heike here. Load's on, clock's running.", "Spedition Nord to driver. Forty tonnes. Drive safe, hm?", "Customer's waiting. No pressure, love."],
    crash: ["Was that the load? Please tell me that wasn't the load.", "Drive it like it's your own truck!"],
    wreck: ["Oh no. Oh, no no no. The insurance..."],
    deliver: ["Delivery's signed for. Next one's ready.", "Customer's happy. Nice driving."],
    flash: ["Speed cameras photograph trucks too, you know."],
    police: ["Why are the police behind my truck?!"],
    target: ["Best shift this week. Coffee's on me."], win: ["Good shift. Go home, get some sleep."], lose: ["We'll talk about this tomorrow."],
  },
  ole: {
    start: ["Radio check. Tyres are warm. Go when the lights go out.", "Box, box... no, kidding. Lights out soon.", "Data looks good. Bring it home."],
    crash: ["Contact. Check the car.", "Damage on the telemetry. Keep it going."],
    lead: ["P1. P1! Hold position.", "You're leading. Keep it tidy."],
    lost: ["Lost a place. Plenty of race left, stay calm."],
    final: ["Final lap. Give it everything."],
    win: ["Get in there! Race win!"], lose: ["Points are points. Good effort."],
  },
};
// street rivals: six kinds of people, each with their own way of talking (and voice)
//  loud: young, cocky, never shuts up · quiet: low, few words, unsettling · easy: laid-back, amused
//  sharp: confident woman, cutting · nervy: talks fast, half sure of herself · old: gruff veteran, seen it all
export const RIVAL_LINES = {
  loud: {
    intro: ["You brought that to a race? Alter. Seriously?", "Say goodbye to your Ehre, Digga.", "Try and keep my tail lights in sight, yeah?"],
    lead: ["Bye bye!", "See you at the finish. Much later!"], lost: ["Lucky gap! Won't happen again, Digga!", "Hey! That's my line!"],
    near: ["Watch it! You nearly took my mirror!"], final: ["This is my finish line!"],
    win: ["Too easy, Digga. Way too easy.", "Go home and practise, Junge."], lose: ["Whatever, Bruder. Rematch. Right now.", "My tyres were cold, Alter. Ehrlich."],
    red: ["Jumped the light? Ey, Junge. Amateur!"],
  },
  quiet: {
    intro: ["...You sure about this?", "Don't take it personally.", "Let's just get it done."],
    lead: ["Hm.", "Goodbye."], lost: ["Enjoy it.", "...Interesting."],
    near: ["Careful."], final: ["Not today."],
    win: ["As expected.", "That's it, then."], lose: ["...Fine. You were faster.", "Remember this. I will."],
    red: ["Patience. You don't have any."],
  },
  easy: {
    intro: ["Alright, alright. Let's have some fun, yeah?", "No hard feelings either way, you know.", "Nice night for it, Bruder."],
    lead: ["Ha, see you up there!", "Oh, this is fun."], lost: ["Ey! Krass. Nicely done.", "Okay, okay, I see you."],
    near: ["Whoa, easy, easy!"], final: ["Here we go, here we go!"],
    win: ["Good race, Digga. Real talk.", "Ha! Next round's on me."], lose: ["Fair play. You earned that.", "Ha, you got me. Good one."],
    red: ["Bit keen there, Alter?"],
  },
  sharp: {
    intro: ["Cute car. Shame about the driver.", "I've beaten better than you with the handbrake on.", "Don't cry when you lose. It's embarrassing."],
    lead: ["Keep up, if you can.", "Is your car even switched on?"], lost: ["Don't get used to it.", "Oh, you want to play? Fine."],
    near: ["Back off my bumper."], final: ["Mine. All mine."],
    win: ["Was that your best? Really?", "Told you."], lose: ["Fine. You're fast. Happy now?", "Lucky. Remember that."],
    red: ["Jumped the light? Seriously?"],
  },
  nervy: {
    intro: ["Okay, okay. I can do this. I can totally do this.", "Just, um... a clean race, yeah? No funny stuff.", "Right. Deep breath. Let's go."],
    lead: ["Wait, I'm winning? I'm winning!", "Don't look back, don't look back..."], lost: ["No, no, no, no!", "Oh come on, seriously?"],
    near: ["Whoa, whoa, too close!"], final: ["Almost, almost, almost!"],
    win: ["I did it?! I actually did it!", "Ha! Wow. Okay. Yes!"], lose: ["Ugh. Okay. Next time. Maybe.", "I knew it. I just knew it."],
    red: ["Hey, that's a jump start!"],
  },
  old: {
    intro: ["I was racing this road before you could walk, kid.", "Let's see what the young ones have got.", "Plenty of fast cars out here. Not many fast drivers."],
    lead: ["Experience, kid.", "Still got it."], lost: ["Not bad, kid. Not bad.", "Huh. You've got some legs."],
    near: ["Steady, son!"], final: ["Now we find out."],
    win: ["Come back in ten years.", "Some things you can't buy, kid."], lose: ["Good. Somebody had to do it.", "Well. Times change."],
    red: ["Easy. The light's still red."],
  },
};
// which kind of person each rival is: cast members keep their own character, the others by nickname
export const RIVAL_KIND = { funke: 'loud', krahe: 'sharp', viper: 'quiet', nadel: 'nervy', blende: 'sharp', schatten: 'quiet',
  'Rakete': 'loud', 'Turbo-Tom': 'loud', 'Zündung': 'loud', 'Kobra': 'quiet', 'Schatten': 'quiet', 'Kiesel': 'easy', 'Nebel': 'easy',
  'Glatteis': 'sharp', 'Kurve': 'sharp', 'Wespe': 'sharp', 'Mücke': 'nervy', 'Der Lange': 'old' };
// the voice of each kind of generic rival (see voicebank.js), and whether it is a woman's voice (for the portrait)
export const RIVAL_VOICE = { loud: 'r_loud', quiet: 'r_quiet', easy: 'r_easy', sharp: 'r_sharp', nervy: 'r_nervy', old: 'r_old' };
const FEM = { sharp: true, nervy: true };
export const rivalKind = (key, name) => RIVAL_KIND[key] || RIVAL_KIND[name] || ['loud', 'quiet', 'easy', 'sharp', 'nervy', 'old'][hash(name || 'x') % 6];
export const HOST_LINES = LINES;

// a rival who is not in the cast gets a face and a voice from their name, always the same
function hash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
export function rivalPerson(r, cast = {}) {
  const key = Object.keys(cast).find((k) => cast[k].name === r.name), kind = rivalKind(key, r.name);
  if (key) return { ...cast[key], role: r.crew || cast[key].role, kind, voice: { ...cast[key].voice, vid: key } };
  const h = hash(r.name || 'x'), pk = (n, k) => Math.floor(h / k) % n, fem = FEM[kind];
  // hair: 0 short, 1 buzz, 2 long, 3 ponytail, 4 curly, 5 mohawk, 6 bun, 7 bald
  const hair = fem ? [2, 3, 4, 6][pk(4, 7)] : [0, 1, 4, 5, 7, 0][pk(6, 7)];
  return { name: r.name, role: r.crew, col: '#ff3b52', kind, look: { skin: pk(6, 1), hair, hairCol: pk(7, 11), eyes: pk(5, 13), facial: fem ? 0 : pk(4, 17), glasses: pk(3, 19) === 1 ? 1 : 0, hat: !fem && pk(5, 23) === 0 ? 2 : 0, top: [0, 1, 3][pk(3, 29)], topCol: pk(9, 31), fem: !!fem, shape: fem ? 1 : pk(3, 37) === 1 ? 2 : 0, lines: kind === 'old' ? 2 : pk(4, 41) === 0 ? 1 : 0 },
    opts: { accent: '#ff3b52' }, voice: { g: fem ? 'f' : 'm', pitch: 0.85 + (h % 30) / 100, rate: 1.0 + (h % 13) / 100, k: h % 7, vid: RIVAL_VOICE[kind] } };
}

export class Comms {
  constructor({ voice, voiceOn, you, audio }) {
    this.voice = voice; this.voiceOn = voiceOn; this.you = you; this.audio = audio; this.q = []; this.cur = null; this.t = 0; this.last = {}; this.gap = 0; this.people = {};
    const el = this.el = document.createElement('div'); el.id = 'comms'; el.className = 'comms'; el.setAttribute('data-noi18n', '');
    el.innerHTML = '<i class="face"></i><div><b></b><p></p></div><span class="rx"></span>'; document.body.appendChild(el);
  }
  /** who talks in this run: host id (with its person), and the street rival (optional) */
  setup(hostId, host, rival) { this.host = hostId; this.people = { host: host && { ...host, voice: { ...host.voice, vid: hostId } }, rival }; this.q.length = 0; this.stop(); this.gap = 0; this.wait = 0; this.quiet = false; this.lastKey = {}; }
  stop() { this.cur = null; this.el.classList.remove('on'); this.voice?.stop(); }
  _fill(t, ctx = {}) { return t.replace(/\{name\}/g, this.you().name).replace(/\{crew\}/g, ctx.crew || 'crew').replace(/\{rival\}/g, ctx.rival || ''); }
  /** something happened: the host (or the rival, with who: 'rival') may say something about it */
  react(key, opts = {}) {
    const who = opts.who || 'host', person = this.people[who], lib = who === 'rival' ? LINES.rival : LINES[this.host];
    if (!person || !lib) return false;
    const list = lib[key]; if (!list?.length) return false;
    const prio = opts.prio ?? (['start', 'intro', 'win', 'lose', 'final', 'wreck', 'police', 'busted'].includes(key) ? 2 : 1);
    if (prio < 2 && (this.gap > 0 || this.cur || this.q.length || this.audio?.radio?._talking)) return false;   // busy: small talk is dropped
    let i = Math.floor(Math.random() * list.length); const lk = who + key; if (list.length > 1 && i === this.lastKey[lk]) i = (i + 1) % list.length; this.lastKey[lk] = i;
    this.say(person, this._fill(list[i]), opts.mood || moodFor(key, who), prio, list[i]);
    return true;
  }
  // Nobody is ever cut off: an important line goes to the front of the queue and waits for the current line to
  // finish, and the race radio and the music presenters take turns (neither starts while the other talks).
  say(person, text, mood = 'neutral', prio = 1, raw = text) {
    const m = { person, text, mood, prio, raw, at: performance.now() }, R = this.audio?.radio;
    if (R && !R.busy) R.busy = () => !!this.cur || this.q.length > 0;
    if (this.cur || this.q.length || R?._talking) {
      if (prio >= 2) { this.q = this.q.filter((x) => x.prio >= 2); this.q.unshift(m); this.q.length = Math.min(this.q.length, 2); }
      else if (this.q.length < 2) this.q.push(m);
      return;
    }
    this._show(m);
  }
  _show(m) {
    this.cur = m; this.t = 0; this.minT = 1.6 + m.text.length * 0.045; this.spoken = null;
    const el = this.el; el.querySelector('.face').innerHTML = avatarSVG(m.person.look, { ...m.person.opts, mood: m.mood });
    el.querySelector('b').textContent = m.person.name; el.querySelector('p').textContent = m.text; el.style.setProperty('--c', m.person.col || '#ffb81c');
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on', 'talk'); this._chirp();
    if (this.voiceOn() && !this.quiet) { const tok = {}; this.tok = tok; this.voice.say(m.text, { ...m.person.voice, raw: m.raw }, true).then(() => { if (this.tok === tok) this.spoken = true; }); } else this.spoken = true;
  }
  // the little radio squelch when someone keys the mic
  _chirp() {
    const A = this.audio; if (!A?.ready) return; const c = A.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sine'; o.frequency.setValueAtTime(720, t); o.frequency.exponentialRampToValueAtTime(480, t + 0.06); f.type = 'lowpass'; f.frequency.value = 1200; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(f).connect(g).connect(A.sfxGain); o.start(t); o.stop(t + 0.1);
  }
  update(dt) {
    this.gap = Math.max(0, this.gap - dt); this.wait = Math.max(0, (this.wait || 0) - dt);
    if (!this.cur) {
      // next queued line once the air is clear; small talk that waited too long is stale and dropped
      const now = performance.now(); this.q = this.q.filter((x) => x.prio >= 2 || now - x.at < 6000);
      if (this.q.length && this.wait <= 0 && !this.audio?.radio?._talking) this._show(this.q.shift());
      return;
    }
    this.t += dt;
    if (this.spoken && this.t > 0.5) this.el.classList.remove('talk');
    if (this.t > this.minT && (this.spoken || this.t > this.minT + 12)) {
      this.el.classList.remove('on', 'talk'); this.cur = null; this.gap = 3.5; this.wait = 0.35;
    }
  }
}
function moodFor(key, who) {
  if (who === 'rival') return { intro: 'smirk', lead: 'smirk', win: 'smirk', lost: 'angry', near: 'angry', final: 'angry', lose: 'sad', red: 'smile' }[key] || 'neutral';
  return { combo: 'smile', near: 'smile', drift: 'smile', target: 'smile', record: 'smile', win: 'smile', escaped: 'smirk', crash: 'angry', wreck: 'sad', lose: 'sad', far: 'angry', busted: 'sad', police: 'angry', lead: 'smile', lost: 'angry' }[key] || 'neutral';
}
