// Career: euros earned per run buy cars and paint, and three daily missions
// pay a bonus. Everything is stored in the settings object (localStorage).
import { CARS } from './specs.js';

// what each car costs to unlock (the first two are free)
export const PRICES = { m3: 0, r6: 0, rs6: 1500, m5b: 2500, kay: 3000, dakar: 3500, xm: 4000, g4: 4500, maybach: 5000, gt3: 6500, gtb: 8000, v10: 9000, v12: 12000, w16: 20000 };
export const PAINT_PRICE = 300;
export const priceOf = (id) => PRICES[id] ?? 5000;

// mission templates: what to do, how much, and the reward
const POOL = [
  { id: 'near', stat: 'near', n: [12, 25], reward: [500, 900], text: 'Get {n} near misses' },
  { id: 'km', stat: 'km', n: [8, 20], reward: [400, 900], text: 'Drive {n} km' },
  { id: 'speed', stat: 'top', n: [250, 300], reward: [500, 1000], text: 'Reach {n} km/h', max: true },
  { id: 'land', stat: 'landKm', n: [3, 7], reward: [500, 900], text: 'Drive {n} km on country roads' },
  { id: 'town', stat: 'towns', n: [2, 4], reward: [500, 900], text: 'Drive through {n} villages' },
  { id: 'escape', stat: 'escapes', n: [1, 2], reward: [800, 1400], text: 'Escape the police {n}×' },
  { id: 'ticket', stat: 'tickets', n: [1, 1], reward: [500, 700], text: 'Get pulled over politely and take the ticket' },
  { id: 'exit', stat: 'exits', n: [2, 4], reward: [400, 800], text: 'Take {n} Autobahn exits' },
  { id: 'clean', stat: 'cleanKm', n: [5, 10], reward: [600, 1100], text: 'Drive {n} km in one run without damage', max: true },
];

// the modes' own missions: one or two of these are in every day's three
const MODE_POOL = [
  { id: 'drift', stat: 'driftRun', n: [8000, 20000], reward: [600, 1100], text: 'Score {n} points in one Drift run', max: true },
  { id: 'zones', stat: 'zones', n: [2, 5], reward: [500, 1000], text: 'Score {n} drift zones' },
  { id: 'fares', stat: 'fares', n: [2, 5], reward: [500, 1000], text: 'Complete {n} taxi fares' },
  { id: 'smooth', stat: 'smoothFares', n: [1, 3], reward: [700, 1200], text: '{n} taxi fares without a bump' },
  { id: 'deliver', stat: 'deliveries', n: [1, 3], reward: [600, 1100], text: 'Deliver {n} truck loads' },
  { id: 'meet', stat: 'meets', n: [1, 1], reward: [800, 1200], text: 'Follow the convoy leader to the meet' },
  { id: 'bounty', stat: 'bounties', n: [2, 4], reward: [600, 1100], text: 'Collect {n} bounties' },
  { id: 'arrest', stat: 'arrests', n: [2, 4], reward: [600, 1100], text: 'Make {n} arrests on patrol' },
  { id: 'ghost', stat: 'ghostWins', n: [1, 1], reward: [700, 1100], text: 'Beat a ghost on the country time attack' },
];

// stars per mode: bronze, silver and gold scores, each paid once
export const STARS = {
  autobahn: [10000, 30000, 70000], land: [5000, 15000, 35000], police: [2500, 7000, 14000], cannon: [6000, 16000, 30000], truck: [4000, 10000, 20000],
  taxi: [2500, 7000, 14000], drift: [10000, 30000, 60000], convoy: [8000, 14000, 20000], bounty: [4000, 10000, 18000], daily: [10000, 30000, 70000], attack: [5000, 7000, 8500],
  tandem: [8000, 22000, 45000], touge: [12000, 32000, 65000], dweek: [6000, 15000, 30000],
};
export const STAR_PAY = [400, 800, 1600];

// upgrades: three levels each of engine, tyres and brakes, per car. Dearer on dearer cars.
export const TUNE_PARTS = ['engine', 'tyres', 'brakes'];
export const TUNE_MAX = 3;
export const tunePrice = (id, lvl) => Math.round([1200, 2600, 4800][lvl] * (1 + priceOf(id) / 15000) / 50) * 50;
/** the car with its upgrades applied: engine +7% power a level, tyres +4.5% grip, brakes +10% bite */
export const STYLE_PRICE = { rim: 900, wing: 1600, liv: 1400, roof: 600 };
export function tunedSpec(spec, t) {
  const e = t?.engine || 0, y = t?.tyres || 0, b = t?.brakes || 0;
  if (!e && !y && !b) return spec;
  return { ...spec, ps: Math.round(spec.ps * (1 + 0.07 * e)), vmax: Math.round(spec.vmax * Math.cbrt(1 + 0.07 * e)), zeroTo100: Math.round(spec.zeroTo100 / (1 + 0.045 * e) * 10) / 10,
    grip: Math.round((spec.grip ?? 1) * (1 + 0.045 * y) * 1000) / 1000, brakeMul: 1 + 0.1 * b, tuned: { engine: e, tyres: y, brakes: b } };
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function seeded(seed) { let x = 0; for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; }; }

export class Career {
  constructor(settings, save) {
    this.st = settings; this.save = save;
    settings.money ??= 0; settings.owned ??= ['m3', 'r6']; settings.paints ??= {};
    if (!this.owns(CARS[settings.car]?.id)) settings.car = CARS.findIndex((c) => c.id === 'm3');
    this.daily();
  }
  spend(n) { if (this.st.money < n) return false; this.st.money -= n; this.save(); return true; }
  owns(id) { return priceOf(id) === 0 || this.st.owned.includes(id); }
  paintOwned(id, i) { return i === 0 || (this.st.paints[id] || []).includes(i); }
  buyCar(id) { const p = priceOf(id); if (this.owns(id) || this.st.money < p) return false; this.st.money -= p; this.st.owned.push(id); this.save(); return true; }
  buyPaint(id, i) { if (this.paintOwned(id, i) || this.st.money < PAINT_PRICE) return false; this.st.money -= PAINT_PRICE; (this.st.paints[id] ||= []).push(i); this.save(); return true; }
  /** garage styling per car: rim, wing and livery index (0 = stock); each choice is bought once per car */
  styleOf(id) { return { rim: 0, wing: 0, liv: 0, roof: 0, ...(this.st.style?.[id] || {}) }; }
  ownsStyle(id, key, i) { return i === 0 || !!this.st.styleOwned?.[id]?.includes(key + i); }
  setStyle(id, key, i) {
    if (!this.owns(id)) return false;
    if (!this.ownsStyle(id, key, i)) { const p = STYLE_PRICE[key]; if (this.st.money < p) return false; this.st.money -= p; ((this.st.styleOwned ||= {})[id] ||= []).push(key + i); }
    const s = this.styleOf(id); s[key] = i; (this.st.style ||= {})[id] = s; this.save(); return true;
  }
  tuneOf(id) { return { engine: 0, tyres: 0, brakes: 0, ...(this.st.tune?.[id] || {}) }; }
  buyTune(id, part) {
    const t = this.tuneOf(id), lvl = t[part]; if (!this.owns(id) || lvl >= TUNE_MAX) return false;
    const p = tunePrice(id, lvl); if (this.st.money < p) return false;
    this.st.money -= p; t[part] = lvl + 1; (this.st.tune ||= {})[id] = t; this.save(); return true;
  }
  /** stars for a run in mode `key`: returns { stars, fresh, pay, next } and pays for stars not had before */
  stars(key, score) {
    const T = STARS[key]; if (!T) return null; const had = this.st.stars?.[key] || 0, n = T.filter((x) => score >= x).length;
    let pay = 0; for (let k = had; k < n; k++) pay += STAR_PAY[k];
    if (n > had) { (this.st.stars ||= {})[key] = n; this.st.money += pay; this.save(); }
    return { stars: Math.max(n, had), got: n, fresh: Math.max(0, n - had), pay, next: T[Math.max(n, had)] ?? null };
  }
  starsOf(key) { return this.st.stars?.[key] || 0; }
  earn(n) { this.st.money += Math.max(0, Math.round(n)); this.save(); }
  /** euros for a run: about one euro per 8 points, plus a little for distance */
  payout(score, km) { return Math.round(score / 8 + km * 20); }

  // three missions a day, the same for everyone on that day
  daily() {
    const d = today(); if (this.st.missions?.day === d && this.st.missions.v === 2) return this.st.missions;
    const rnd = seeded(d), pool = [...POOL], modes = [...MODE_POOL], list = [], nMode = rnd() < 0.5 ? 1 : 2;
    while (list.length < 3) { const from = list.length < nMode ? modes : pool, t = from.splice((rnd() * from.length) | 0, 1)[0]; const k = rnd();
      list.push({ id: t.id, stat: t.stat, max: !!t.max, target: Math.round(t.n[0] + (t.n[1] - t.n[0]) * k), reward: Math.round((t.reward[0] + (t.reward[1] - t.reward[0]) * k) / 50) * 50, progress: 0, done: false, text: t.text }); }
    this.st.missions = { day: d, v: 2, list }; this.save(); return this.st.missions;
  }
  /** report progress: `add` for counters (km, near misses...), `max` for records within a run (top speed, clean km). Returns missions completed just now. */
  track(stat, value, mode = 'add') {
    const done = []; const m = this.daily();
    for (const q of m.list) { if (q.done || q.stat !== stat) continue;
      q.progress = q.max || mode === 'max' ? Math.max(q.progress, value) : q.progress + value;
      if (q.progress >= q.target) { q.done = true; q.progress = q.target; this.st.money += q.reward; done.push(q); } }
    if (done.length || stat === 'km' || Math.random() < 0.05) this.save();
    return done;
  }
}
