// Avatars: painted head-and-shoulders portraits drawn as SVG from a few choices (skin, face shape, lines,
// hair, eyes, facial hair, glasses, headwear, jacket). The player builds one at the start; the story's
// characters use the same drawing with fixed choices. Light comes from the upper left: soft shadows model
// the eye sockets, cheekbones, nose, lips and jaw, the skin has a fine grain, hair has strands and a sheen,
// and a coloured rim light picks out the far side. A portrait can talk (the mouth opens and closes) and
// blink, both in CSS (.m-open / .m-shut, .eyes).

export const SKINS = ['#f6d7bf', '#ebbd98', '#d6a077', '#b47c52', '#8d5a38', '#5f3c26'];
export const HAIR_COLS = ['#1c1917', '#4a2f20', '#7b4a25', '#b98443', '#e4cc8a', '#a8391f', '#cfcfd4', '#2e63ff', '#ff3fa4', '#33d49a'];
export const EYE_COLS = ['#4a2e1a', '#2f6fb3', '#3f7d4a', '#6b7480', '#8a5a1e'];
export const TOP_COLS = ['#1d2230', '#b3262e', '#ffb81c', '#2a6be0', '#1f8a5b', '#e8e8ea', '#6c3fd1', '#ff6a1a', '#121212'];
export const HAIRS = ['short', 'buzz', 'long', 'ponytail', 'curly', 'mohawk', 'bun', 'bald'];
export const FACIALS = ['none', 'stubble', 'moustache', 'beard'];
export const GLASSES = ['none', 'shades', 'round'];
export const HATS = ['none', 'cap', 'beanie'];
export const TOPS = ['bomber', 'hoodie', 'racesuit', 'leather', 'overalls', 'suit'];
export const VOICES = ['low', 'mid', 'high'];
export const SHAPES = ['angular', 'soft', 'round'];
export const LINES = ['smooth', 'some', 'weathered'];

export const OPTION_NAMES = {
  hair: ['Short', 'Buzz cut', 'Long', 'Ponytail', 'Curly', 'Mohawk', 'Bun', 'Bald'],
  facial: ['None', 'Stubble', 'Moustache', 'Beard'],
  glasses: ['None', 'Shades', 'Round'],
  hat: ['None', 'Cap', 'Beanie'],
  top: ['Bomber', 'Hoodie', 'Race suit', 'Leather', 'Overalls', 'Suit'],
  voice: ['Low', 'Medium', 'High'],
  shape: ['Angular', 'Soft', 'Round'],
  lines: ['Smooth', 'Some lines', 'Weathered'],
};

const rnd = (n) => Math.floor(Math.random() * n);
export function randomAvatar() {
  return { skin: rnd(SKINS.length), hair: rnd(HAIRS.length - 1), hairCol: rnd(7), eyes: rnd(EYE_COLS.length), facial: Math.random() < 0.6 ? 0 : 1 + rnd(3),
    glasses: Math.random() < 0.75 ? 0 : 1 + rnd(2), hat: Math.random() < 0.7 ? 0 : 1 + rnd(2), top: rnd(4), topCol: rnd(TOP_COLS.length), voice: rnd(3), shape: rnd(3), lines: Math.random() < 0.7 ? 0 : 1 };
}

// darken or lighten a #rrggbb colour by f (-1..1)
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}
let uid = 0;
// mix two #rrggbb colours (t = 0..1 towards b)
function mix(a, b, t) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), c = [16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
const f1 = (v) => Math.round(v * 10) / 10;
// face shapes: half width at the cheekbones, jaw corner (half width, height), chin (half width, height)
const SHAPE = [{ W: 39, jw: 32, jy: 134, cw: 13, cy: 158 }, { W: 37, jw: 28, jy: 137, cw: 11, cy: 156 }, { W: 41, jw: 35, jy: 132, cw: 19, cy: 155 }];
function headPath(F) {
  const { W, jw, jy, cw, cy } = F, R = (x) => f1(100 + x), L = (x) => f1(100 - x);
  return `M100 36C${R(W * 0.66)} 36 ${R(W)} 52 ${R(W)} 82C${R(W + 0.5)} 102 ${R(jw + 3)} ${jy - 10} ${R(jw)} ${jy}C${R(jw - 5)} ${jy + 13} ${R(cw + 6)} ${cy} 100 ${cy}`
    + `C${L(cw + 6)} ${cy} ${L(jw - 5)} ${jy + 13} ${L(jw)} ${jy}C${L(jw + 3)} ${jy - 10} ${L(W + 0.5)} 102 ${L(W)} 82C${L(W)} 52 ${L(W * 0.66)} 36 100 36Z`;
}
// a mouth from its corners (left and right y offsets, negative = up), lip fullness and how open it is
function mouthSVG(lipC, lipD, cl, cr, open, teeth, smileTeeth) {
  const y = 136, l = 87, r = 113, yl = y + cl, yr = y + cr, up = 3.2, lo = 4.4;
  if (open) {
    const o = open;
    return `<path d="M${l} ${yl}Q93 ${y - 4} 100 ${y - 2.8}Q107 ${y - 4} ${r} ${yr}Q107 ${y + o + 4} 100 ${y + o + 5}Q93 ${y + o + 4} ${l} ${yl}Z" fill="#2a0e10"/>`
      + `<path d="M${l + 3} ${yl - 0.4}Q100 ${y - 1.6} ${r - 3} ${yr - 0.4}L${r - 4} ${yr + 1.8}Q100 ${y + 1.4} ${l + 4} ${yl + 1.8}Z" fill="${teeth}"/>`
      + `<path d="M${l} ${yl}Q93 ${y - 4.5} 97 ${y - 3.6}Q100 ${y - 2.6} 103 ${y - 3.6}Q107 ${y - 4.5} ${r} ${yr}Q100 ${y - 2} ${l} ${yl}Z" fill="${lipD}"/>`
      + `<path d="M${l + 1} ${yl + 0.5}Q100 ${y + o + 3.4} ${r - 1} ${yr + 0.5}Q108 ${y + o + 8} 100 ${y + o + 8.6}Q92 ${y + o + 8} ${l + 1} ${yl + 0.5}Z" fill="${lipC}"/>`;
  }
  const mid = y + (cl + cr) * 0.12;
  let s = `<path d="M${l} ${yl}Q93 ${y - up - 0.6} 97 ${y - up + 0.2}Q100 ${y - up + 1.2} 103 ${y - up + 0.2}Q107 ${y - up - 0.6} ${r} ${yr}Q100 ${mid + 0.8} ${l} ${yl}Z" fill="${lipD}"/>`
    + `<path d="M${l + 0.6} ${yl + 0.3}Q100 ${mid + 1.4} ${r - 0.6} ${yr + 0.3}Q108 ${mid + lo + 3} 100 ${mid + lo + 3.6}Q92 ${mid + lo + 3} ${l + 0.6} ${yl + 0.3}Z" fill="${lipC}"/>`;
  if (smileTeeth) s += `<path d="M${l + 4} ${yl + 0.8}Q100 ${mid + 3} ${r - 4} ${yr + 0.8}Q100 ${mid + 1.4} ${l + 4} ${yl + 0.8}Z" fill="${teeth}"/>`;
  s += `<path d="M${l - 0.5} ${yl}Q100 ${mid + 1.1} ${r + 0.5} ${yr}" stroke="#3b1416" stroke-opacity="0.75" stroke-width="1.1" fill="none" stroke-linecap="round"/>`
    + `<ellipse cx="102" cy="${f1(mid + lo + 1.2)}" rx="4.5" ry="1.1" fill="#fff" opacity="0.22"/>`;
  return s;
}

/**
 * a: avatar choices (indices, as randomAvatar returns); o: { mood: 'neutral'|'smile'|'smirk'|'angry'|'sad', helmet, accent, patch, earring }
 * returns an SVG string 200 x 240
 */
export function avatarSVG(a, o = {}) {
  const id = 'av' + (++uid), skin = SKINS[a.skin ?? 1], dark = (a.skin ?? 1) >= 4;
  const sk2 = shade(skin, -0.2), sk3 = shade(skin, -0.36), skHi = shade(skin, dark ? 0.16 : 0.22), skSh = mix(shade(skin, -0.42), '#3a1830', 0.25);
  const hc = HAIR_COLS[a.hairCol ?? 0], hc2 = shade(hc, -0.45), hc3 = shade(hc, 0.3), hcHi = shade(hc, 0.55);
  const top = TOP_COLS[a.topCol ?? 0], top2 = shade(top, -0.4), top3 = shade(top, 0.16), acc = o.accent || '#ffb81c', eye = EYE_COLS[a.eyes ?? 0];
  const hair = HAIRS[a.hair ?? 0], facial = FACIALS[a.facial ?? 0], glasses = GLASSES[a.glasses ?? 0], hat = HATS[a.hat ?? 0], kind = TOPS[a.top ?? 0], mood = o.mood || 'neutral';
  const F = SHAPE[a.shape ?? 0] || SHAPE[0], age = a.lines ?? 0, head = headPath(F);
  const lipC = mix(skin, '#b0585a', dark ? 0.32 : 0.45), lipD = shade(lipC, -0.25), teeth = '#efe9df', bw = hair === 'bald' ? shade(skin, -0.55) : (a.hairCol ?? 0) === 6 ? '#8d8d93' : hc2;
  const p = [];
  p.push(`<defs>
    <radialGradient id="${id}f" cx="40%" cy="36%" r="72%"><stop offset="0" stop-color="${skHi}"/><stop offset="0.55" stop-color="${skin}"/><stop offset="1" stop-color="${sk2}"/></radialGradient>
    <linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${top3}"/><stop offset="0.6" stop-color="${top}"/><stop offset="1" stop-color="${top2}"/></linearGradient>
    <linearGradient id="${id}h" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${hc3}"/><stop offset="0.5" stop-color="${hc}"/><stop offset="1" stop-color="${hc2}"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0.2" stop-color="${hcHi}" stop-opacity="0"/><stop offset="0.38" stop-color="${hcHi}" stop-opacity="0.38"/><stop offset="0.5" stop-color="${hcHi}" stop-opacity="0"/></linearGradient>
    <pattern id="${id}p" width="5" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><path d="M1 0C3 15 0 30 2 45S1 60 1 60" stroke="${hc2}" stroke-width="0.8" fill="none" opacity="0.7"/><path d="M3.6 0C4.6 20 2.6 38 4 60" stroke="${hc3}" stroke-width="0.5" fill="none" opacity="0.6"/></pattern>
    <radialGradient id="${id}i" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${shade(eye, 0.35)}"/><stop offset="0.62" stop-color="${eye}"/><stop offset="1" stop-color="${shade(eye, -0.55)}"/></radialGradient>
    <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0.6" stop-color="${acc}" stop-opacity="0"/><stop offset="1" stop-color="${acc}" stop-opacity="0.5"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a5466"/><stop offset="0.5" stop-color="#07090d"/><stop offset="1" stop-color="#232a38"/></linearGradient>
    <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2f3d"/><stop offset="0.45" stop-color="#07080c"/><stop offset="1" stop-color="#1b2232"/></linearGradient>
    <clipPath id="${id}c"><path d="${head}"/></clipPath>
    <filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2"/></filter>
    <filter id="${id}b3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.55"/></filter>
    <filter id="${id}b2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>
    <filter id="${id}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="${(a.skin ?? 1) * 7 + 3}"/><feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0 0.1  0 0 0 0.9 -0.32"/></filter>
  </defs>`);
  const hairFill = (d, extra = '') => `<path d="${d}" fill="url(#${id}h)"${extra}/><path d="${d}" fill="url(#${id}p)" opacity="0.55"/><path d="${d}" fill="url(#${id}s)"/>`;
  // hair behind the head
  if (!o.helmet) {
    if (hair === 'long') p.push(hairFill('M56 86C52 46 76 28 100 28C126 28 150 46 146 86C148 120 152 160 150 184C136 192 120 188 114 176L86 176C80 188 64 192 50 184C48 160 52 120 56 86Z'));
    if (hair === 'ponytail') p.push(hairFill('M124 58C154 66 162 112 152 160C148 172 138 168 140 154C144 120 136 92 120 74Z'));
    if (hair === 'curly') p.push(hairFill('M52 104C42 58 72 24 100 24C130 24 160 58 148 104C152 126 146 140 138 134L62 134C54 140 48 126 52 104Z'));
  }
  if (kind === 'hoodie') p.push(`<path d="M48 198C50 160 74 140 100 140C126 140 150 160 152 198Z" fill="${top2}"/>`);
  // shoulders and top, with a soft shadow from the head and a rim of light on the far shoulder
  p.push(`<path d="M4 240C8 198 40 176 80 166L120 166C160 176 192 198 196 240Z" fill="url(#${id}t)"/>`);
  p.push(`<path d="M150 186C172 196 188 214 194 240" stroke="${acc}" stroke-opacity="0.4" stroke-width="3" fill="none" filter="url(#${id}b2)"/>`);
  // neck, darker under the jaw
  p.push(`<path d="M82 136L81 170C90 182 110 182 119 170L118 136Z" fill="${sk2}"/><path d="M81 146C90 162 110 162 119 146L119 136L81 136Z" fill="${skSh}" opacity="0.6" filter="url(#${id}b2)"/>`);
  p.push(`<ellipse cx="100" cy="174" rx="34" ry="8" fill="#000" opacity="0.35" filter="url(#${id}b)"/>`);
  if (kind === 'bomber') p.push(`<path d="M76 168C86 180 114 180 124 168L128 176C116 190 84 190 72 176Z" fill="${acc}"/><path d="M76 171C86 182 114 182 124 171" stroke="${shade(acc, -0.35)}" stroke-width="1" fill="none"/><path d="M100 184L100 240" stroke="${top2}" stroke-width="3"/><path d="M98 190L102 190M98 200L102 200M98 210L102 210" stroke="${top3}" stroke-width="1"/><path d="M40 206L60 240M160 206L140 240" stroke="${top2}" stroke-width="3" opacity="0.7"/><path d="M28 214C40 222 52 226 62 236" stroke="${top2}" stroke-width="2" fill="none" opacity="0.5"/>`);
  if (kind === 'hoodie') p.push(`<path d="M74 168C84 186 116 186 126 168" stroke="${top2}" stroke-width="6" fill="none"/><path d="M92 184C92 196 90 206 90 214M108 184C108 196 110 206 110 214" stroke="#ddd" stroke-width="2.2" fill="none"/><circle cx="90" cy="215" r="2" fill="#ccc"/><circle cx="110" cy="215" r="2" fill="#ccc"/><path d="M60 222L140 222L136 240L64 240Z" fill="${top2}" opacity="0.55"/>`);
  if (kind === 'racesuit') p.push(`<path d="M80 166L120 166L123 180C110 186 90 186 77 180Z" fill="${top3}"/><path d="M40 186L62 240L74 240L52 182Z M160 186L138 240L126 240L148 182Z" fill="${acc}"/><rect x="112" y="200" width="30" height="12" rx="2" fill="#fff" opacity="0.9"/><rect x="60" y="204" width="22" height="9" rx="2" fill="${acc}"/>${o.patch ? `<text x="127" y="209.5" font-size="8" font-weight="700" text-anchor="middle" fill="#111" font-family="sans-serif">${o.patch}</text>` : ''}`);
  if (kind === 'leather') p.push(`<path d="M78 166L100 214L122 166L134 172L104 240L96 240L66 172Z" fill="${top2}"/><path d="M84 168L100 204L116 168" fill="#2b2b30"/><path d="M30 200C40 188 56 182 70 180" stroke="#fff" stroke-opacity="0.22" stroke-width="5" fill="none" filter="url(#${id}b2)"/><circle cx="72" cy="196" r="1.8" fill="#bbb"/><circle cx="128" cy="196" r="1.8" fill="#bbb"/>`);
  if (kind === 'overalls') p.push(`<path d="M78 168C88 178 112 178 122 168L124 182L76 182Z" fill="#d9d4c7"/><path d="M60 240L66 196L82 196L80 240Z M140 240L134 196L118 196L120 240Z" fill="${top2}"/><rect x="112" y="208" width="26" height="14" rx="2" fill="#fff" opacity="0.9"/>${o.patch ? `<text x="125" y="218" font-size="9" font-weight="700" text-anchor="middle" fill="#111" font-family="sans-serif">${o.patch}</text>` : ''}<circle cx="72" cy="200" r="2.4" fill="#c9c9c9"/><circle cx="128" cy="200" r="2.4" fill="#c9c9c9"/>`);
  if (kind === 'suit') p.push(`<path d="M80 166L100 240L120 166Z" fill="#eef0f3"/><path d="M96 176L104 176L106 230L100 238L94 230Z" fill="${acc}"/><path d="M76 166L96 240L60 240L68 178Z M124 166L104 240L140 240L132 178Z" fill="${top2}"/><path d="M78 168L94 236" stroke="${top3}" stroke-width="1" opacity="0.6"/>`);
  // ears
  for (const sx of [-1, 1]) { const x = 100 + sx * (F.W + 1); p.push(`<path d="M${x} 90C${x + sx * 9} 86 ${x + sx * 11} 100 ${x + sx * 9} 110C${x + sx * 7} 120 ${x + sx * 3} 124 ${x - sx} 120Z" fill="${sx > 0 ? sk2 : skin}"/><path d="M${x + sx * 2} 95C${x + sx * 7} 94 ${x + sx * 8} 104 ${x + sx * 5} 112" stroke="${skSh}" stroke-width="1.6" fill="none" opacity="0.55"/>`); }
  if (o.earring) p.push(`<circle cx="${100 - F.W - 2}" cy="121" r="2.6" fill="${acc}"/><circle cx="${100 - F.W - 2.6}" cy="120.4" r="0.9" fill="#fff" opacity="0.7"/>`);
  // the head: base colour, then soft light and shade inside the face outline
  p.push(`<path d="${head}" fill="url(#${id}f)"/>`);
  const ex = [83, 117], ey = 98, shp = [];
  if (!o.helmet) {
    shp.push(`<ellipse cx="146" cy="108" rx="26" ry="62" fill="${skSh}" opacity="0.42"/>`);                                     // the far side in shade
    shp.push(`<ellipse cx="92" cy="58" rx="22" ry="12" fill="${skHi}" opacity="0.55"/>`);                                        // forehead light
    for (const x of ex) shp.push(`<ellipse cx="${x}" cy="${ey - 2}" rx="14" ry="8.5" fill="${skSh}" opacity="${x > 100 ? 0.42 : 0.3}"/>`);   // eye sockets
    shp.push(`<ellipse cx="${100 - F.W + 9}" cy="121" rx="8" ry="5" fill="${skSh}" opacity="${F === SHAPE[0] ? 0.32 : 0.16}"/><ellipse cx="${100 + F.W - 9}" cy="121" rx="8" ry="6" fill="${skSh}" opacity="${F === SHAPE[0] ? 0.45 : 0.25}"/>`);   // under the cheekbones
    shp.push(`<ellipse cx="${100 - F.W + 12}" cy="110" rx="8" ry="5" fill="${skHi}" opacity="0.45"/>`);                           // cheekbone light
    shp.push(`<path d="M103 98C105 106 107 113 109 119" stroke="${skSh}" stroke-width="5" opacity="0.5" fill="none"/>`);       // nose side
    shp.push(`<path d="M98 96L98.5 116" stroke="${skHi}" stroke-width="3" opacity="0.6"/>`);                                      // nose bridge light
    shp.push(`<ellipse cx="100" cy="128" rx="8" ry="2.6" fill="${skSh}" opacity="0.55"/>`);                                       // under the nose
    shp.push(`<ellipse cx="100" cy="146.5" rx="9" ry="2.6" fill="${skSh}" opacity="0.4"/><ellipse cx="99" cy="151" rx="7" ry="3.2" fill="${skHi}" opacity="0.5"/>`);   // chin
    shp.push(`<ellipse cx="${100 - F.W + 14}" cy="124" rx="9" ry="5" fill="#d0606e" opacity="${dark ? 0.1 : 0.16}"/><ellipse cx="${100 + F.W - 14}" cy="124" rx="9" ry="5" fill="#d0606e" opacity="${dark ? 0.08 : 0.12}"/>`);   // a little colour in the cheeks
    // shadow cast by the hair (or a cap's brim) on the forehead
    const hl = hat === 'cap' ? [88, 0.6, 14] : hat === 'beanie' ? [86, 0.45, 9] : { short: [68, 0.35, 8], long: [74, 0.4, 9], ponytail: [66, 0.3, 8], bun: [64, 0.3, 8], curly: [68, 0.4, 9], buzz: [62, 0.15, 6] }[hair];
    if (hl) shp.push(`<ellipse cx="100" cy="${hl[0]}" rx="44" ry="${hl[2]}" fill="${skSh}" opacity="${hl[1]}"/>`);
    shp.push(`<path d="M${100 - F.jw} ${F.jy}C${100 - F.jw + 6} ${F.jy + 14} ${100 - F.cw - 6} ${F.cy} 100 ${F.cy}" stroke="${skSh}" stroke-width="5" opacity="0.25" fill="none"/>`);
  }
  p.push(`<g clip-path="url(#${id}c)"><g filter="url(#${id}b)">${shp.join('')}</g><rect x="40" y="30" width="120" height="132" filter="url(#${id}n)" opacity="0.16"/></g>`);
  p.push(`<path d="${head}" fill="none" stroke="url(#${id}r)" stroke-width="2.2" filter="url(#${id}b3)"/>`);   // rim light
  if (!o.helmet) {
    // lines with age: forehead, crow's feet, under the eyes, nose to mouth
    if (age) {
      const k = age === 2 ? 0.6 : 0.38, ln = (d, w = 1.3) => `<path d="${d}" stroke="${skSh}" stroke-width="${w}" fill="none" opacity="${k}" stroke-linecap="round"/>`;
      p.push(`<g filter="url(#${id}b3)">${ln('M90 125Q84 131 85 141', 1.6)}${ln('M110 125Q116 131 115 141', 1.6)}${ln('M76 105Q83 108 90 105')}${ln('M110 105Q117 108 124 105')}`
        + (age === 2 ? `${ln('M80 64Q100 60 120 64')}${ln('M84 71Q100 68 116 71')}${ln('M67 97L64 95.5M67.5 100L64.5 100.8', 1)}${ln('M133 97L136 95.5M132.5 100L135.5 100.8', 1)}${ln('M95 87L96 92M105 87L104 92')}` : '') + `</g>`);
    }
    // nose: tip, wings and nostrils
    p.push(`<ellipse cx="99.5" cy="119" rx="4.2" ry="3" fill="${skHi}" opacity="0.5" filter="url(#${id}b2)"/>`
      + `<path d="M93.5 120.5Q91 124.5 95.5 125.6M106.5 120.5Q109 124.5 104.5 125.6" stroke="${sk3}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
      + `<ellipse cx="96.3" cy="124.4" rx="2.3" ry="1.1" fill="${shade(skin, -0.62)}" transform="rotate(14 96.3 124.4)"/><ellipse cx="103.7" cy="124.4" rx="2.3" ry="1.1" fill="${shade(skin, -0.62)}" transform="rotate(-14 103.7 124.4)"/>`);
    // eyes: white, iris with a dark rim and a catch light, the lash line and the lid crease (blink in CSS on .eyes)
    const lid = { neutral: 0, smile: 0, smirk: 1, angry: 3.2, sad: 1.6 }[mood] || 0, low = mood === 'smile' ? 2.2 : 0, eyes = [];
    for (const [k, x] of ex.entries()) {
      const s = k ? 1 : -1, ox = x + s * 11, ix = x - s * 11, eid = `${id}e${k}`;
      const shape = `M${ix} ${ey + 0.6}Q${x - s * 3} ${ey - 7.6} ${ox} ${ey - 0.8}Q${x + s * 2} ${ey + 6.2} ${ix} ${ey + 0.6}Z`;
      eyes.push(`<clipPath id="${eid}"><path d="${shape}"/></clipPath><path d="${shape}" fill="#f2eee8"/><g clip-path="url(#${eid})">`
        + `<circle cx="${x}" cy="${ey + 0.2}" r="4.9" fill="url(#${id}i)"/><circle cx="${x}" cy="${ey + 0.2}" r="4.9" fill="none" stroke="${shade(eye, -0.7)}" stroke-width="0.8"/><circle cx="${x}" cy="${ey + 0.2}" r="2.1" fill="#070707"/>`
        + `<circle cx="${x - 1.6}" cy="${ey - 1.6}" r="1.2" fill="#fff" opacity="0.9"/><path d="${shape}" fill="none" stroke="${skSh}" stroke-width="3.5" opacity="0.35" transform="translate(0 -1.6)"/>`
        + (lid ? `<path d="M${ix - 2} ${ey - 8}L${ox + 2} ${ey - 8}L${ox + 2} ${ey - 4.5 + lid * (mood === 'sad' ? 0.4 : 1)}Q${x} ${ey - 6 + lid * 1.3} ${ix - 2} ${ey - 4.5 + lid * (mood === 'sad' ? 1.4 : 0.6)}Z" fill="${skin}"/>` : '')
        + (low ? `<path d="M${ix - 2} ${ey + 6}L${ox + 2} ${ey + 6}L${ox + 2} ${ey + 1.6}Q${x} ${ey + 4 - low} ${ix - 2} ${ey + 2.2}Z" fill="${skin}"/>` : '')
        + `</g><path d="M${ix - s * 0.5} ${ey + 0.8}Q${x - s * 3} ${ey - 7.8 + lid} ${ox + s * 1.2} ${ey - 1.4}" stroke="#1a1210" stroke-width="1.9" fill="none" stroke-linecap="round"/>`
        + `<path d="M${ox - s * 1} ${ey - 1.4}L${ox + s * 2.4} ${ey - 3}" stroke="#1a1210" stroke-width="1.1" stroke-linecap="round"/>`
        + `<path d="M${ix + s * 1} ${ey - 4.8 + lid * 0.4}Q${x - s * 2} ${ey - 10.5 + lid * 0.6} ${ox - s * 0.5} ${ey - 5.6 + lid * 0.4}" stroke="${skSh}" stroke-width="1" fill="none" opacity="0.6"/>`
        + `<path d="M${ix + s * 2} ${ey + 2.4}Q${x + s * 1} ${ey + 5.6 - low * 0.5} ${ox - s * 1} ${ey + 0.6}" stroke="${skSh}" stroke-width="0.8" fill="none" opacity="0.45"/>`);
    }
    p.push(`<g class="eyes">${eyes.join('')}</g>`);
    // brows: thick at the inner end, tapering out; set by mood
    const B = { neutral: [0, 0], smile: [-1, -1.2], smirk: [0, -2.6], angry: [3.6, -1.6], sad: [-3.4, 1.6] }[mood] || [0, 0];
    for (const [k, x] of ex.entries()) {
      const s = k ? 1 : -1, iy = 86 + B[0], oy = 86.5 + B[1] - (mood === 'smirk' && k ? 2.6 : 0), ix = x - s * 10, ox = x + s * 13, th = facial === 'none' && hair !== 'bald' ? 3.4 : 3.8;
      p.push(`<path d="M${ix} ${iy + th * 0.5}C${x - s * 4} ${iy - th * 0.9} ${x + s * 6} ${oy - th * 1.4} ${ox} ${oy + 0.6}C${x + s * 6} ${oy - th * 0.2} ${x - s * 4} ${iy + th * 0.4} ${ix} ${iy + th * 0.5}Z" fill="${bw}"/>`
        + `<path d="M${ix} ${iy + th * 0.5}C${x - s * 4} ${iy - th * 0.9} ${x + s * 6} ${oy - th * 1.4} ${ox} ${oy + 0.6}" stroke="${bw}" stroke-width="0.8" fill="none" opacity="0.6" filter="url(#${id}b2)"/>`);
    }
    // mouth by mood, and an open one shown while talking
    const M = { neutral: [0, 0, 0], smile: [-3.4, -3.4, 1], smirk: [0.4, -3.2, 0], angry: [1.4, 1.4, 0], sad: [2.2, 2.2, 0] }[mood] || [0, 0, 0];
    p.push(`<path d="M100 127.5L100 132" stroke="${skSh}" stroke-width="2.6" opacity="0.25" filter="url(#${id}b2)"/>`);
    if (mood === 'smile') p.push(`<path d="M86 131Q83 136 86 141M114 131Q117 136 114 141" stroke="${skSh}" stroke-width="1.4" fill="none" opacity="0.4" filter="url(#${id}b2)"/>`);
    p.push(`<g class="m-shut">${mouthSVG(lipC, lipD, M[0], M[1], 0, teeth, M[2])}</g><g class="m-open">${mouthSVG(lipC, lipD, M[0] * 0.5, M[1] * 0.5, 5.5, teeth)}</g>`);
    // facial hair: stubble is a fine dark grain, a beard has strands
    const beard = `M${100 - F.W + 2} 110C${100 - F.W + 3} ${F.jy + 4} ${100 - F.cw - 10} ${F.cy + 4} 100 ${F.cy + 4}C${100 + F.cw + 10} ${F.cy + 4} ${100 + F.W - 3} ${F.jy + 4} ${100 + F.W - 2} 110C${100 + F.W - 8} 128 120 136 112 135Q100 146 88 135C80 136 ${100 - F.W + 8} 128 ${100 - F.W + 2} 110Z`;
    if (facial === 'stubble') p.push(`<path d="${beard}M86 129Q100 123 114 129L113 132Q100 128 87 132Z" fill="${hc2}" opacity="0.3" filter="url(#${id}b)"/>`);
    if (facial === 'moustache' || facial === 'beard') p.push(hairFill('M85 131Q91 124 100 127Q109 124 115 131Q112 134.5 100 131.5Q88 134.5 85 131Z'));
    if (facial === 'beard') p.push(hairFill(beard, ` filter="url(#${id}b2)"`) + `<path d="${beard}" fill="url(#${id}p)" opacity="0.5"/>`);
    // hair in front
    if (hair === 'short') p.push(hairFill('M59 96C54 58 74 32 100 32C128 32 148 56 141 96C138 78 131 66 120 61C107 69 86 70 76 63C68 69 62 82 59 96Z'));
    if (hair === 'buzz') p.push(`<path d="M61 90C60 58 78 40 100 40C122 40 140 58 139 90C134 70 120 58 100 58C80 58 66 70 61 90Z" fill="${hc}" opacity="0.8"/><g clip-path="url(#${id}c)"><path d="M61 90C60 58 78 40 100 40C122 40 140 58 139 90C134 70 120 58 100 58C80 58 66 70 61 90Z" fill="${hc2}" filter="url(#${id}n)" opacity="0.3"/></g>`);
    if (hair === 'long') p.push(hairFill('M57 102C52 56 76 30 100 30C128 30 148 56 143 102C137 76 125 60 108 57C96 71 78 75 64 75C61 83 59 92 57 102Z'));
    if (hair === 'ponytail') p.push(hairFill('M59 94C57 56 76 34 100 34C126 34 143 56 141 94C135 72 121 60 104 58C88 60 71 68 59 94Z') + `<rect x="124" y="57" width="10" height="7" rx="3" fill="${acc}" transform="rotate(30 129 60)"/>`);
    if (hair === 'curly') p.push(`<g>${[[64, 76], [70, 58], [84, 44], [100, 39], [116, 44], [130, 58], [136, 76], [77, 64], [100, 52], [123, 64], [91, 48], [109, 48]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${12 + (i % 3)}" fill="url(#${id}h)"/><circle cx="${x - 3}" cy="${y - 4}" r="5" fill="${hc3}" opacity="0.35"/><path d="M${x - 7} ${y + 2}Q${x} ${y - 9} ${x + 7} ${y + 2}" stroke="${hc2}" stroke-width="1.1" fill="none" opacity="0.7"/>`).join('')}</g>`);
    if (hair === 'mohawk') p.push(`<path d="M62 88C62 60 78 44 100 44C122 44 138 60 138 88C132 70 118 60 100 60C82 60 68 70 62 88Z" fill="${hc}" opacity="0.28"/>` + hairFill('M90 68C85 42 92 18 100 9C108 18 115 42 110 68Z'));
    if (hair === 'bun') p.push(`<circle cx="100" cy="30" r="15" fill="url(#${id}h)"/><path d="M88 26Q100 18 112 26M90 34Q100 28 110 34" stroke="${hc2}" stroke-width="1.2" fill="none"/>` + hairFill('M59 94C57 56 76 38 100 38C126 38 143 56 141 94C135 70 121 58 100 58C79 58 65 70 59 94Z'));
    // headwear
    if (hat === 'cap') p.push(`<path d="M59 80C59 46 80 32 100 32C120 32 141 46 141 80Z" fill="${top}"/><path d="M59 80C59 46 80 32 100 32C112 32 124 37 132 46C118 40 96 40 80 52C70 60 64 70 61 80Z" fill="${top3}" opacity="0.5"/><path d="M57 80Q100 67 152 79Q156 89 141 90Q100 80 60 88Z" fill="${top2}"/><path d="M60 88Q100 80 141 90" stroke="#000" stroke-opacity="0.35" stroke-width="3" fill="none" filter="url(#${id}b2)"/><circle cx="100" cy="34" r="3" fill="${top2}"/><path d="M90 50L110 50L108 62L92 62Z" fill="${acc}" opacity="0.9"/>`);
    if (hat === 'beanie') p.push(`<path d="M58 84C56 44 78 26 100 26C122 26 144 44 142 84Z" fill="${top}"/><path d="M58 84C56 44 78 26 100 26C122 26 144 44 142 84Z" fill="url(#${id}p)" opacity="0.4"/><path d="M56 73Q100 61 144 73L144 90Q100 78 56 90Z" fill="${top2}"/><path d="M60 75L60 87M68 73L68 85M76 71L76 83M84 70L84 82M92 69L92 81M100 69L100 81M108 69L108 81M116 70L116 82M124 71L124 83M132 73L132 85M140 75L140 87" stroke="${top}" stroke-width="1.2" opacity="0.5"/><circle cx="100" cy="22" r="9" fill="${acc}"/><circle cx="97" cy="19" r="3.5" fill="#fff" opacity="0.25"/>`);
    // glasses
    if (glasses === 'shades') p.push(`<path d="M69 92L97 92L95 105Q83 112 71 103Z M103 92L131 92L129 103Q117 112 105 105Z" fill="url(#${id}g)"/><path d="M67 92L133 92M97 95L103 95" stroke="#0a0a0a" stroke-width="2.4"/><path d="M75 95L85 95" stroke="#fff" stroke-opacity="0.45" stroke-width="1.6"/><path d="M109 95L119 95" stroke="#fff" stroke-opacity="0.3" stroke-width="1.6"/>`);
    if (glasses === 'round') p.push(`<circle cx="83" cy="98" r="11.5" fill="#bfe3ff" fill-opacity="0.1" stroke="#1a1a1a" stroke-width="2.2"/><circle cx="117" cy="98" r="11.5" fill="#bfe3ff" fill-opacity="0.1" stroke="#1a1a1a" stroke-width="2.2"/><path d="M94.5 97Q100 94 105.5 97M71.5 96L62 93M128.5 96L138 93" stroke="#1a1a1a" stroke-width="2" fill="none"/><path d="M76 92Q80 89 85 90" stroke="#fff" stroke-opacity="0.5" stroke-width="1.4" fill="none"/>`);
  } else {
    // full-face race helmet with a dark visor (Der Schatten)
    p.push(`<path d="M48 104C46 52 72 26 100 26C130 26 154 52 152 104C152 136 142 160 124 168L76 168C58 160 48 136 48 104Z" fill="url(#${id}t)"/>`);
    p.push(`<path d="M48 104C46 52 72 26 100 26C130 26 154 52 152 104" stroke="url(#${id}r)" stroke-width="3" fill="none"/><path d="M66 60C76 44 92 38 108 38" stroke="#fff" stroke-opacity="0.25" stroke-width="6" fill="none" filter="url(#${id}b2)"/>`);
    p.push(`<path d="M56 90Q100 74 144 90L140 122Q100 112 60 122Z" fill="url(#${id}v)"/><path d="M64 88Q90 80 112 81" stroke="#fff" stroke-opacity="0.35" stroke-width="3" fill="none"/><path d="M120 86Q132 88 138 92" stroke="${acc}" stroke-opacity="0.5" stroke-width="2" fill="none"/>`);
    p.push(`<path d="M70 52Q100 40 130 52" stroke="${acc}" stroke-width="5" fill="none"/><path d="M84 150L116 150" stroke="${top2}" stroke-width="6" stroke-linecap="round"/><path d="M90 140L110 140" stroke="#000" stroke-opacity="0.4" stroke-width="2"/>`);
  }
  return `<svg class="avatar mood-${mood}" viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg">${p.join('')}</svg>`;
}
