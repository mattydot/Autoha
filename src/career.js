// Career: euros earned per run buy cars and paint, and three daily missions
// pay a bonus. Everything is stored in the settings object (localStorage).
import { CARS } from './specs.js';

// what each car costs. You start with one of the three starters (picked free); the fast cars are a long climb.
export const PRICES = { golfo: 4500, drei: 5500, d250: 4000, gti: 10000, drei330: 14000, s4: 19000, c32: 26000, e46: 34000,
  r6: 38000, m3: 45000, rs6: 70000, m5b: 85000, kay: 90000, xm: 100000, dakar: 110000, g4: 120000, maybach: 150000, gt3: 160000, gtb: 180000,
  v10: 220000, v12: 350000, w16: 1500000 };
export const STARTERS = ['golfo', 'drei', 'd250'];
export const PAINT_PRICE = 300;
export const priceOf = (id) => PRICES[id] ?? 50000;

// mission templates: what to do, how much, and the reward
const POOL = [
  { id: 'near', stat: 'near', n: [12, 25], reward: [500, 900], text: 'Get {n} near misses' },
  { id: 'km', stat: 'km', n: [8, 20], reward: [400, 900], text: 'Drive {n} km' },
  { id: 'speed', stat: 'top', n: [165, 200], reward: [500, 1000], text: 'Reach {n} km/h', max: true },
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
  { id: 'deliver', stat: 'deliveries', n: [1, 3], reward: [600, 1100], text: 'Deliver {n} truck loads' },
  { id: 'meet', stat: 'meets', n: [1, 1], reward: [800, 1200], text: 'Follow the convoy leader to the meet' },
  { id: 'bounty', stat: 'bounties', n: [2, 4], reward: [600, 1100], text: 'Collect {n} bounties' },
  { id: 'arrest', stat: 'arrests', n: [2, 4], reward: [600, 1100], text: 'Make {n} arrests on patrol' },
  { id: 'ghost', stat: 'ghostWins', n: [1, 1], reward: [700, 1100], text: 'Beat a ghost on the country time attack' },
];

// stars per mode: bronze, silver and gold scores, each paid once
export const STARS = {
  autobahn: [10000, 30000, 70000], land: [5000, 15000, 35000], police: [2500, 7000, 14000], cannon: [6000, 16000, 30000], truck: [4000, 10000, 20000],
  drift: [10000, 30000, 60000], convoy: [8000, 14000, 20000], bounty: [4000, 10000, 18000], daily: [10000, 30000, 70000], attack: [5000, 7000, 8500],
  tandem: [8000, 22000, 45000], touge: [12000, 32000, 65000], dweek: [6000, 15000, 30000], city: [3000, 8000, 16000], taxi: [4000, 9000, 16000], courier: [3500, 6000, 8500],
};
export const STAR_PAY = [400, 800, 1600];

// Tuning: real parts, each with its real kind of effect. Levels per part; prices grow with the car's value.
//   intake   air filter + sports exhaust    +5 % power
//   ecu      remap                          +5 % (non-turbo) or +20 % (turbo / supercharged)
//   turbo    turbo kit, stage 2 / stage 3   non-turbo +40 % / +65 %; turbo cars a bigger turbo +18 % / +32 %
//   gearbox  short ratios                   quicker off the line (0-100 about 8 % less), top speed -3 %
//   weight   seats out, carbon bonnet       -4 % mass a level
//   tyres    road / sport / semi-slick      +4.5 % grip a level (tyre wear works as before)
//   brakes   pads / discs / big kit         +10 % bite a level
export const TUNE = {
  intake: { max: 1, base: [600] }, ecu: { max: 1, base: [900] }, turbo: { max: 2, base: [4500, 7000] }, gearbox: { max: 1, base: [2000] },
  weight: { max: 2, base: [1500, 3000] }, tyres: { max: 3, base: [300, 800, 1400] }, brakes: { max: 3, base: [600, 1200, 2200] },
};
export const TUNE_PARTS = Object.keys(TUNE);
export const tuneMax = (part) => TUNE[part].max;
export const tunePrice = (id, part, lvl) => Math.round(TUNE[part].base[lvl] * (1 + Math.sqrt(priceOf(id)) / 150) / 50) * 50;
export const forced = (spec) => /turbo|supercharg|kompressor/i.test(spec.engine || '');
/** power multiplier from the engine parts */
export function powerMul(spec, t) {
  const f = forced(spec), turbo = t.turbo || 0;
  return (1 + 0.05 * (t.intake || 0)) * (1 + (t.ecu ? (f ? 0.2 : 0.05) : 0)) * (1 + (f ? [0, 0.18, 0.32] : [0, 0.4, 0.65])[turbo]);
}
export const STYLE_PRICE = { rim: 900, wing: 1600, liv: 1400, roof: 600, neon: 1200, nos: 3500 };
/** the car with its parts fitted */
export function tunedSpec(spec, t) {
  if (!t || !TUNE_PARTS.some((p) => t[p])) return spec;
  const pm = powerMul(spec, t), mm = 1 - 0.04 * (t.weight || 0), g = t.gearbox ? 1 : 0;
  // 0-100 from the power to weight change (roughly with its square root), the gearbox on top
  const k = Math.sqrt(pm / mm);
  return { ...spec, ps: Math.round(spec.ps * pm), mass: Math.round(spec.mass * mm), vmax: Math.round(spec.vmax * Math.cbrt(pm) * (1 - 0.03 * g)),
    zeroTo100: Math.round(spec.zeroTo100 / k * (1 - 0.08 * g) * 10) / 10,
    cal: spec.cal ? { ...spec.cal, kL: spec.cal.kL * (1 + 0.09 * g) } : spec.cal,
    grip: Math.round((spec.grip ?? 1) * (1 + 0.045 * (t.tyres || 0)) * 1000) / 1000, brakeMul: 1 + 0.1 * (t.brakes || 0), tuned: { ...t } };
}
/** the old three-level engine upgrade, as parts */
export function fromLegacy(t) {
  if (!t || t.engine === undefined) return t;
  const { engine: e, ...rest } = t;
  return { ...rest, intake: e >= 1 ? 1 : 0, ecu: e >= 2 ? 1 : 0, turbo: e >= 3 ? 1 : 0 };
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function seeded(seed) { let x = 0; for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; }; }

export class Career {
  constructor(settings, save) {
    this.st = settings; this.save = save;
    // a new player owns nothing until they pick a starter; existing players keep every car they had
    // (the M-Drei and R-Sechs used to be free, so they are added to what they own)
    if (!settings.owned) { settings.owned = []; settings.starter ??= 'pick'; }
    else if (!settings.v135) { for (const id of ['m3', 'r6']) if (!settings.owned.includes(id)) settings.owned.push(id); settings.starter ??= 'gift'; }
    settings.v135 = 1;
    settings.money ??= 0; settings.paints ??= {};
    if (settings.tune) for (const id in settings.tune) settings.tune[id] = fromLegacy(settings.tune[id]);
    if (!this.owns(CARS[settings.car]?.id)) settings.car = Math.max(0, CARS.findIndex((c) => c.id === (settings.owned[0] || 'golfo')));
    this.daily();
  }
  spend(n) { if (this.st.money < n) return false; this.st.money -= n; this.save(); return true; }
  owns(id) { return priceOf(id) === 0 || this.st.owned.includes(id); }
  paintOwned(id, i) { return i === 0 || (this.st.paints[id] || []).includes(i); }
  buyCar(id) { const p = priceOf(id); if (this.owns(id) || this.st.money < p) return false; this.st.money -= p; this.st.owned.push(id); this.save(); return true; }
  buyPaint(id, i) { if (this.paintOwned(id, i) || this.st.money < PAINT_PRICE) return false; this.st.money -= PAINT_PRICE; (this.st.paints[id] ||= []).push(i); this.save(); return true; }
  /** garage styling per car: rim, wing and livery index (0 = stock); each choice is bought once per car */
  styleOf(id) { return { rim: 0, wing: 0, liv: 0, roof: 0, neon: 0, nos: 0, ...(this.st.style?.[id] || {}) }; }
  ownsStyle(id, key, i) { return i === 0 || !!this.st.styleOwned?.[id]?.includes(key + i); }
  setStyle(id, key, i) {
    if (!this.owns(id)) return false;
    if (!this.ownsStyle(id, key, i)) { const p = STYLE_PRICE[key]; if (this.st.money < p) return false; this.st.money -= p; ((this.st.styleOwned ||= {})[id] ||= []).push(key + i); }
    const s = this.styleOf(id); s[key] = i; (this.st.style ||= {})[id] = s; this.save(); return true;
  }
  /** the free starter car (once) */
  pickStarter(id) { if (!STARTERS.includes(id)) return false; if (!this.st.owned.includes(id)) this.st.owned.push(id); this.st.starter = id; this.st.car = CARS.findIndex((c) => c.id === id); this.save(); return true; }
  tuneOf(id) { const t = { ...(this.st.tune?.[id] || {}) }; for (const p of TUNE_PARTS) t[p] ??= 0; return t; }
  buyTune(id, part) {
    const t = this.tuneOf(id), lvl = t[part]; if (!this.owns(id) || !TUNE[part] || lvl >= TUNE[part].max) return false;
    const p = tunePrice(id, part, lvl); if (this.st.money < p) return false;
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
    const d = today(); if (this.st.missions?.day === d && this.st.missions.v === 3) return this.st.missions;
    const rnd = seeded(d), pool = [...POOL], modes = [...MODE_POOL], list = [], nMode = rnd() < 0.5 ? 1 : 2;
    while (list.length < 3) { const from = list.length < nMode ? modes : pool, t = from.splice((rnd() * from.length) | 0, 1)[0]; const k = rnd();
      list.push({ id: t.id, stat: t.stat, max: !!t.max, target: Math.round(t.n[0] + (t.n[1] - t.n[0]) * k), reward: Math.round((t.reward[0] + (t.reward[1] - t.reward[0]) * k) / 50) * 50, progress: 0, done: false, text: t.text }); }
    this.st.missions = { day: d, v: 3, list }; this.save(); return this.st.missions;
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
