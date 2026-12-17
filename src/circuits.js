// Circuit modes beyond a single race: the championship (CUP), the weekly challenge and ghost codes.
//  - CUP: a season of 8 rounds, one on each circuit, against the same 7 drivers. Points 25-18-15-12-10-8-6-4.
//    Only a finished race counts: a wreck means that round is run again. Some rounds are wet.
//  - WEEKLY: each week one circuit and one car (a loaner, as it comes from the factory), the same for every
//    player. Bronze, silver and gold lap times pay once per week.
//  - Ghost codes: the best lap on a circuit packed into a short text code that can be sent to a friend, who
//    then races against that lap in time trial.
import { TRACKS, AI_NAMES } from './track.js';
import { CARS } from './cars.js';

export const CUP_POINTS = [25, 18, 15, 12, 10, 8, 6, 4];
export const CUP_PRIZE = [20000, 10000, 6000];
export const WEEK_PRIZE = [1500, 3000, 6000];   // bronze, silver, gold
const AI_CARS = ['m3', 'rs6', 'v10', 'v12', 'gt3', 'gtb', 'r6', 'm5b', 'w16', 'dakar'];

const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** a new season: the circuits in a shuffled order, a fixed field of 7 drivers, 2 or 3 wet rounds */
export function newSeason(seed = Date.now()) {
  const R = rng(seed & 0x7fffffff), order = TRACKS.map((t) => t.id);
  for (let i = order.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  const names = [...AI_NAMES].sort(() => R() - 0.5).slice(0, 7);
  // a spread of pace: one or two drivers who win races, a midfield, and a couple at the back
  const drivers = names.map((name, k) => ({ name, kind: AI_CARS[(R() * AI_CARS.length) | 0], skill: 0.955 - k * 0.018 + R() * 0.02 }));
  const wet = order.map(() => R() < 0.3);
  return { order, drivers, wet, round: 0, pts: Object.fromEntries([['YOU', 0], ...names.map((n) => [n, 0])]), results: [], done: false, paid: false };
}

/** the season after a finished race: points from the finishing order (names, the player as 'YOU') */
export function scoreRound(cup, order) {
  const res = order.map((name, k) => ({ name, pts: CUP_POINTS[k] || 0 }));
  for (const r of res) cup.pts[r.name] = (cup.pts[r.name] || 0) + r.pts;
  cup.results.push({ track: cup.order[cup.round], pos: order.indexOf('YOU') + 1 });
  cup.round++; if (cup.round >= cup.order.length) cup.done = true;
  return res;
}

/** championship table, best first (ties: the player ahead of the AI, then by name) */
export function cupTable(cup) {
  return Object.entries(cup.pts).map(([name, pts]) => ({ name, pts })).sort((a, b) => b.pts - a.pts || (a.name === 'YOU' ? -1 : b.name === 'YOU' ? 1 : a.name.localeCompare(b.name)));
}

/** this week's challenge (weeks start on Monday, the same for everyone) */
export function thisWeek(now = Date.now()) {
  const week = Math.floor((now / 864e5 - 4) / 7);
  let h = Math.imul(week ^ 0x5bd1e995, 2654435761) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  const track = TRACKS[h % TRACKS.length].id, car = (h >>> 7) % CARS.length;
  return { week, track, car };
}
/** medal from a lap time: 0 none, 1 bronze, 2 silver, 3 gold */
export function medalFor(t, targets) { if (!targets || !(t > 0)) return 0; return t <= targets[2] ? 3 : t <= targets[1] ? 2 : t <= targets[0] ? 1 : 0; }
export const MEDALS = ['', '🥉', '🥈', '🥇'];

/* ---------------------------- ghost codes ---------------------------- */
// A lap is samples of x, s (0.1 m) and heading (0.001 rad) every 0.1 s. For the code it is thinned to
// every 0.2 s, stored as differences in 16-bit integers, deflated and written as base64url text.
const PREFIX = 'AR1.';
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function pipe(u8, stream) { const r = new Blob([u8]).stream().pipeThrough(stream); return new Uint8Array(await new Response(r).arrayBuffer()); }

export async function encodeGhost(track, g) {
  const p = g.p, n = Math.floor(p.length / 3), step = g.step || 0.1, k = step < 0.15 ? 2 : 1, m = Math.ceil(n / k);
  // the first sample goes in the header (a circuit is kilometres across: too big for 16 bits)
  let px = Math.round(p[0] * 10), ps = Math.round(p[1] * 10), pp = Math.round(p[2] * 1000);
  const head = new TextEncoder().encode(JSON.stringify({ t: track, c: g.car, time: Math.round(g.time * 1000), st: step * k, n: m, o: [px, ps, pp] }));
  const body = new Int16Array(m * 3);
  for (let j = 0; j < m; j++) {
    const i = Math.min(n - 1, j * k), x = Math.round(p[i * 3] * 10), s = Math.round(p[i * 3 + 1] * 10), a = Math.round(p[i * 3 + 2] * 1000);
    body[j * 3] = x - px; body[j * 3 + 1] = s - ps; body[j * 3 + 2] = a - pp; px = x; ps = s; pp = a;
  }
  const raw = new Uint8Array(2 + head.length + body.byteLength); raw[0] = head.length & 255; raw[1] = head.length >> 8;
  raw.set(head, 2); raw.set(new Uint8Array(body.buffer), 2 + head.length);
  return PREFIX + b64(await pipe(raw, new CompressionStream('deflate-raw')));
}

/** a ghost from a code: { track, car, time, step, p } or throws */
export async function decodeGhost(code) {
  code = code.trim().replace(/\s+/g, ''); const at = code.indexOf(PREFIX); if (at < 0) throw new Error('not a ghost code');
  const raw = await pipe(unb64(code.slice(at + PREFIX.length)), new DecompressionStream('deflate-raw'));
  const hl = raw[0] | (raw[1] << 8), h = JSON.parse(new TextDecoder().decode(raw.subarray(2, 2 + hl)));
  if (!TRACKS.some((t) => t.id === h.t) && !/^(d?stage|hill):\d+$/.test(h.t)) throw new Error('unknown circuit');   // a circuit, or a country time-attack stage
  const off = 2 + hl, body = new Int16Array(raw.slice(off, off + h.n * 6).buffer), p = new Array(h.n * 3);
  let [x, s, a] = h.o || [0, 0, 0];
  for (let j = 0; j < h.n; j++) { x += body[j * 3]; s += body[j * 3 + 1]; a += body[j * 3 + 2]; p[j * 3] = x / 10; p[j * 3 + 1] = s / 10; p[j * 3 + 2] = a / 1000; }
  const car = CARS.some((c) => c.id === h.c) ? h.c : CARS[0].id;
  return { track: h.t, car, time: h.time / 1000, step: h.st, p };
}
