// Career map of Germany and car clubs.
// Events sit on real cities; each one launches an existing mode with a target. Stars from the modes and
// events won unlock more of the map. Joining a club earns rep from wins; rank unlocks club paint, a club
// livery and club rims. Clubs and events are fictional; the places are real.

import { BOSSES } from './rivals.js';
// a rough outline of Germany (lon, lat), clockwise from the Dutch border on the North Sea
export const GERMANY = [
  [7.0, 53.65], [7.9, 53.75], [8.6, 53.9], [8.85, 54.2], [8.6, 54.55], [8.55, 54.9], [9.4, 54.83], [10.0, 54.65], [10.95, 54.42],
  [10.85, 54.0], [11.5, 54.05], [12.3, 54.35], [13.1, 54.55], [13.65, 54.6], [14.25, 53.92], [14.4, 53.3], [14.15, 52.85], [14.65, 52.55],
  [14.75, 52.05], [14.6, 51.55], [15.0, 51.1], [14.8, 50.85], [14.3, 50.95], [13.4, 50.62], [12.3, 50.2], [12.5, 49.8], [13.0, 49.3],
  [13.85, 48.75], [13.45, 48.55], [13.0, 48.25], [12.8, 47.7], [13.0, 47.5], [12.2, 47.65], [11.1, 47.4], [10.5, 47.5], [10.0, 47.6],
  [9.6, 47.53], [8.6, 47.75], [7.6, 47.58], [7.6, 48.1], [8.2, 48.98], [7.0, 49.15], [6.4, 49.45], [6.5, 50.3], [6.1, 50.72],
  [5.95, 51.0], [6.2, 51.5], [6.8, 51.9], [6.95, 52.4], [7.05, 52.65], [7.2, 53.2],
];
/** map coordinates: 0..100 wide, about 0..128 tall */
export function project(lon, lat) { return [(lon - 5.6) * 0.629 * 11.3, (55.15 - lat) * 11.3]; }
export const MAP_H = 92;

// mode: 'autobahn' | 'land' | 'track'; goal: score to reach (or best position for 'pos')
export const EVENTS = [
  { id: 'hh', city: 'Hamburg', lon: 9.99, lat: 53.55, name: 'Harbour Sprint', mode: 'autobahn', variant: '', goal: 9000, need: 0, pay: 800, text: 'Open Autobahn out of Hamburg. Score {g} points.' },
  { id: 'hb', city: 'Bremen', lon: 8.8, lat: 53.08, name: 'Freight Run', mode: 'autobahn', variant: 'truck', goal: 4000, need: 0, pay: 800, text: 'Haul a load across the north. Score {g} points in the truck.' },
  { id: 'h', city: 'Hannover', lon: 9.73, lat: 52.37, name: 'Heath Roads', mode: 'land', variant: '', goal: 5000, need: 1, pay: 900, text: 'Country roads south of Hannover. Score {g} points.' },
  { id: 'b', city: 'Berlin', lon: 13.4, lat: 52.52, name: 'Berliner Ring', mode: 'autobahn', variant: '', goal: 12000, need: 2, pay: 1000, text: 'Round the Berliner Ring at full speed. Score {g} points.' },
  { id: 'k', city: 'Köln', lon: 6.96, lat: 50.94, name: 'Rhine Patrol', mode: 'autobahn', variant: 'police', goal: 3, count: 'arrests', need: 3, pay: 1000, text: 'Patrol the Autobahn and pull over {g} speeders.' },
  { id: 'ms', city: 'Münster', lon: 7.63, lat: 51.96, name: 'Crew Convoy', mode: 'autobahn', variant: 'convoy', goal: 8000, need: 4, pay: 1100, text: 'Follow the crew leader to the meet. Score {g} points.' },
  { id: 'l', city: 'Leipzig', lon: 12.37, lat: 51.34, name: 'East Bounty', mode: 'autobahn', variant: 'bounty', goal: 3, count: 'caught', need: 5, pay: 1200, text: 'Wanted cars on the A9. Take down {g} of them.' },
  { id: 'f', city: 'Frankfurt', lon: 8.68, lat: 50.11, name: 'Main Line', mode: 'autobahn', variant: '', goal: 25000, need: 7, pay: 1400, text: 'The busy roads round Frankfurt. Score {g} points.' },
  { id: 'nr', city: 'Nürburg', lon: 6.95, lat: 50.34, name: 'Eifel Podium', mode: 'track', track: 'nuerburgring', goal: 3, need: 8, pay: 1600, text: 'Race at the Nürburgring GP. Finish in the top {g}.' },
  { id: 'dd', city: 'Dresden', lon: 13.74, lat: 51.05, name: 'Elbe Slide', mode: 'land', variant: 'drift', goal: 14000, need: 9, pay: 1500, text: 'Drift the valley roads. Score {g} points.' },
  { id: 'hk', city: 'Hockenheim', lon: 8.57, lat: 49.33, name: 'Stadium Win', mode: 'track', track: 'hockenheim', goal: 1, need: 11, pay: 2000, text: 'Win the race at the Hockenheimring.' },
  { id: 's', city: 'Stuttgart', lon: 9.18, lat: 48.78, name: 'Twin Slide', mode: 'land', variant: 'drift', sub: 'tandem', goal: 12000, need: 12, pay: 1800, text: 'Tandem drift behind the lead car. Score {g} points.' },
  { id: 'fr', city: 'Freiburg', lon: 7.85, lat: 47.99, name: 'Black Forest Touge', mode: 'land', variant: 'drift', sub: 'touge', goal: 18000, need: 14, pay: 2200, text: 'A mountain pass after dark. Score {g} points.' },
  { id: 'n', city: 'Nürnberg', lon: 11.08, lat: 49.45, name: 'Franconia Attack', mode: 'land', variant: 'attack', goal: 5000, need: 16, pay: 2000, text: 'The weekly stage, no traffic. Score {g} points.' },
  { id: 'm', city: 'München', lon: 11.58, lat: 48.14, name: 'Cannonball Finale', mode: 'autobahn', variant: 'cannon', goal: 12000, need: 19, pay: 3000, text: 'Hamburg to Munich against the clock. Score {g} points.' },
  { id: 'ost', city: 'Oberstdorf', lon: 10.28, lat: 47.41, name: 'Allgäu Hill Climb', mode: 'land', variant: 'hill', goal: 6000, need: 17, pay: 2400, text: "This week's mountain stage. Score {g} points (a time under 2:40)." },
  ...BOSSES.map((b) => ({ id: b.id, city: b.city, lon: b.lon, lat: b.lat, name: `Boss · ${b.name}`, mode: 'land', variant: 'duel', boss: b.id, goal: 1, need: b.need, pay: b.pay, text: `${b.name} races you one-on-one over 3 km of Landstraße. Win and the car is yours.` })),
  { id: 'gap', city: 'Garmisch', lon: 11.1, lat: 47.49, name: 'Alpine Crown', mode: 'land', variant: '', goal: 30000, need: 23, pay: 4000, text: 'The final event in the Alps. Score {g} points.' },
];

export const CLUBS = [
  { id: 'nord', name: 'NORDLICHT CREW', home: ['hh', 'hb', 'h', 'kiel'], col: 0x6f4cff, hex: '#6f4cff', motto: 'Night runs on the northern Autobahn.' },
  { id: 'rhein', name: 'RHEIN RUNNERS', home: ['k', 'ms', 'f', 'nr', 'dus'], col: 0x1f8cff, hex: '#1f8cff', motto: 'Fast, clean and always on time.' },
  { id: 'elbe', name: 'ELBE KINGS', home: ['b', 'l', 'dd', 'md'], col: 0x18b06a, hex: '#18b06a', motto: 'Big rings, big bounty, big slides.' },
  { id: 'alpen', name: 'ALPEN SLIDERS', home: ['s', 'fr', 'n', 'm', 'gap', 'hk', 'bgd', 'ost'], col: 0xff7a1a, hex: '#ff7a1a', motto: 'Mountain passes, sideways.' },
];
// rank by rep; each rank from Member up unlocks something for every car
export const CLUB_RANKS = [
  { name: 'Prospect', at: 0, unlock: '' },
  { name: 'Member', at: 4, unlock: 'Club paint' },
  { name: 'Driver', at: 10, unlock: 'Club livery' },
  { name: 'Ace', at: 20, unlock: 'Club rims' },
  { name: 'Legend', at: 35, unlock: 'Gold club badge · +10% money' },
];
export const clubRank = (rep) => { let r = 0; while (r < CLUB_RANKS.length - 1 && rep >= CLUB_RANKS[r + 1].at) r++; return r; };
export const clubOf = (id) => CLUBS.find((c) => c.id === id) || null;

export class Campaign {
  constructor(settings, save, career) { this.st = settings; this.save = save; this.career = career; settings.cev ??= {}; settings.club ??= null; settings.clubRep ??= 0; }
  /** stars that open the map: every mode star plus one for each event won */
  stars() { let n = 0; for (const k in this.st.stars || {}) n += this.st.stars[k]; return n + Object.keys(this.st.cev).length; }
  open(ev) { return this.stars() >= ev.need; }
  done(ev) { return !!this.st.cev[ev.id]; }
  text(ev) { return ev.text.replace('{g}', ev.goal.toLocaleString('en')); }
  /** did a run meet the event's goal? */
  // ev.count: the goal is a number of arrests or catches (value passed in place of the score)
  met(ev, score, pos) { return ev.mode === 'track' || ev.variant === 'duel' ? pos > 0 && pos <= ev.goal : score >= ev.goal; }
  /** the run is over: returns { won, first, pay, rep } */
  finish(ev, score, pos) {
    const won = this.met(ev, score, pos); if (!won) return { won };
    const first = !this.done(ev), pay = first ? ev.pay : Math.round(ev.pay / 5 / 50) * 50;
    if (first) this.st.cev[ev.id] = { at: Date.now(), score: Math.round(score) };
    this.career.earn(pay);
    const rep = this.rep((first ? 3 : 1) * (this.home(ev) ? 2 : 1));
    this.save(); return { won, first, pay, ...rep };
  }
  home(ev) { const c = clubOf(this.st.club); return !!c && c.home.includes(ev.id); }
  /** add rep for the club; returns { rep, rankUp } */
  rep(n) {
    if (!this.st.club || !n) return { rep: 0, rankUp: null };
    const was = clubRank(this.st.clubRep); this.st.clubRep += n; const now = clubRank(this.st.clubRep); this.save();
    return { rep: n, rankUp: now > was ? CLUB_RANKS[now] : null };
  }
  join(id) { if (this.st.club === id) return; this.st.club = id; this.st.clubRep = Math.floor((this.st.clubRep || 0) / 2); this.save(); }   // switching clubs keeps half the rep
  get rank() { return this.st.club ? clubRank(this.st.clubRep) : -1; }
  get club() { return clubOf(this.st.club); }
}
