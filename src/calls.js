// The phone in Hamburg: who rings, what they want and what they say. Only words and numbers in here (the recording tool
// reads this file too); how a job plays out is in cityphone.js. Every spoken line is recorded: see tools/voices.
export const CALLERS = {
  bank: { vid: 'r_quiet', name: 'UNKNOWN NUMBER', role: 'No caller ID', col: '#e23b3b', look: { skin: 0, hair: 0, hairCol: 0, eyes: 0, top: 1, topCol: 0, hat: 1, glasses: 1 } },
  run: { vid: 'r_nervy', name: 'UNKNOWN NUMBER', role: 'Phone box', col: '#f0a63a', look: { skin: 1, hair: 6, hairCol: 1, eyes: 1, top: 1, topCol: 4 } },
  bag: { vid: 'r_easy', name: 'OLLI', role: 'Knows a guy', col: '#58c777', look: { skin: 0, hair: 3, hairCol: 2, eyes: 1, top: 1, topCol: 2, facial: 1 } },
  tail: { vid: 'r_sharp', name: 'FRAU BRANDT', role: 'Import & Export', col: '#b98cff', look: { skin: 1, hair: 6, hairCol: 0, eyes: 0, top: 2, topCol: 0, glasses: 2 } },
  blood: { vid: 'jo', name: 'JO', role: 'The garage', col: '#ffd60a', host: 'jo' },
  ship: { vid: 'r_easy', name: 'HAFENMEISTER', role: 'Terminal Altenwerder', col: '#4aa8ff', look: { skin: 0, hair: 1, hairCol: 4, eyes: 0, top: 1, topCol: 4, hat: 1 } },
  bet: { vid: 'r_loud', name: 'DENNIS', role: 'Big mouth', col: '#ff5a3c', look: { skin: 1, hair: 2, hairCol: 3, eyes: 2, top: 1, topCol: 6 } },
};
// say: what is spoken on the phone; task: the short explanation on the card
export const CALLS = {
  bank: { title: 'BANK JOB', task: 'Park outside the bank. Three masked men get in. Lose the police, then drive to the warehouse.', pay: 2400, risk: 3,
    say: ['Listen. Bank job. Park right outside the door and keep the engine running. Three men get in. You drive. Interested?'], no: ['Your choice. Forget this number.'],
    wait: ['Right place. Stay in the car. One minute.'], go: ['Go, go, go! Drive! Drive!'], cops: ['Police! Shake them off, man!'], clear: ["They're gone. Now the warehouse. Nice and slow."], end: ['Good driving. Your share is on the seat.'] },
  run: { title: 'ON THE RUN', task: 'Pick up a man the police are looking for and get him out of the city.', pay: 1000, risk: 2,
    say: ["Okay, okay, please don't hang up. The police are looking for me and I can't go home. Can you get me out of the city?"], no: ['Oh no. Okay. Okay. I will find somebody else.'],
    go: ['Thank you, thank you! Just drive, okay?'], cops: ["That's them! That's them, go!"], clear: ['Are they gone? I think they are gone.'], end: ['You saved my life. Here, take it. All of it.'] },
  bag: { title: 'NO QUESTIONS', task: 'Collect a bag and bring it to the drop. If a patrol car starts following you, lose it first.', pay: 700, risk: 1,
    say: ["Hey mate. There's a bag waiting for you. Pick it up, bring it where I tell you, and don't let a patrol car follow you. Easy money, eh?"], no: ['Fair play, mate. Maybe next time.'],
    go: ["That's the one. Don't look inside."], end: ['Lovely. Not a scratch. Same time tomorrow, eh?'] },
  tail: { title: 'FOLLOW THAT CAR', task: 'Follow the marked car to its hiding place. Stay between 25 and 130 metres behind it.', pay: 800, risk: 1,
    say: ['My business partner is stealing from me. He is leaving now. Follow his car, not too close, and find out where he goes.'], no: ['Then I will find somebody with more courage.'],
    close: ["You're too close. He will see you."], far: ["You're losing him!"], end: ['So that is where he hides it. Good work.'], fail: ['He is gone. That was a waste of my time.'] },
  blood: { title: 'BLOOD FOR THE CLINIC', task: 'Collect blood bags and bring them to the clinic, fast and without bumps.', pay: 600, risk: 0,
    say: ["Kid, do me a favour. The clinic needs blood bags and their driver has broken down. Quick and gentle, hm?"], no: ["Alright. I'll ask somebody else."],
    go: ["That's it. Go. And no potholes!"], end: ["They've got it. Proud of you, kid."] },
  // a text message, not a call: nobody speaks
  ship: { title: 'SHIPMENT', task: 'Drive to the container terminal, stop in front of the numbered container and bring the goods to the customer.', pay: 1500, risk: 0 },
  bet: { title: 'THE BET', task: 'Get across the city before the time runs out. The route is up to you.', pay: 500, risk: 1,
    say: ["I bet five hundred you can't cross the city in time. No excuses, man. You in?"], no: ['Ha! I knew it. Chicken!'],
    go: ['Clock is running! Go!'], end: ['No way. No way! Fine, take the money.'], fail: ['Ha! Too slow, man. You owe me.'] },
};
/** every spoken line: [voice, text, mood], for the recordings */
export const CALL_LINES = Object.entries(CALLS).flatMap(([k, c]) => ['say', 'no', 'wait', 'go', 'cops', 'clear', 'end', 'close', 'far', 'fail'].flatMap((w) => (c[w] || []).map((t) => [k === 'bank' && (w === 'go' || w === 'cops') ? 'r_loud' : CALLERS[k].vid, t, { go: 'urgent', cops: 'angry', end: 'smile', fail: 'angry', close: 'angry', far: 'angry' }[w] || 'neutral'])));
