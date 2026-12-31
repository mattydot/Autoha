// Story: "Nachtschicht". You arrive in Hamburg broke, work night fares and a lorry job for Bruno's haulage firm
// (the prologue), meet Jo, and end up racing Der Schatten, the driver who ran Jo off the road eight years
// ago and has not lost since. Part two: Herr Lenz, the man behind him, makes you his driver (taxi, a hot
// load, a bank getaway) until Kommissar Adler turns you; part three: your own haulage, taxi firm and race
// team. A prologue and seven chapters, thirty steps; every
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
  bruno: { name: 'Bruno', role: 'Spedition Bruno · haulage', col: '#e07a1a', look: { skin: 1, hair: 1, hairCol: 6, eyes: 1, top: 4, topCol: 3, facial: 2, shape: 1, lines: 2 }, opts: { accent: '#e07a1a' }, voice: { g: 'm', pitch: 0.7, rate: 0.95, k: 0 } },
  kaya: { name: 'Frau Kaya', role: 'Teilewerk Harburg', col: '#2d64b0', look: { skin: 3, hair: 4, hairCol: 0, eyes: 2, top: 5, topCol: 2, glasses: 2, shape: 2, lines: 1 }, opts: { accent: '#2d64b0' }, voice: { g: 'f', pitch: 1.0, rate: 1.0, k: 1 } },
  lenz: { name: 'Herr Lenz', role: 'Lenz Import · St. Pauli', col: '#c9a227', look: { skin: 1, hair: 0, hairCol: 0, eyes: 0, top: 5, topCol: 0, glasses: 1, shape: 0, lines: 1 }, opts: { accent: '#c9a227' }, voice: { g: 'm', pitch: 0.85, rate: 0.95, k: 0 } },
  schatten: { name: 'Der Schatten', role: '???', col: '#ff3b52', look: { top: 2, topCol: 8 }, opts: { helmet: true, accent: '#ff3b52' }, voice: { g: 'm', pitch: 0.5, rate: 0.82, k: 4 } },
};
export const MENTOR = CAST.jo;

const L = (who, text, mood) => [who, text, mood];

// story-only events (not on the career map): ev may be the event itself
const PRO = (id, name, mode, variant, goal, count, text, sub = '', city = 'Hamburg') => ({ id, city, lon: 9.99, lat: 53.55, name, mode, variant, sub, goal, count, need: 0, pay: 0, text, storyOnly: true });

/** a mission in the night city (missions.js) */
const CITY = (id, name, sub, text) => PRO(id, name, 'city', 'story', 1, 'mission', text, sub);

export const CHAPTERS = [
  { title: 'Arrival', sub: 'Three hundred euros and a cheap car', bg: 'autobahn', prologue: true, steps: [
    { id: 'pa1', ev: CITY('pa1', 'The Way In', 'arrive', "Drive into Hamburg at night and find Bruno's yard in the port."), pay: 300,
      intro: [{ bg: 'autobahn', mood: 'night', left: 'you', lines: [
        L('you', "Three hundred euros, a full tank and one cheap car. That's everything I own.", 'sad'),
        L('you', 'They say Hamburg is where the night racing starts. First, I need a job.', 'neutral'),
      ] }],
      outro: [{ bg: 'depot', mood: 'night', left: 'bruno', right: 'you', lines: [
        L('bruno', "You're the one who called about the night job? You look about twelve.", 'smirk'),
        L('you', 'I can drive anything with wheels.', 'neutral'),
        L('bruno', "Everyone says that. Tonight you drive fares in your own car. Ten percent is mine. Don't scare the customers.", 'neutral'),
      ] }] },
    { id: 'pa2', ev: PRO('pa2', 'Night Fares', 'land', 'taxi', 3, 'fares', 'Drive passengers round the edge of the city. Deliver {g} fares.'), pay: 600,
      outro: [{ bg: 'depot', mood: 'warm', left: 'bruno', right: 'you', lines: [
        L('bruno', 'Three fares and not one complaint. That never happens.', 'smile'),
        L('bruno', 'My lorry driver is sick. Tomorrow you take the big one. A parts run to Harburg.', 'neutral'),
        L('you', "A lorry? I've never driven a lorry.", 'sad'),
        L('bruno', 'Forty tonnes. Brake early. Then brake earlier.', 'smirk'),
      ] }] },
    { id: 'pa3', ev: PRO('pa3', 'The Parts Run', 'autobahn', 'truck', 1, 'drops', 'Take the lorry from the depot to Teilewerk Harburg. Deliver at the gate.'), pay: 900,
      intro: [{ bg: 'depot', mood: 'tense', left: 'bruno', right: 'you', lines: [
        L('bruno', 'Keys. Paperwork. The pallets go to Teilewerk Harburg. Take the exit they give you.', 'neutral'),
        L('you', 'And if I am late?', 'neutral'),
        L('bruno', 'Then you are not my driver any more.', 'angry'),
      ] }],
      outro: [{ bg: 'warehouse', mood: 'tense', left: 'kaya', right: 'you', lines: [
        L('kaya', "Spedition Bruno? You're forty minutes late, and this is the wrong pallet.", 'angry'),
        L('you', 'Wrong? It says Harburg, right here.', 'neutral'),
        L('kaya', "Read the label. St. Pauli. Engine parts for a garage, Jo's Werkstatt. Your boss mixed up the orders again.", 'smirk'),
        L('kaya', "Take them to Jo. Carefully. She's been waiting a week for these.", 'neutral'),
      ] }] },
    { id: 'pa4', ev: PRO('pa4', 'Delivery for Jo', 'autobahn', 'truck', 1, 'drops', "Bring the engine parts to Jo's garage. Deliver at the gate."), pay: 1200,
      outro: [{ bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('jo', 'My parts! A week late, but in one piece.', 'smile'),
        L('jo', 'You drive a lorry like it owes you money. Ever raced?', 'smirk'),
        L('you', "That's why I came to Hamburg.", 'neutral'),
        L('jo', 'Then come back when you have something worth racing.', 'neutral'),
      ] }] },
  ] },
  { title: 'Hamburg Nights', sub: 'A tired car and a lot to prove', bg: 'docks', steps: [
    { id: 'n1', ev: 'hh', goal: 5000, pay: 1000,
      intro: [
        { bg: 'docks', mood: 'night', left: 'you', lines: [L('you', 'Two weeks of night shifts. Two in the morning. And my engine just died.', 'sad')] },
        { bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
          L('jo', 'You again. The parts kid. That engine sounds like a bag of spanners.', 'smirk'),
          L('you', "Bruno's lorries pay the rent. But I came here to race.", 'neutral'),
          L('jo', 'The real racing starts on the Autobahn after midnight. For most people it ends there too.', 'neutral'),
          L('jo', "Tell you what. Score five thousand points out there tonight and I'll fix your car for free.", 'smile'),
        ] },
      ],
      outro: [{ bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('jo', 'Not bad. Not good either. But not bad.', 'smirk'),
        L('jo', "Your car's fixed. And somebody has been asking about you. Down at the meet.", 'neutral'),
      ] }] },
    { id: 'k1', ev: CITY('k1', 'Neon', 'neon', 'Pick up a stranger at the Goldkeller, lose the police and bring them to the fish market.'), pay: 1500,
      intro: [{ bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('jo', 'Before the meet, a favour. Somebody I know is stuck in a club on the Reeperbahn, and there are police at the back door.', 'neutral'),
        L('you', 'Who is it?', 'neutral'),
        L('jo', "Purple jacket. Doesn't say thank you. You'll get on.", 'smirk'),
      ] }],
      outro: [{ bg: 'docks', mood: 'night', left: 'krahe', right: 'you', lines: [
        L('krahe', 'You drive like the street belongs to you. It does not. It belongs to us.', 'smirk'),
        L('krahe', 'I am Krähe. Come to the meet. Funke needs somebody to shut him up.', 'neutral'),
      ] }] },
    { id: 'n2', street: 'drag', rival: { name: 'Funke', crew: 'NACHTFALKEN' }, pay: 1500,
      intro: [{ bg: 'meet', mood: 'tense', left: 'funke', right: 'you', lines: [
        L('funke', "So you're the new one, Digga? Nice car. Your mum lend it to you?", 'smirk'),
        L('you', 'Quarter mile. Right now.', 'angry'),
        L('funke', "Ha! The Nachtfalken don't lose to tourists. Watch the lights... if you can.", 'angry'),
      ] }],
      outro: [{ bg: 'meet', mood: 'night', left: 'funke', right: 'you', lines: [
        L('funke', "You jumped the light, Bruder. You must've!", 'angry'),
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
          L('krahe', 'Okay, new one. The Nachtfalken owe you one.', 'smile'),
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
    { id: 'k2', ev: CITY('k2', 'Closing Time', 'debts', 'Three bars, three envelopes, one night. Collect the money and bring it to the garage.'), pay: 2000,
      intro: [{ bg: 'meet', mood: 'night', left: 'krahe', right: 'you', lines: [
        L('krahe', 'You want the Wölfe to take you seriously? Then somebody has to know your name on the Kiez.', 'neutral'),
        L('krahe', 'Three bars. They bet against us, they lost, they forgot to pay. We go and remind them.', 'smirk'),
        L('you', 'And if they do not want to be reminded?', 'neutral'),
        L('krahe', 'That is why you stay in the car and I look unfriendly.', 'smile'),
      ] }],
      outro: [{ bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('jo', "There's an envelope full of cash on my workbench. Do I want to know?", 'neutral'),
        L('you', 'No.', 'smirk'),
        L('jo', "Then it's for new tyres. Viper is waiting for you.", 'smile'),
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
    { id: 'n7', ev: 'l', goal: 5, pay: 2000,
      intro: [{ bg: 'police', mood: 'tense', left: 'adler', right: 'you', lines: [
        L('adler', 'Evening. Kommissar Adler, Autobahnpolizei.', 'neutral'),
        L('adler', 'I know your car. I know your garage. And I know Jo.', 'smirk'),
        L('adler', "The Schatten's people are moving stolen cars down the A9. Help me take them off the road, and I forget your plates.", 'neutral'),
        L('you', 'And if I say no?', 'angry'),
        L('adler', 'Then I remember them.', 'smirk'),
      ] }],
      outro: [{ bg: 'police', mood: 'night', left: 'adler', right: 'you', lines: [
        L('adler', "Five fewer. That's more than my whole team did this month.", 'smile'),
        L('adler', "Don't make me regret this.", 'neutral'),
      ] }] },
    { id: 'k3', ev: CITY('k3', 'The Purple Club', 'shadow', "Wait outside the Nachtfalter, then follow the Schatten's man to his garage without being seen."), pay: 2500,
      intro: [{ bg: 'police', mood: 'night', left: 'adler', right: 'you', lines: [
        L('adler', 'One more thing. My officers all look like officers. You do not.', 'neutral'),
        L('adler', "A man called Nadel sits in the Nachtfalter every night. He runs the Schatten's garage. I want to know where it is.", 'neutral'),
        L('you', 'You want me to follow a racing driver. Quietly.', 'smirk'),
        L('adler', 'You are the only one who can keep up with him.', 'smile'),
      ] }],
      outro: [{ bg: 'docks', mood: 'tense', left: 'jo', right: 'you', lines: [
        L('jo', 'Somebody saw your car outside that garage. Be careful who you wait for in the dark.', 'sad'),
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
  { title: 'Der Schatten', sub: 'The driver nobody has beaten', bg: 'autobahn', boss: true, steps: [
    { id: 'n12', ev: 'm', goal: 6000, pay: 3000,
      intro: [
        { bg: 'garage', mood: 'tense', left: 'jo', right: 'you', lines: [
          L('jo', 'The Cannonball. Hamburg to Munich, against the clock, through the traffic.', 'neutral'),
          L('jo', 'Viper and the Wölfe will be on the A7. Adler has the police looking the other way. For one night.', 'smile'),
          L('jo', "Get to Munich in one piece. That's all I ask.", 'sad'),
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
        { title: 'NACHTSCHICHT', kick: 'END OF PART ONE', sub: 'Sunrise over the Alps', bg: 'dawn', mood: 'win' },
        { bg: 'garage', mood: 'win', left: 'jo', right: 'you', lines: [
          L('jo', 'You did it. You actually did it.', 'smile'),
          L('jo', "My silver car, back in my garage. I never thought I'd see it again.", 'smile'),
          L('jo', "Hamburg has a new name on the street now. Yours. Don't let it go to your head.", 'smirk'),
          L('you', 'Same time tomorrow?', 'smile'),
          L('jo', 'Same time tomorrow.', 'smile'),
        ] },
      ] },
  ] },
  // part two: Lenz, the man who paid the Schatten's bills, wants a new driver
  { title: 'Unterwelt', sub: 'Part two · Work for Herr Lenz', bg: 'docks', steps: [
    { id: 'u1', ev: PRO('u1', 'Black Cab', 'land', 'taxi', 3, 'fares', 'Drive three of Lenz\'s "guests". Fast, and no questions.', 'mob'), pay: 3000,
      intro: [
        { bg: 'garage', mood: 'tense', left: 'jo', right: 'you', lines: [
          L('jo', 'The landlord sold the building. The new owner wants three times the rent, or we are out by spring.', 'sad'),
          L('jo', 'His name is on the letter. Lenz Import, St. Pauli.', 'neutral'),
        ] },
        { bg: 'docks', mood: 'night', left: 'lenz', right: 'you', lines: [
          L('lenz', 'The driver who beat the Schatten. I paid his bills for eight years, you know. You cost me a lot of money.', 'smirk'),
          L('lenz', 'So now you work for me, and Jo keeps her garage. Simple.', 'neutral'),
          L('lenz', 'Tonight, a few of my guests need a taxi. They carry bags. You do not look in the bags.', 'neutral'),
        ] },
      ],
      outro: [{ bg: 'docks', mood: 'night', left: 'lenz', right: 'you', lines: [
        L('lenz', 'Quick and quiet. My guests liked you.', 'smile'),
        L('lenz', 'Next, a lorry. You know lorries, I hear. Bruno told me all about you.', 'smirk'),
      ] }] },
    { id: 'k4', ev: CITY('k4', 'Guest List', 'guest', "Fetch Lenz's accountant from the Basswerk and get him to the warehouse in one piece."), pay: 4000,
      intro: [{ bg: 'docks', mood: 'night', left: 'lenz', right: 'you', lines: [
        L('lenz', 'I own two clubs in this city. I hate the music, but people talk so freely when it is loud.', 'smirk'),
        L('lenz', 'One of my people has been talking tonight. Fetch him. He knows where every euro goes.', 'neutral'),
      ] }],
      outro: [{ bg: 'warehouse', mood: 'tense', left: 'lenz', right: 'you', lines: [
        L('lenz', 'He will take a long holiday now. Somewhere without a telephone.', 'smile'),
        L('you', 'I am a driver. Nothing else.', 'angry'),
        L('lenz', 'That is what they all say in the first week.', 'smirk'),
      ] }] },
    { id: 'u2', ev: PRO('u2', 'Hot Load', 'autobahn', 'truck', 2, 'drops', 'Two drops with a load nobody may see. If the police stop you, do not stop.', 'hot'), pay: 4000,
      intro: [{ bg: 'depot', mood: 'tense', left: 'bruno', right: 'you', lines: [
        L('bruno', 'Lenz pays me double to use my yard. I do not ask what is in the trailer, and neither do you.', 'sad'),
        L('bruno', 'There is a police check on the A1 tonight. If they wave you over, keep driving.', 'neutral'),
        L('you', 'In a forty tonne lorry?', 'angry'),
        L('bruno', 'Brake early. Then do not brake at all.', 'smirk'),
      ] }],
      outro: [{ bg: 'garage', mood: 'tense', left: 'jo', right: 'you', lines: [
        L('jo', 'Bruno called me. A police chase. In his lorry.', 'angry'),
        L('jo', 'Whatever Lenz is paying you, it is not enough. Get out while you still can.', 'sad'),
        L('you', 'If I get out, you lose the garage.', 'sad'),
      ] }] },
    { id: 'u3', ev: CITY('u3', 'The Job', 'job', 'Getaway driver. Park at the bank, wait for the men, lose the police and get to the warehouse.'), pay: 6000,
      intro: [{ bg: 'docks', mood: 'boss', left: 'lenz', right: 'you', lines: [
        L('lenz', 'Two men, a car park behind the bank, ten minutes past midnight. You drive. That is all.', 'neutral'),
        L('you', 'A bank. You said taxis and lorries.', 'angry'),
        L('lenz', 'And now I say a bank. Think of the garage.', 'smirk'),
      ] }],
      outro: [
        { bg: 'police', mood: 'tense', left: 'adler', right: 'you', lines: [
          L('adler', 'Nice driving tonight. We had six cars on you, and a helicopter.', 'neutral'),
          L('adler', "I know who you work for. I've wanted Lenz for ten years, and you are going to help me.", 'neutral'),
          L('adler', 'Or you go to prison for a bank you did not rob. Your choice.', 'smirk'),
        ] },
      ] },
    { id: 'u4', street: 'sprint', rival: { name: 'Kobra', crew: 'LENZ IMPORT' }, pay: 6000,
      intro: [{ bg: 'meet', mood: 'tense', left: 'lenz', right: 'you', lines: [
        L('lenz', 'My other driver, Kobra, thinks you talk to the police. I think he is jealous.', 'smirk'),
        L('lenz', 'Race him. If you win, you keep your job. If he wins, he keeps his.', 'neutral'),
      ] }],
      outro: [{ bg: 'meet', mood: 'night', left: 'lenz', right: 'you', lines: [
        L('lenz', 'There. Kobra was wrong about you. I am never wrong.', 'smile'),
        L('lenz', 'Tomorrow, the big one. Everything in the warehouse goes south, and you drive the car with my books in it.', 'neutral'),
      ] }] },
    { id: 'u5', ev: CITY('u5', 'Manhunt', 'manhunt', "Lenz's books are in your boot and the whole city is looking for you. Lose them, then bring the book to Adler."), pay: 10000,
      intro: [
        { bg: 'police', mood: 'tense', left: 'adler', right: 'you', lines: [
          L('adler', 'His accounts. Every bribe, every bank, every name. Bring me that book and he is finished.', 'neutral'),
          L('adler', 'But only I know you are on our side. To everyone else with a blue light, you are the getaway driver.', 'sad'),
        ] },
        { bg: 'autobahn', mood: 'boss', left: 'you', lines: [L('you', "Every police car in Germany. And I'm not allowed to get caught.", 'angry')] },
      ],
      outro: [
        { bg: 'police', mood: 'win', left: 'adler', right: 'you', lines: [
          L('adler', 'Lenz was arrested at the airport an hour ago. The book did the rest.', 'smile'),
          L('adler', 'His buildings go to auction. I hear one of them is a garage in St. Pauli.', 'smirk'),
        ] },
        { bg: 'garage', mood: 'win', left: 'jo', right: 'you', lines: [
          L('jo', 'The auction was this morning. Guess who bought the building.', 'smile'),
          L('jo', 'Bruno. He wants to retire, and he says the yard, the lorries and the garage are too much for an old man.', 'smirk'),
          L('jo', 'He wants to sell all of it. To you.', 'smile'),
        ] },
      ] },
  ] },
  // part three: your own company
  { title: 'Imperium', sub: 'Part three · Your name on the gate', bg: 'depot', boss: true, steps: [
    { id: 'e1', ev: PRO('e1', 'First Contract', 'autobahn', 'truck', 3, 'drops', 'Your first contract as the boss. Three drops, on time.'), pay: 6000,
      intro: [{ bg: 'depot', mood: 'warm', left: 'bruno', right: 'you', lines: [
        L('bruno', 'Twenty years I ran this yard. Now the sign says your name. Do not paint it pink.', 'smile'),
        L('bruno', 'Teilewerk Harburg wants a regular driver. Frau Kaya asked for you by name.', 'neutral'),
      ] }],
      outro: [{ bg: 'warehouse', mood: 'warm', left: 'kaya', right: 'you', lines: [
        L('kaya', 'On time, the right pallets, and not one broken box. I could get used to this.', 'smile'),
        L('kaya', 'Every week, the same run. I will sign the contract today.', 'neutral'),
      ] }] },
    { id: 'e2', ev: 'ms', goal: 8000, pay: 6000,
      intro: [{ bg: 'meet', mood: 'night', left: 'funke', right: 'you', lines: [
        L('funke', 'Word is you need drivers. The Nachtfalken need money. Sounds like a deal to me.', 'smirk'),
        L('funke', 'Lead us to the meet in Münster. If we can follow you, we can work for you.', 'neutral'),
      ] }],
      outro: [{ bg: 'meet', mood: 'warm', left: 'krahe', right: 'you', lines: [
        L('krahe', 'Funke never follows anyone. He followed you for twenty kilometres.', 'smile'),
        L('krahe', 'The Nachtfalken drive for your company now. Fares by night, lorries by day.', 'neutral'),
      ] }] },
    { id: 'e3', ev: PRO('e3', 'Night Service', 'land', 'taxi', 5, 'fares', 'Your taxi firm opens tonight. Show the new drivers how it is done: {g} fares.'), pay: 6000,
      intro: [{ bg: 'garage', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('jo', 'A garage, a haulage yard, and now a taxi firm. Should I call you boss?', 'smirk'),
        L('you', 'Call me when the coffee is ready.', 'smile'),
      ] }],
      outro: [{ bg: 'docks', mood: 'warm', left: 'jo', right: 'you', lines: [
        L('jo', 'Look at that. Your cars, all over the city, all night.', 'smile'),
        L('jo', 'One more thing. Mika called. The Alpine Crown is next month, and the winner gets a factory team.', 'neutral'),
      ] }] },
    { id: 'e4', ev: 'gap', goal: 20000, pay: 15000,
      intro: [{ bg: 'pass', mood: 'boss', left: 'mika', right: 'you', lines: [
        L('mika', 'The Alpine Crown. The best drivers in Europe, the hardest roads in the Alps.', 'neutral'),
        L('mika', 'Win this, and your company has a race team. Lose it, and you still have the best taxi firm in Hamburg.', 'smile'),
        L('you', "I didn't come this far to drive taxis.", 'angry'),
      ] }],
      outro: [
        { title: 'IMPERIUM', kick: 'THE END', sub: 'From three hundred euros to your own name on the gate', bg: 'dawn', mood: 'win' },
        { bg: 'depot', mood: 'win', left: 'bruno', right: 'you', lines: [
          L('bruno', 'I remember a kid with three hundred euros and a cheap car. Look at you now.', 'smile'),
        ] },
        { bg: 'garage', mood: 'win', left: 'jo', right: 'you', lines: [
          L('jo', 'The garage is safe, the drivers are paid, and the trophy is on my bench.', 'smile'),
          L('jo', 'Same time tomorrow, boss?', 'smirk'),
          L('you', 'Same time tomorrow.', 'smile'),
        ] },
      ] },
  ] },
];

export const STEPS = CHAPTERS.flatMap((c, ci) => c.steps.map((s, k) => ({ ...s, chapter: ci, n: k })));
export const CHAPTER_PAY = 5000;

// the title card that opens a chapter
/** 'PROLOGUE' or 'CHAPTER n' (the prologue comes before chapter 1) */
export const chapterKick = (ci) => (CHAPTERS[ci].prologue ? 'PROLOGUE' : `CHAPTER ${ci}`);
export function chapterCard(ci) { const c = CHAPTERS[ci]; return { title: c.title, kick: chapterKick(ci), sub: c.sub, bg: c.bg, mood: c.boss ? 'boss' : 'night' }; }

export class Story {
  constructor(settings, save, camp) {
    this.st = settings; this.save = save; this.camp = camp; settings.story ??= { done: [] };
    // players already into the story when the prologue came out start where they were
    const d = settings.story.done; if (d.length && !d.includes('pa1')) d.push('pa1', 'pa2', 'pa3', 'pa4');
    // the same for the missions added later: nobody is sent back, they can be played from the story screen
    const last = STEPS.reduce((k, q, i) => (d.includes(q.id) ? i : k), -1); STEPS.forEach((q, i) => { if (i < last && !d.includes(q.id) && /^k\d/.test(q.id)) d.push(q.id); });
  }
  done(s) { return this.st.story.done.includes(s.id); }
  /** the next step to play (null when the story is finished) */
  current() { return STEPS.find((s) => !this.done(s)) || null; }
  /** steps open to play: every done step, and the current one */
  open(s) { const c = this.current(); return this.done(s) || s === c; }
  chapterDone(ci) { return CHAPTERS[ci].steps.every((s) => this.done(s)); }
  /** the career event a step runs, with the story's target */
  event(s) { if (!s.ev) return null; const e = typeof s.ev === 'object' ? s.ev : EVENTS.find((q) => q.id === s.ev); return e ? { ...e, goal: s.goal ?? e.goal, story: true } : null; }
  progress() { return STEPS.filter((s) => this.done(s)).length; }
  /** a story run is over: returns { first, chapterUp } when the step was won */
  win(s) {
    if (this.st.story.done.includes(s.id)) return { first: false };
    const was = this.chapterDone(s.chapter);
    this.st.story.done.push(s.id); this.save();
    return { first: true, chapterUp: !was && this.chapterDone(s.chapter) };
  }
}
