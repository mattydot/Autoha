// Story missions in the night city: only places, words and numbers in here (the recording tool reads this file too);
// how a mission runs is in citymission.js. Every spoken line is recorded: see tools/voices.
//
// A mission is a list of legs, played in order:
//   { go: place, title, sub, stop? }   drive there and stop (a place is a name from VENUES or SPOTS)
//   { ride: place, title, out }        drive there, wait at the door until the person gets in
//   { cops: stars, title }             the police are on you: lose them
//   { phone: kind, as? }               one of the phone jobs (bank, tail) as part of the story
// say: [who, text, mood] is spoken when the leg begins; time: seconds for the whole leg.

/** bars and clubs: [name, kind, neon colour, x, s]; all invented, placed on the real streets */
export const VENUES = {
  goldkeller: ['GOLDKELLER', 'club', 0xffb02e, -2090, -95], nachtfalter: ['NACHTFALTER', 'club', 0xb04cff, -2420, -60], basswerk: ['BASSWERK', 'club', 0x22e0ff, -1830, -90],
  tiefstrom: ['TIEFSTROM', 'club', 0x3d6bff, -2620, 60], neonhai: ['NEONHAI', 'club', 0xff2f7a, -1960, 1330], stellwerk: ['STELLWERK 7', 'club', 0x35ff8a, 1330, 560],
  kai13: ['KAI 13', 'bar', 0x35c8ff, -1330, -440], matrose: ['ZUM MATROSEN', 'bar', 0xff4a3d, -2260, -330], luna: ['LUNA BAR', 'bar', 0xff7ad0, -2250, 60], schall: ['SCHALL & RAUCH', 'bar', 0xff8a2e, -2140, 1250],
  letzte: ['LETZTE RUNDE', 'bar', 0xffd23d, -1720, 40], koralle: ['KORALLE', 'bar', 0xff5a5a, -2560, -210], moewe: ['ROTE MÖWE', 'bar', 0xff3b3b, -900, -420], elf: ['BAR ELF', 'bar', 0x7dff5a, 640, 560], kontor: ['KONTOR BAR', 'bar', 0xffa84a, -120, -330], pik: ['PIK ASS', 'bar', 0xff2f4a, -1500, 1180],
};
/** other places: [name, x, s] */
export const SPOTS = { docks: ['FISCHMARKT', -2500, -620], yard: ['SPEDITION BRUNO', 0, 0, 'depot'], garage: ["JO'S WERKSTATT", -2700, 420], station: ['WACHE ST. PAULI', -2010, -130], speicher: ['SPEICHERSTADT', 80, -620] };

export const MISSIONS = {
  arrive: { start: [-4700, -6900], legs: [
    { go: 'yard', title: "BRUNO'S YARD", say: ['bruno', "Bruno here. Follow the green line, over the river. The yard is where the cranes are. I don't wait.", 'neutral'] },
  ] },
  neon: { start: [-1390, -455], legs: [
    { ride: 'goldkeller', title: 'GOLDKELLER', who: 1, say: ['jo', "It's the club with the gold sign, on the Reeperbahn. Stop at the door and keep the engine running.", 'neutral'] },
    { cops: 2, title: 'LOSE THE POLICE', say: ['krahe', "You're the driver? Good. Police are right behind me. So... go!", 'urgent'] },
    { go: 'docks', title: 'FISCHMARKT', say: ['krahe', "Okay. They're gone. Take me down to the fish market.", 'neutral'] },
  ] },
  debts: { start: [-2700, 420], legs: [
    { go: 'luna', title: 'LUNA BAR', time: 1.25, say: ['krahe', "Three bars owe us money. Stop at the door, they bring it out. Don't be late, they close when they see us.", 'smirk'] },
    { go: 'matrose', title: 'ZUM MATROSEN', time: 1.2, say: ['krahe', "That's one. The sailors' bar is next.", 'neutral'] },
    { go: 'kai13', title: 'KAI 13', time: 1.2, say: ['krahe', 'Two. Now the one by the water. He always runs.', 'neutral'] },
    { cops: 1, title: 'LOSE THE POLICE', say: ['krahe', 'He called the police! Can you believe that? Drive!', 'angry'] },
    { go: 'garage', title: "JO'S WERKSTATT", say: ['krahe', 'Nice. Now bring it home.', 'smile'] },
  ] },
  shadow: { start: [-2010, -130], legs: [
    { go: 'nachtfalter', title: 'NACHTFALTER', say: ['adler', 'He is in the purple club. Drive there and wait. He leaves every night at the same time.', 'neutral'] },
    { phone: 'tail', as: 'adler', say: ['adler', 'There. That is his car. Follow him, and do not let him see you.', 'urgent'] },
  ] },
  guest: { start: [-1390, -455], legs: [
    { ride: 'basswerk', title: 'BASSWERK', who: 0, say: ['lenz', 'My accountant is at the Basswerk. He has had enough of the music. Bring him out.', 'neutral'] },
    { cops: 3, title: 'LOSE THE POLICE', say: ['lenz', 'Ah. It seems he has also talked too much. Do not stop for anyone.', 'smirk'] },
    { go: 'speicher', title: 'SPEICHERSTADT', time: 1.7, say: ['lenz', 'Good. Now to my warehouse. The red bricks, by the canal.', 'neutral'] },
  ] },
  job: { start: [-1390, -455], legs: [{ phone: 'bank' }] },
  manhunt: { start: [80, -620], legs: [
    { cops: 4, title: 'MANHUNT', say: ['adler', 'Every car in the city is looking for you. Lose them first. Then bring me the book.', 'urgent'] },
    { go: 'station', title: 'WACHE ST. PAULI', say: ['adler', 'They have lost you. Come to the station. Slowly. Like a normal person.', 'neutral'] },
  ] },
};
/** what the phone jobs say when somebody from the story is on the line instead */
export const TAIL_AS = { adler: { close: ['Too close. He is looking in his mirror.'], far: ['You are losing him.'], end: ['So that is the garage. Good work. I was never here.'], fail: ['He is gone. We start again tomorrow.'] } };
/** jobs the people of the story have for you between the steps: [id, who, variant, title, what, opens after] */
export const NIGHT_JOBS = [
  ['cruise', 'jo', '', 'NIGHT DRIVE', 'No plan, no clock. The phone rings when somebody needs a driver.', 'pa4'],
  ['taxi', 'bruno', 'taxi', 'NIGHT TAXI', 'From the taxi company to the caller to the door.', 'pa2'],
  ['truck', 'bruno', 'truck', 'THE NIGHT LORRY', "From the yard in the port to the customer's gate.", 'pa4'],
  ['courier', 'jo', 'courier', 'NIGHT COURIER', 'Load at the depot. Three parcels, three doors.', 'n1'],
  ['police', 'adler', 'police', 'NIGHT PATROL', 'Blue lights in Hamburg. Stop the speeders.', 'n7'],
];
/** every spoken line: [voice, text, mood], for the recordings */
export const MISSION_LINES = [...Object.values(MISSIONS).flatMap((m) => m.legs.map((l) => l.say).filter(Boolean)), ...Object.entries(TAIL_AS).flatMap(([who, l]) => Object.entries(l).flatMap(([k, q]) => q.map((x) => [who, x, k === 'end' ? 'smile' : 'angry'])))];
