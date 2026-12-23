// Avatars: head-and-shoulders portraits drawn as SVG from a few choices (skin, hair, eyes, facial hair,
// glasses, headwear, jacket). The player builds one at the start; the story's characters use the same
// drawing with fixed choices. A portrait can talk (the mouth opens and closes) and blink, both in CSS.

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

export const OPTION_NAMES = {
  hair: ['Short', 'Buzz cut', 'Long', 'Ponytail', 'Curly', 'Mohawk', 'Bun', 'Bald'],
  facial: ['None', 'Stubble', 'Moustache', 'Beard'],
  glasses: ['None', 'Shades', 'Round'],
  hat: ['None', 'Cap', 'Beanie'],
  top: ['Bomber', 'Hoodie', 'Race suit', 'Leather', 'Overalls', 'Suit'],
  voice: ['Low', 'Medium', 'High'],
};

const rnd = (n) => Math.floor(Math.random() * n);
export function randomAvatar() {
  return { skin: rnd(SKINS.length), hair: rnd(HAIRS.length - 1), hairCol: rnd(7), eyes: rnd(EYE_COLS.length), facial: Math.random() < 0.6 ? 0 : 1 + rnd(3),
    glasses: Math.random() < 0.75 ? 0 : 1 + rnd(2), hat: Math.random() < 0.7 ? 0 : 1 + rnd(2), top: rnd(4), topCol: rnd(TOP_COLS.length), voice: rnd(3) };
}

// darken or lighten a #rrggbb colour by f (-1..1)
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}
let uid = 0;

/**
 * a: avatar choices (indices, as randomAvatar returns); o: { mood: 'neutral'|'smile'|'smirk'|'angry'|'sad', helmet, accent }
 * returns an SVG string 200 x 240
 */
export function avatarSVG(a, o = {}) {
  const id = 'av' + (++uid), skin = SKINS[a.skin ?? 1], sk2 = shade(skin, -0.22), sk3 = shade(skin, -0.38), hc = HAIR_COLS[a.hairCol ?? 0], hc2 = shade(hc, -0.35), hc3 = shade(hc, 0.25);
  const top = TOP_COLS[a.topCol ?? 0], top2 = shade(top, -0.35), top3 = shade(top, 0.18), acc = o.accent || '#ffb81c', eye = EYE_COLS[a.eyes ?? 0];
  const hair = HAIRS[a.hair ?? 0], facial = FACIALS[a.facial ?? 0], glasses = GLASSES[a.glasses ?? 0], hat = HATS[a.hat ?? 0], kind = TOPS[a.top ?? 0], mood = o.mood || 'neutral';
  const p = [];
  p.push(`<defs>
    <radialGradient id="${id}f" cx="45%" cy="38%" r="70%"><stop offset="0" stop-color="${shade(skin, 0.1)}"/><stop offset="0.65" stop-color="${skin}"/><stop offset="1" stop-color="${sk2}"/></radialGradient>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top3}"/><stop offset="1" stop-color="${top2}"/></linearGradient>
    <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hc3}"/><stop offset="1" stop-color="${hc2}"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a4250"/><stop offset="0.5" stop-color="#0b0d12"/><stop offset="1" stop-color="#1a1f2a"/></linearGradient>
    <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2f3d"/><stop offset="0.45" stop-color="#07080c"/><stop offset="1" stop-color="#1b2232"/></linearGradient>
  </defs>`);
  // hair behind the head
  if (!o.helmet) {
    if (hair === 'long') p.push(`<path d="M56 84C54 46 78 28 100 28C124 28 147 46 144 84L150 182C134 190 120 186 114 176L86 176C80 186 66 190 50 182Z" fill="url(#${id}h)"/>`);
    if (hair === 'ponytail') p.push(`<path d="M124 56C152 64 160 108 150 156C146 166 138 164 140 150C144 118 136 90 120 72Z" fill="url(#${id}h)"/>`);
    if (hair === 'curly') p.push(`<path d="M54 100C46 56 74 26 100 26C128 26 156 56 146 100C150 120 144 134 138 128L62 128C56 134 50 120 54 100Z" fill="url(#${id}h)"/>`);
  }
  if (kind === 'hoodie') p.push(`<path d="M50 196C52 160 74 140 100 140C126 140 148 160 150 196Z" fill="${top2}"/>`);
  // shoulders and top
  p.push(`<path d="M6 240C10 198 40 176 80 166L120 166C160 176 190 198 194 240Z" fill="url(#${id}t)"/>`);
  // neck
  p.push(`<path d="M84 134L84 168C92 178 108 178 116 168L116 134Z" fill="${sk2}"/><path d="M84 150C92 160 108 160 116 150L116 140L84 140Z" fill="${sk3}" opacity="0.55"/>`);
  if (kind === 'bomber') p.push(`<path d="M76 168C86 180 114 180 124 168L128 176C116 190 84 190 72 176Z" fill="${acc}"/><path d="M100 184L100 240" stroke="${top2}" stroke-width="3"/><path d="M40 206L60 240M160 206L140 240" stroke="${top2}" stroke-width="3" opacity="0.6"/>`);
  if (kind === 'hoodie') p.push(`<path d="M74 168C84 186 116 186 126 168" stroke="${top2}" stroke-width="6" fill="none"/><path d="M92 184L90 214M108 184L110 214" stroke="#eee" stroke-width="2.5"/><path d="M60 222L140 222L136 240L64 240Z" fill="${top2}" opacity="0.5"/>`);
  if (kind === 'racesuit') p.push(`<path d="M82 156L118 156L122 178C110 184 90 184 78 178Z" fill="${top3}"/><path d="M40 186L62 240L74 240L52 182Z M160 186L138 240L126 240L148 182Z" fill="${acc}"/><rect x="112" y="200" width="30" height="12" rx="2" fill="#fff" opacity="0.85"/><rect x="58" y="204" width="22" height="9" rx="2" fill="${acc}" opacity="0.9"/>`);
  if (kind === 'leather') p.push(`<path d="M78 166L100 214L122 166L134 172L104 240L96 240L66 172Z" fill="${top2}"/><path d="M84 168L100 204L116 168" fill="#2b2b30"/><path d="M30 200C40 188 56 182 70 180" stroke="#fff" stroke-opacity="0.18" stroke-width="5" fill="none"/>`);
  if (kind === 'overalls') p.push(`<path d="M78 168C88 178 112 178 122 168L124 182L76 182Z" fill="#d9d4c7"/><path d="M60 240L66 196L82 196L80 240Z M140 240L134 196L118 196L120 240Z" fill="${top2}"/><rect x="112" y="208" width="26" height="14" rx="2" fill="#fff"/><text x="125" y="219" font-size="10" font-family="Barlow Condensed,sans-serif" font-weight="800" text-anchor="middle" fill="${top2}">${o.patch || ''}</text><path d="M66 214L92 214" stroke="${acc}" stroke-width="4"/>`);
  if (kind === 'suit') p.push(`<path d="M80 166L100 240L120 166Z" fill="#eef0f3"/><path d="M96 176L104 176L106 230L100 238L94 230Z" fill="${acc}"/><path d="M76 166L96 240L60 240L68 178Z M124 166L104 240L140 240L132 178Z" fill="${top2}"/>`);
  // ears and head
  p.push(`<ellipse cx="60" cy="102" rx="8" ry="13" fill="${sk2}"/><ellipse cx="140" cy="102" rx="8" ry="13" fill="${sk2}"/>`);
  p.push(`<path d="M100 40C128 40 140 62 140 92C140 120 132 140 116 150C110 154 104 156 100 156C96 156 90 154 84 150C68 140 60 120 60 92C60 62 72 40 100 40Z" fill="url(#${id}f)"/>`);
  if (o.earring) p.push(`<circle cx="58" cy="116" r="3" fill="${acc}"/>`);
  if (!o.helmet) {
    // cheeks and nose
    p.push(`<ellipse cx="78" cy="122" rx="9" ry="5" fill="#e0607a" opacity="0.12"/><ellipse cx="122" cy="122" rx="9" ry="5" fill="#e0607a" opacity="0.12"/>`);
    p.push(`<path d="M100 104C98 112 94 118 95 121C97 124 103 124 105 121" stroke="${sk3}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);
    // eyes (blink in CSS on .eyes)
    p.push(`<g class="eyes">${[84, 116].map((x) => `<ellipse cx="${x}" cy="100" rx="8.5" ry="5.4" fill="#f7f4ef"/><circle cx="${x + 0.5}" cy="100" r="4.4" fill="${eye}"/><circle cx="${x + 0.5}" cy="100" r="2" fill="#0b0b0b"/><circle cx="${x + 2}" cy="98.4" r="1.2" fill="#fff"/><path d="M${x - 9} 98C${x - 4} 93 ${x + 4} 93 ${x + 9} 98" stroke="${sk3}" stroke-width="1.8" fill="none"/>`).join('')}</g>`);
    // brows by mood
    const bw = hair === 'bald' ? shade(skin, -0.5) : hc2;
    const brow = { neutral: [0, 0], smile: [-1, -1], smirk: [0, -3], angry: [4, -2], sad: [-3, 2] }[mood] || [0, 0];
    p.push(`<path d="M74 ${88 + brow[1]}Q84 ${83 + brow[1]} 93 ${88 + brow[0]}" stroke="${bw}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M107 ${88 + brow[0]}Q116 ${83 + brow[1]} 126 ${88 + brow[1] - (mood === 'smirk' ? 3 : 0)}" stroke="${bw}" stroke-width="4" fill="none" stroke-linecap="round"/>`);
    // mouth: a closed shape by mood, and an open one shown while talking
    const lip = shade(skin, -0.45), closed = {
      neutral: `<path d="M90 134Q100 136 110 134" stroke="${lip}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
      smile: `<path d="M87 131Q100 142 113 131" stroke="${lip}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
      smirk: `<path d="M90 135Q103 137 113 129" stroke="${lip}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
      angry: `<path d="M89 136Q100 130 111 136" stroke="${lip}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
      sad: `<path d="M90 137Q100 131 110 137" stroke="${lip}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    }[mood] || '';
    p.push(`<g class="m-shut">${closed}</g><g class="m-open"><path d="M89 131Q100 128 111 131Q109 143 100 144Q91 143 89 131Z" fill="#3a1518"/><path d="M91 132Q100 130 109 132L108 135Q100 134 92 135Z" fill="#f4f1ea"/></g>`);
    // facial hair
    if (facial === 'stubble') p.push(`<path d="M66 112C68 140 84 156 100 156C116 156 132 140 134 112C128 130 116 140 100 140C84 140 72 130 66 112Z M86 128Q100 122 114 128L112 131Q100 127 88 131Z" fill="${hc}" opacity="0.28"/>`);
    if (facial === 'moustache' || facial === 'beard') p.push(`<path d="M84 129Q92 121 100 125Q108 121 116 129Q112 132 100 129Q88 132 84 129Z" fill="${hc}"/>`);
    if (facial === 'beard') p.push(`<path d="M64 108C66 142 84 160 100 160C116 160 134 142 136 108C130 128 120 140 110 140Q100 146 90 140C80 140 70 128 64 108Z" fill="url(#${id}h)"/>`);
    // hair in front
    if (hair === 'short') p.push(`<path d="M60 94C56 58 74 34 100 34C128 34 146 56 140 94C137 76 130 64 118 60C106 68 86 68 76 62C68 68 62 80 60 94Z" fill="url(#${id}h)"/>`);
    if (hair === 'buzz') p.push(`<path d="M61 88C61 56 78 39 100 39C122 39 139 56 139 88C134 68 120 56 100 56C80 56 66 68 61 88Z" fill="${hc}" opacity="0.85"/>`);
    if (hair === 'long') p.push(`<path d="M58 100C54 56 76 32 100 32C128 32 146 56 142 100C136 74 124 58 108 56C96 70 78 74 64 74C61 82 59 90 58 100Z" fill="url(#${id}h)"/>`);
    if (hair === 'ponytail') p.push(`<path d="M60 92C58 56 76 36 100 36C126 36 142 56 140 92C134 70 120 58 104 56C88 58 72 66 60 92Z" fill="url(#${id}h)"/><rect x="124" y="56" width="10" height="8" rx="3" fill="${acc}" transform="rotate(30 129 60)"/>`);
    if (hair === 'curly') p.push(`<g fill="url(#${id}h)">${[[64, 74], [72, 56], [86, 44], [100, 40], [114, 44], [128, 56], [136, 74], [78, 62], [100, 54], [122, 62]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14"/>`).join('')}</g>`);
    if (hair === 'mohawk') p.push(`<path d="M62 86C62 60 78 44 100 44C122 44 138 60 138 86C132 68 118 58 100 58C82 58 68 68 62 86Z" fill="${hc}" opacity="0.3"/><path d="M90 66C86 40 92 18 100 10C108 18 114 40 110 66Z" fill="url(#${id}h)"/>`);
    if (hair === 'bun') p.push(`<circle cx="100" cy="30" r="15" fill="url(#${id}h)"/><path d="M60 92C58 56 76 38 100 38C126 38 142 56 140 92C134 68 120 56 100 56C80 56 66 68 60 92Z" fill="url(#${id}h)"/>`);
    // headwear
    if (hat === 'cap') p.push(`<path d="M60 78C60 46 80 32 100 32C120 32 140 46 140 78Z" fill="${top}"/><path d="M58 78Q100 66 150 78Q154 88 140 88Q100 78 60 86Z" fill="${top2}"/><circle cx="100" cy="34" r="3" fill="${top2}"/><path d="M90 50L110 50L108 62L92 62Z" fill="${acc}"/>`);
    if (hat === 'beanie') p.push(`<path d="M59 82C57 44 78 26 100 26C122 26 143 44 141 82Z" fill="${top}"/><path d="M57 72Q100 60 143 72L143 88Q100 76 57 88Z" fill="${top2}"/><circle cx="100" cy="22" r="9" fill="${acc}"/>`);
    // glasses
    if (glasses === 'shades') p.push(`<path d="M70 94L96 94L94 106Q83 112 72 104Z M104 94L130 94L128 104Q117 112 106 106Z" fill="url(#${id}g)"/><path d="M68 94L132 94M96 97L104 97" stroke="#0a0a0a" stroke-width="2.4"/><path d="M76 97L84 97" stroke="#fff" stroke-opacity="0.5" stroke-width="1.6"/>`);
    if (glasses === 'round') p.push(`<circle cx="84" cy="100" r="11" fill="#bfe3ff" fill-opacity="0.12" stroke="#1a1a1a" stroke-width="2.4"/><circle cx="116" cy="100" r="11" fill="#bfe3ff" fill-opacity="0.12" stroke="#1a1a1a" stroke-width="2.4"/><path d="M95 99Q100 96 105 99M73 98L62 96M127 98L138 96" stroke="#1a1a1a" stroke-width="2.2" fill="none"/>`);
  } else {
    // full-face race helmet with a dark visor (Der Schatten)
    p.push(`<path d="M48 104C46 52 72 26 100 26C130 26 154 52 152 104C152 136 142 160 124 168L76 168C58 160 48 136 48 104Z" fill="url(#${id}t)"/>`);
    p.push(`<path d="M56 90Q100 74 144 90L140 122Q100 112 60 122Z" fill="url(#${id}v)"/><path d="M64 88Q90 80 112 81" stroke="#fff" stroke-opacity="0.35" stroke-width="3" fill="none"/>`);
    p.push(`<path d="M70 52Q100 40 130 52" stroke="${acc}" stroke-width="5" fill="none"/><path d="M84 150L116 150" stroke="${top2}" stroke-width="6" stroke-linecap="round"/>`);
  }
  return `<svg class="avatar mood-${mood}" viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg">${p.join('')}</svg>`;
}
