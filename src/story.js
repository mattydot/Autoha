// Story: one clear path through the game. Five chapters of short steps; each step is an existing career
// event (with its target) or a street race you have to win, introduced by Jo, who runs a small garage in
// Hamburg and has seen every kid with a fast car come and go. The steps lead from your first night on the
// Autobahn to a race against Der Schatten, the driver nobody has beaten. All people and crews are
// fictional; the places are real.
//
// A step: { id, ev } runs the career event ev (its goal decides the win), or { id, street, rival } runs a
// street race (sprint | battle | drag) for no stake against a named rival; win it to pass.
// say: what Jo says before the step, won: what Jo says after, pay: a story bonus for street steps.

import { EVENTS } from './campaign.js';

export const MENTOR = { name: 'Jo', role: 'Mechanic · Hamburg' };

export const CHAPTERS = [
  { title: 'Hamburg Nights', sub: 'A cheap car and a lot to prove', steps: [
    { id: 'c1a', ev: 'hh', say: 'So you are the new kid with the old saloon. Show me you can drive before I touch that engine. Open Autobahn out of Hamburg.', won: 'Not bad. You keep your foot in. I can work with that.' },
    { id: 'c1b', street: 'drag', rival: { name: 'Funke', crew: 'NACHTFALKEN' }, pay: 1000, say: 'The Nachtfalken run drags on the closed A1 stretch. A quarter mile: watch the tree and go on green. Not before.', won: 'Clean launch. The Nachtfalken are talking about you already.' },
    { id: 'c1c', ev: 'hb', say: 'Parts cost money. My cousin needs a truck driver tonight. Big, slow, heavy: be gentle with it.', won: 'Rent is paid. Now we can go racing properly.' },
    { id: 'c1d', street: 'sprint', rival: { crew: 'NACHTFALKEN' }, pay: 1500, say: 'Four kilometres of Landstraße, three Nachtfalken and the traffic. First one to the end takes it.', won: 'You beat a whole crew. Word travels fast on the street.' },
  ] },
  { title: 'The Crews', sub: 'Every crew wants to know who you are', steps: [
    { id: 'c2a', ev: 'h', say: 'Country roads south of Hannover. Tight bends, no barriers. Learn them, you will need it.', won: 'Smooth through the bends. That is where races are won.' },
    { id: 'c2b', street: 'battle', rival: { name: 'Viper', crew: 'ASPHALTWÖLFE' }, pay: 1500, say: 'Viper from the Asphaltwölfe wants a highway battle. Rolling start at 120: pull 400 metres clear of him.', won: 'Viper went home quiet. The Wölfe will remember that.' },
    { id: 'c2c', ev: 'kiel', say: 'Der Kapitän rules the north. One-on-one, three kilometres. Beat him and his car is yours.', won: 'The Kapitän shook your hand. That has not happened in years.' },
    { id: 'c2d', ev: 'b', say: 'Berlin. The Ring is wide and fast. Show the capital what Hamburg sends.', won: 'Berlin knows your name now. So do some people you should not meet yet.' },
  ] },
  { title: 'Heat', sub: 'The police know your plates', steps: [
    { id: 'c3a', ev: 'k', say: 'The police in Köln made me a deal: you drive a night for them, they forget your plates. Stop the speeders.', won: 'Plates forgotten. Funny, being on the other side for once.' },
    { id: 'c3b', ev: 'ms', say: 'A crew invited you to their meet in Münster. Follow their leader and do not lose him. It is a test.', won: 'You passed. They trust you now, as far as anyone trusts anyone.' },
    { id: 'c3c', ev: 'l', say: 'Wanted cars on the A9 near Leipzig. Catch them, there is a reward on every one.', won: 'Good money, and the A9 is a little safer. Do not tell anyone I said that.' },
    { id: 'c3d', street: 'battle', rival: { name: 'Nadel', crew: 'KOLONNE 9' }, pay: 2000, say: 'Kolonne 9 say you only win when the police help. Nadel is their fastest. Shut them up.', won: 'Kolonne 9 have nothing left to say.' },
  ] },
  { title: 'Sideways', sub: 'Car control, then more car control', steps: [
    { id: 'c4a', ev: 'dd', say: 'Der Schatten only races people who can drift. So: the valley roads by the Elbe. Slide, and keep sliding.', won: 'There it is. The car goes where you look, even sideways.' },
    { id: 'c4b', ev: 's', say: 'Tandem in Stuttgart: stay right on the lead car\'s door through every bend. Closer pays more.', won: 'Door to door. The Alpen Sliders were filming.' },
    { id: 'c4c', ev: 'dus', say: 'Fräulein Turbo has never lost in Düsseldorf. One-on-one, her car against yours.', won: 'She wants a rematch. Everyone always wants a rematch.' },
    { id: 'c4d', ev: 'nr', say: 'A real circuit: the Nürburgring. Finish on the podium and the racing teams start calling.', won: 'A podium at the Ring. I knew that engine had it in it.' },
  ] },
  { title: 'Der Schatten', sub: 'The driver nobody has beaten', steps: [
    { id: 'c5a', ev: 'f', say: 'Frankfurt, the busiest roads in the country. Der Schatten is watching who survives them.', won: 'He saw it. I got a message: "Not yet."' },
    { id: 'c5b', ev: 'hk', say: 'Win at the Hockenheimring. Not a podium this time: win.', won: 'First place. Now he has no excuse.' },
    { id: 'c5c', street: 'drag', rival: { name: 'Blende', crew: 'DER SCHATTEN' }, pay: 3000, say: 'Blende drives for Der Schatten. Beat him on the strip and you get the meeting.', won: 'The meeting is set. One more thing first.' },
    { id: 'c5d', ev: 'm', say: 'Der Schatten wants proof: Hamburg to München against the clock. Every kilometre of it.', won: 'München. He is waiting on a country road in the dark.' },
    { id: 'c5e', street: 'sprint', rival: { name: 'Schatten', crew: 'DER SCHATTEN', car: 'gtb', boss: true }, pay: 10000, say: 'This is it. Der Schatten, one-on-one, on the Landstraße at night. No crew, no police, no second chances. Drive like I taught you.', won: 'You beat Der Schatten. Kid, you are the legend now. Come by the garage sometime, the coffee is on me.' },
  ] },
];

export const STEPS = CHAPTERS.flatMap((c, ci) => c.steps.map((s, k) => ({ ...s, chapter: ci, n: k })));
export const CHAPTER_PAY = 5000;

export class Story {
  constructor(settings, save, camp) { this.st = settings; this.save = save; this.camp = camp; settings.story ??= { done: [] }; }
  /** a step is done when it was won in the story, or its event was already won on the career map */
  done(s) { return this.st.story.done.includes(s.id) || (!!s.ev && this.camp.done(EVENTS.find((e) => e.id === s.ev))); }
  /** the next step to play (null when the story is finished) */
  current() { return STEPS.find((s) => !this.done(s)) || null; }
  /** steps open to play: every done step, and the current one */
  open(s) { const c = this.current(); return this.done(s) || s === c; }
  chapterDone(ci) { return CHAPTERS[ci].steps.every((s) => this.done(STEPS.find((q) => q.id === s.id))); }
  event(s) { return s.ev ? EVENTS.find((e) => e.id === s.ev) : null; }
  progress() { return STEPS.filter((s) => this.done(s)).length; }
  /** a story run is over: returns { first, chapterUp } when the step was won */
  win(s) {
    if (this.st.story.done.includes(s.id)) return { first: false };
    const was = this.chapterDone(s.chapter);
    this.st.story.done.push(s.id); this.save();
    return { first: true, chapterUp: !was && this.chapterDone(s.chapter) };
  }
}
