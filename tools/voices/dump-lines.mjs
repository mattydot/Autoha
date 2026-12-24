// Lists every line the game can speak, with its speaker's voice id, as JSON for make_voices.py.
// node tools/voices/dump-lines.mjs > tools/voices/lines.json
import { CHAPTERS } from '../../src/story.js';
import { HOST_LINES, RIVAL_LINES, RIVAL_KIND, RIVAL_VOICE } from '../../src/comms.js';

const out = [], seen = new Set();
const add = (vid, raw, mood, kind) => { if (!/[a-zA-Z]/.test(raw)) return; const k = vid + '|' + raw; if (seen.has(k)) return; seen.add(k); out.push({ vid, raw, mood, kind }); };
for (const ch of CHAPTERS) for (const st of ch.steps) for (const sc of [...(st.intro || []), ...(st.outro || [])]) for (const ln of sc.lines || []) {
  const [who, raw, mood] = ln;
  if (who === 'you') for (const v of [0, 1, 2]) add('you' + v, raw, mood, 'story'); else add(who, raw, mood, 'story');
}
// the profile screen's voice preview
for (const v of [0, 1, 2]) add('you' + v, "Hi, I'm {name}.", 'smile', 'preview');
const moodOf = (key) => ({ combo: 'smile', near: 'smile', drift: 'smile', target: 'smile', record: 'smile', win: 'smile', escaped: 'smirk', crash: 'angry', wreck: 'sad', lose: 'sad', far: 'angry', busted: 'sad', police: 'angry', lead: 'smile', lost: 'angry', final: 'urgent', intro: 'smirk', red: 'smirk' }[key] || 'neutral');
for (const [host, lib] of Object.entries(HOST_LINES)) for (const [key, list] of Object.entries(lib)) for (const raw of list) add(host, raw, moodOf(key), 'radio');
// generic rivals, and cast members who can turn up as rivals, each with their kind's lines
const rivalVids = Object.entries(RIVAL_VOICE).map(([kind, vid]) => [vid, kind]);
for (const [key, kind] of Object.entries(RIVAL_KIND)) if (/^[a-z]+$/.test(key)) rivalVids.push([key, kind]);
for (const [vid, kind] of rivalVids) for (const [key, list] of Object.entries(RIVAL_LINES[kind])) for (const raw of list) add(vid, raw, moodOf(key), 'rival');
console.log(JSON.stringify(out, null, 1));
