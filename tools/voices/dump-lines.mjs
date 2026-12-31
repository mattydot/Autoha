// Lists every line the game can speak, with its speaker's voice id, as JSON for make_voices.py.
// node tools/voices/dump-lines.mjs > tools/voices/lines.json
import { CHAPTERS } from '../../src/story.js';
import { HOST_LINES, RIVAL_LINES, RIVAL_KIND, RIVAL_VOICE } from '../../src/comms.js';
import { DJS, LINKS, TRAFFIC, WEATHER, songLine } from '../../src/radio-talk.js';
import { CALL_LINES } from '../../src/calls.js';
import { MISSION_LINES } from '../../src/missions.js';
import { SONGS } from '../../src/music.js';

const out = [], seen = new Set();
const add = (vid, raw, mood, kind) => { if (!/[a-zA-Z]/.test(raw)) return; const k = vid + '|' + raw; if (seen.has(k)) return; seen.add(k); out.push({ vid, raw, mood, kind }); };
for (const ch of CHAPTERS) for (const st of ch.steps) for (const sc of [...(st.intro || []), ...(st.outro || [])]) for (const ln of sc.lines || []) {
  const [who, raw, mood] = ln;
  if (who === 'you') for (const v of [0, 1, 2]) add('you' + v, raw, mood, 'story'); else add(who, raw, mood, 'story');
}
const moodOf = (key) => ({ combo: 'smile', near: 'smile', drift: 'smile', target: 'smile', record: 'smile', win: 'smile', escaped: 'smirk', crash: 'angry', wreck: 'sad', lose: 'sad', far: 'angry', busted: 'sad', police: 'angry', lead: 'smile', lost: 'angry', final: 'urgent', intro: 'smirk', red: 'smirk' }[key] || 'neutral');
for (const [host, lib] of Object.entries(HOST_LINES)) for (const [key, list] of Object.entries(lib)) for (const raw of list) add(host, raw, moodOf(key), 'radio');
// generic rivals, and cast members who can turn up as rivals, each with their kind's lines
const rivalVids = Object.entries(RIVAL_VOICE).map(([kind, vid]) => [vid, kind]);
for (const [key, kind] of Object.entries(RIVAL_KIND)) if (/^[a-z]+$/.test(key)) rivalVids.push([key, kind]);
for (const [vid, kind] of rivalVids) for (const [key, list] of Object.entries(RIVAL_LINES[kind])) for (const raw of list) add(vid, raw, moodOf(key), 'rival');
for (const [vid, raw, mood] of CALL_LINES) add(vid, raw, mood, 'call');
for (const [vid, raw, mood] of MISSION_LINES) add(vid, raw, mood, 'mission');
// radio presenters: links, a line naming each song on their station, traffic and weather sentences
for (const [dj, d] of Object.entries(DJS)) {
  for (const raw of LINKS[dj]) add(dj, raw, 'smile', 'dj');
  for (const song of SONGS[d.station] || []) add(dj, songLine(dj, song), 'neutral', 'dj');
  for (const raw of [...TRAFFIC.open[dj], ...TRAFFIC.items, ...TRAFFIC.close[dj], ...WEATHER.open[dj], ...Object.values(WEATHER.items).flat(), ...WEATHER.close[dj]]) add(dj, raw, 'neutral', 'dj');
}
console.log(JSON.stringify(out, null, 1));
