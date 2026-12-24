// Story: "Nachtschicht". You arrive in Hamburg with a tired car and end up racing Der Schatten, the driver
// who ran Jo off the road eight years ago and has not lost since. Five chapters, thirteen steps; every
// step has a scene before it and a scene after it (see cutscene.js), and each one is a different kind of
// driving: a score run, a drag, a sprint, a convoy, a truck haul, a bounty hunt, drifting, a tandem, a
// touge, the Cannonball, and the final one-on-one. All people and crews are fictional; places are real.
//
// A step: { id, ev, goal? } runs the career event ev with the story's own target (goal), or
// { id, street, rival } runs a street race (sprint | battle | drag) for no stake against a named rival.
// intro: the scene before the step; outro: the scene after winning it.

import { EVENTS } from './campaign.js';

// the characters: how they look (see avatar.js), their colour, and their voice
export const CAST = {
  jo: { name: 'Jo', role: 'Mechanic · Hamburg', col: '#ffb81c', look: { skin: 1, hair: 3, hairCol: 6, eyes: 3, top: 4, topCol: 0, hat: 1 , shape: 1, lines: 2}, opts: { patch: 'JO' }, voice: { g: 'f', pitch: 0.92, rate: 0.98, k: 0 } },
  funke: { name: 'Funke', role: 'Nachtfalken', col: '#ff3b52', look: { skin: 0, hair: 5, hairCol: 5, eyes: 1, top: 0, topCol: 1 , shape: 0, lines: 0}, voice: { g: 'm', pitch: 1.25, rate: 1.12, k: 1 } },
  krahe: { name: 'Krähe', role: 'Nachtfalken · leader', col: '#a06bff', look: { skin: 4, hair: 2, hairCol: 0, eyes: 0, top: 3, topCol: 8, glasses: 1 , shape: 1, lines: 0}, opts: { accent: '#a06bff', earring: true }, voice: { g: 'f', pitch: 0.95, rate: 0.95, k: 1 } },
  viper: { name: 'Viper', role: 'Asphaltwölfe', col: '#33e29a', look: { skin: 2, hair: 1, hairCol: 1, eyes: 0, top: 3, topCol: 4, facial: 3 , shape: 0, lines: 1}, voice: { g: 'm', pitch: 0.72, rate: 0.92, k: 0 } },
  adler: { name: 'Kommissar Adler', role: 'Autobahnpolizei', col: '#33c4ff', look: { skin: 1, hair: 0, hairCol: 1, eyes: 1, top: 5, topCol: 4, facial: 2 , shape: 0, lines: 2}, opts: { accent: '#e8e8ea' }, voice: { g: 'm', pitch: 0.85, rate: 0.95, k: 2 } },
  nadel: { name: 'Nadel', role: 'Kolonne 9', col: '#ff6a1a', look: { skin: 0, hair: 0, hairCol: 4, eyes: 3, top: 5, topCol: 8, glasses: 2 , shape: 0, lines: 0}, opts: { accent: '#ff6a1a' }, voice: { g: 'm', pitch: 1.1, rate: 1.05, k: 3 } },
  mika: { name: 'Mika', role: 'Black Forest', col: '#ff3fa4', look: { skin: 3, hair: 4, hairCol: 8, eyes: 2, top: 1, topCol: 6, hat: 2 , shape: 2, lines: 0}, opts: { accent: '#ff3fa4' }, voice: { g: 'f', pitch: 1.18, rate: 1.05, k: 2 } },
  blende: { name: 'Blende', role: 'Der Schatten', col: '#cfd3da', look: { skin: 1, hair: 6, hairCol: 6, eyes: 3, top: 3, topCol: 8, glasses: 1 , shape: 1, lines: 1}, opts: { accent: '#cfd3da' }, voice: { g: 'f', pitch: 0.82, rate: 0.9, k: 3 } },
  schatten: { name: 'Der Schatten', role: '???', col: '#ff3b52', look: { top: 2, topCol: 8 }, opts: { helmet: true, accent: '#ff3b52' }, voice: { g: 'm', pitch: 0.5, rate: 0.82, k: 4 } },
};
export const MENTOR = CAST.jo;

const L = (who, text, mood) => [who, text, mood];

export const CHAPTERS = [
  { title: 'Hamburg Nights', sub: 'A tired car and a lot to prove', bg: 'docks', steps: [
    { id: 'n1', ev: 'hh', goal: 5000, pay: 1000,
      intro: [
        { bg: 'docks', mood: 'night', left: 'you', lines: [L('you', 'Hamburg. Two in the morning. And my engine just died.', 'sad')] },
        { bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
          L('jo', 'That engine sounds like a bag of spanners. You lost, kid?', 'smirk'),
          L('you', "I'm {name}. They said the real racing starts here.", 'neutral'),
          L('jo', 'The real racing starts on the Autobahn after midnight. For most people it ends there too.', 'neutral'),
          L('jo', "Tell you what. Score five thousand points out there tonight and I'll fix your car for free.", 'smile'),
        ] },
      ],
      outro: [{ bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('jo', 'Not bad. Not good either. But not bad.', 'smirk'),
        L('jo', "Your car's fixed. And somebody has been asking about you. Down at the meet.", 'neutral'),
      ] }] },
    { id: 'n2', street: 'drag', rival: { name: 'Funke', crew: 'NACHTFALKEN' }, pay: 1500,
      intro: [{ bg: 'meet', mood: 'tense', left: 'funke', right: 'you', lines: [
        L('funke', "So you're the new one, yeah? Nice car. Your nan lend it you?", 'smirk'),
        L('you', 'Quarter mile. Right now.', 'angry'),
        L('funke', "Ha! The Nachtfalken don't lose to tourists. Watch the lights... if you can.", 'angry'),
      ] }],
      outro: [{ bg: 'meet', mood: 'night', left: 'funke', right: 'you', lines: [
        L('funke', "You jumped the light, bruv. You must've!", 'angry'),
        L('you', 'Check the timer.', 'smirk'),
        L('funke', "Fine. Fine! Tomorrow. And I'm bringing Krähe.", 'sad'),
      ] }] },
    { id: 'n3', street: 'sprint', rival: { name: 'Krähe', crew: 'NACHTFALKEN' }, pay: 2000,
      intro: [{ bg: 'meet', mood: 'tense', left: 'krahe', right: 'you', lines: [
        L('krahe', "Funke says you're fast. Funke says a lot of things.", 'smirk'),
        L('krahe', 'Landstraße, south of the city. Four kilometres, traffic, no rules. First one to the bridge.', 'neutral'),
        L('you', "Let's go.", 'smile'),
      ] }],
      outro: [
        { bg: 'meet', mood: 'night', left: 'krahe', right: 'you', lines: [
          L('krahe', 'Okay, {name}. The Nachtfalken owe you one.', 'smile'),
          L('krahe', "But be careful. You win round here... he notices.", 'neutral'),
        ] },
        { bg: 'docks', mood: 'tense', left: 'jo', right: 'you', lines: [
          L('you', 'Jo, who is "he"?', 'neutral'),
          L('jo', "Der Schatten. Black car, no plates, nobody's ever seen his face. Hasn't lost a race in eight years.", 'sad'),
          L('jo', 'I raced him once. Kasseler Berge. He clipped my rear at two-sixty.', 'sad'),
          L('jo', 'Lost my car that night. Nearly lost more than that.', 'sad'),
        ] },
      ] },
  ] },
  { title: 'The Crews', sub: 'Nobody beats him alone', bg: 'garage', steps: [
    { id: 'n4', ev: 'hb', goal: 3000, pay: 1500,
      intro: [{ bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('you', "I want to race him, Jo. I'm serious.", 'angry'),
        L('jo', 'Then you need a better engine. And friends. Engine first.', 'neutral'),
        L('jo', "Dealer in Bremen owes me a crate of parts. Take the truck, bring 'em home in one piece.", 'smirk'),
      ] }],
      outro: [{ bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('jo', "Every box. Nobody's ever brought that truck back without a dent.", 'smile'),
        L('jo', 'Right, the friends part. The Asphaltwölfe. Biggest crew in the west. Their boss goes by Viper.', 'neutral'),
      ] }] },
    { id: 'n5', ev: 'ms', goal: 4000, pay: 1500,
      intro: [{ bg: 'autobahn', mood: 'tense', left: 'viper', right: 'you', lines: [
        L('viper', "So you're Jo's new kid. The Wölfe want a look at you.", 'neutral'),
        L('viper', "The meet's somewhere on the A1. I lead, you follow. Lose me, you'll never find it.", 'smirk'),
      ] }],
      outro: [{ bg: 'meet', mood: 'night', left: 'viper', right: 'you', lines: [
        L('viper', 'You kept up. Most people lose me at the first junction.', 'smile'),
        L('viper', "Now let's see if you can lead.", 'smirk'),
      ] }] },
    { id: 'n6', street: 'battle', rival: { name: 'Viper', crew: 'ASPHALTWÖLFE' }, pay: 2500,
      intro: [{ bg: 'meet', mood: 'tense', left: 'viper', right: 'you', lines: [
        L('viper', 'Highway battle. Rolling start. Get four hundred metres on me, and the Wölfe ride with you.', 'neutral'),
        L('you', 'And if I lose?', 'neutral'),
        L('viper', 'Then you go home to Jo, and you stay there.', 'angry'),
      ] }],
      outro: [{ bg: 'meet', mood: 'warm', left: 'viper', right: 'you', lines: [
        L('viper', "Deal's a deal. When you go after the Schatten, the Wölfe will be on that road.", 'smile'),
        L('you', 'Thanks, Viper.', 'smile'),
        L('viper', "Don't thank me. Just don't lose.", 'smirk'),
      ] }] },
  ] },
  { title: 'Heat', sub: 'The police know your plates', bg: 'police', steps: [
    { id: 'n7', ev: 'l', goal: 3000, pay: 2000,
      intro: [{ bg: 'police', mood: 'tense', left: 'adler', right: 'you', lines: [
        L('adler', 'Evening, {name}. Kommissar Adler, Autobahnpolizei.', 'neutral'),
        L('adler', 'I know your car. I know your garage. And I know Jo.', 'smirk'),
        L('adler', "The Schatten's people are moving stolen cars down the A9. Help me take them off the road, and I forget your plates.", 'neutral'),
        L('you', 'And if I say no?', 'angry'),
        L('adler', 'Then I remember them.', 'smirk'),
      ] }],
      outro: [{ bg: 'police', mood: 'night', left: 'adler', right: 'you', lines: [
        L('adler', "Five fewer. That's more than my whole team did this month.", 'smile'),
        L('adler', "Don't make me regret this, {name}.", 'neutral'),
      ] }] },
    { id: 'n8', street: 'battle', rival: { name: 'Nadel', crew: 'KOLONNE 9' }, pay: 2500,
      intro: [{ bg: 'meet', mood: 'tense', left: 'nadel', right: 'you', lines: [
        L('nadel', 'Well, well, well. The one who works for the police now.', 'smirk'),
        L('nadel', "Kolonne 9 drives for the Schatten. And he doesn't like people who talk to Adler. At all.", 'angry'),
        L('nadel', 'Highway battle. I win, you leave Hamburg. Got it?', 'angry'),
      ] }],
      outro: [
        { bg: 'meet', mood: 'night', left: 'nadel', right: 'you', lines: [L('nadel', "This isn't over. He's gonna hear about this.", 'angry')] },
        { bg: 'garage', mood: 'tense', left: 'jo', right: 'you', lines: [
          L('jo', 'Somebody smashed my window last night. Left a black glove on the bench.', 'sad'),
          L('you', "That's his message.", 'angry'),
          L('jo', "Then we answer it. Just not on the Autobahn. He races mountain roads, and you can't drift.", 'neutral'),
          L('jo', 'I know someone in the Black Forest.', 'smirk'),
        ] },
      ] },
  ] },
  { title: 'Sideways', sub: 'Car control, then more car control', bg: 'pass', steps: [
    { id: 'n9', ev: 'dd', goal: 6000, pay: 2000,
      intro: [{ bg: 'pass', mood: 'night', left: 'mika', right: 'you', lines: [
        L('mika', "Jo's student! She said you were fast. She didn't say you were tidy.", 'smile'),
        L('mika', "The Schatten's races finish on a mountain pass. Straight-line speed won't save you there.", 'neutral'),
        L('mika', 'Show me some slides. Brake, turn in, and keep your foot on it.', 'smirk'),
      ] }],
      outro: [{ bg: 'pass', mood: 'warm', left: 'mika', right: 'you', lines: [
        L('mika', "Messy. But you've got the feel. You can't teach the feel.", 'smile'),
        L('mika', 'Tomorrow you follow me. Close. Really close.', 'smirk'),
      ] }] },
    { id: 'n10', ev: 's', goal: 6000, pay: 2000,
      intro: [{ bg: 'pass', mood: 'tense', left: 'mika', right: 'you', lines: [
        L('mika', 'Tandem. Stay on my door the whole way. If you drop back, the run is worth nothing.', 'neutral'),
        L('you', 'How close is close?', 'neutral'),
        L('mika', 'Close enough to read my number plate in the smoke.', 'smile'),
      ] }],
      outro: [{ bg: 'pass', mood: 'night', left: 'mika', right: 'you', lines: [
        L('mika', 'Okay. That was good. Like, actually good.', 'smile'),
        L('mika', 'Someone was watching from the car park at the top. Silver hair. Dark glasses.', 'neutral'),
      ] }] },
    { id: 'n11', ev: 'fr', goal: 8000, pay: 2500,
      intro: [{ bg: 'pass', mood: 'boss', left: 'blende', right: 'you', lines: [
        L('blende', 'So this is who Jo has been training. I am Blende. I drive for the Schatten.', 'neutral'),
        L('blende', 'He does not race just anyone. Show me you belong on his road.', 'smirk'),
        L('blende', 'The pass, at night. Score eight thousand and I will tell him you are worth his time.', 'neutral'),
      ] }],
      outro: [{ bg: 'pass', mood: 'tense', left: 'blende', right: 'you', lines: [
        L('blende', 'Hm. Better than Jo was.', 'smirk'),
        L('you', 'Say that again and you will be the next one I beat.', 'angry'),
        L('blende', 'He will see you at the end of the Cannonball. Hamburg to Munich. Then the mountain.', 'neutral'),
      ] }] },
  ] },
  { title: 'Der Schatten', sub: 'The driver nobody has beaten', bg: 'autobahn', steps: [
    { id: 'n12', ev: 'm', goal: 6000, pay: 3000,
      intro: [
        { bg: 'garage', mood: 'tense', left: 'jo', right: 'you', lines: [
          L('jo', 'The Cannonball. Hamburg to Munich, against the clock, through the traffic.', 'neutral'),
          L('jo', 'Viper and the Wölfe will be on the A7. Adler has the police looking the other way. For one night.', 'smile'),
          L('jo', "Get to Munich in one piece, {name}. That's all I ask.", 'sad'),
        ] },
        { bg: 'autobahn', mood: 'boss', left: 'you', lines: [L('you', 'Eight years, Jo. Tonight it ends.', 'angry')] },
      ],
      outro: [{ bg: 'autobahn', mood: 'tense', left: 'blende', right: 'you', lines: [
        L('blende', 'You made it. He did not think you would.', 'neutral'),
        L('blende', 'He is waiting at the top of the pass. Alone.', 'neutral'),
      ] }] },
    { id: 'n13', street: 'sprint', rival: { name: 'Der Schatten', crew: 'DER SCHATTEN', car: 'gtb', boss: true }, pay: 10000,
      intro: [{ bg: 'pass', mood: 'boss', left: 'schatten', right: 'you', lines: [
        L('schatten', '...', 'neutral'),
        L('schatten', "Jo's student. She sends a child to do what she could not.", 'neutral'),
        L('you', 'She sent the driver who is going to beat you.', 'angry'),
        L('schatten', 'If you win, you get her car back. The silver one. It is in my garage.', 'neutral'),
        L('schatten', 'If you lose, you never drive in Germany again.', 'neutral'),
        L('you', 'Deal.', 'angry'),
      ] }],
      outro: [
        { bg: 'pass', mood: 'tense', left: 'schatten', right: 'you', lines: [
          L('schatten', '...', 'neutral'),
          L('schatten', 'Eight years. Nobody got past me in eight years.', 'neutral'),
          L('schatten', 'Tell Jo... tell her I am sorry about the Kasseler Berge.', 'sad'),
        ] },
        { title: 'NACHTSCHICHT', kick: 'EPILOGUE', sub: 'Sunrise over the Alps', bg: 'dawn', mood: 'win' },
        { bg: 'garage', mood: 'win', left: 'jo', right: 'you', lines: [
          L('jo', 'You did it. You actually did it.', 'smile'),
          L('jo', "My silver car, back in my garage. I never thought I'd see it again.", 'smile'),
          L('jo', "Hamburg has a new name on the street now, {name}. Don't let it go to your head.", 'smirk'),
          L('you', 'Same time tomorrow?', 'smile'),
          L('jo', 'Same time tomorrow.', 'smile'),
        ] },
      ] },
  ] },
];

export const STEPS = CHAPTERS.flatMap((c, ci) => c.steps.map((s, k) => ({ ...s, chapter: ci, n: k })));
export const CHAPTER_PAY = 5000;

// the title card that opens a chapter
export function chapterCard(ci) { const c = CHAPTERS[ci]; return { title: c.title, kick: `CHAPTER ${ci + 1}`, sub: c.sub, bg: c.bg, mood: ci === 4 ? 'boss' : 'night' }; }

export class Story {
  constructor(settings, save, camp) { this.st = settings; this.save = save; this.camp = camp; settings.story ??= { done: [] }; }
  done(s) { return this.st.story.done.includes(s.id); }
  /** the next step to play (null when the story is finished) */
  current() { return STEPS.find((s) => !this.done(s)) || null; }
  /** steps open to play: every done step, and the current one */
  open(s) { const c = this.current(); return this.done(s) || s === c; }
  chapterDone(ci) { return CHAPTERS[ci].steps.every((s) => this.done(s)); }
  /** the career event a step runs, with the story's target */
  event(s) { if (!s.ev) return null; const e = EVENTS.find((q) => q.id === s.ev); return e ? { ...e, goal: s.goal ?? e.goal, story: true } : null; }
  progress() { return STEPS.filter((s) => this.done(s)).length; }
  /** a story run is over: returns { first, chapterUp } when the step was won */
  win(s) {
    if (this.st.story.done.includes(s.id)) return { first: false };
    const was = this.chapterDone(s.chapter);
    this.st.story.done.push(s.id); this.save();
    return { first: true, chapterUp: !was && this.chapterDone(s.chapter) };
  }
}
