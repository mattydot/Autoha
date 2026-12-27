// Cutscene backdrops: night scenes drawn as SVG (1600 x 900, cropped to fit any screen). Each is built once
// from fixed random numbers, so a place always looks the same. Places: the docks, Jo's garage, a street
// meet under a bridge, the Autobahn at night, a police stop, a mountain pass, a dawn finish, the haulage
// depot and the parts warehouse.

let seed = 1;
const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + R() * (b - a);

const sky = (id, a, b, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="0.6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const glow = (id, col) => `<radialGradient id="${id}"><stop offset="0" stop-color="${col}" stop-opacity="0.85"/><stop offset="0.35" stop-color="${col}" stop-opacity="0.25"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;
const stars = (n, h) => Array.from({ length: n }, () => `<circle cx="${rr(0, 1600).toFixed(0)}" cy="${rr(0, h).toFixed(0)}" r="${rr(0.6, 1.8).toFixed(1)}" fill="#fff" opacity="${rr(0.2, 0.8).toFixed(2)}"/>`).join('');
// a city skyline with lit windows
function skyline(y, col, win, n = 26) {
  let x = -20, out = '';
  while (x < 1620) {
    const w = rr(50, 130), h = rr(80, 300); out += `<rect x="${x.toFixed(0)}" y="${(y - h).toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 300).toFixed(0)}" fill="${col}"/>`;
    for (let wy = y - h + 14; wy < y - 10; wy += 18) for (let wx = x + 8; wx < x + w - 10; wx += 14) if (R() < 0.22) out += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="6" height="8" fill="${win}" opacity="${rr(0.4, 1).toFixed(2)}"/>`;
    if (R() < 0.15) out += `<rect x="${(x + w / 2 - 2).toFixed(0)}" y="${(y - h - 40).toFixed(0)}" width="4" height="40" fill="${col}"/><circle cx="${(x + w / 2).toFixed(0)}" cy="${(y - h - 42).toFixed(0)}" r="3" fill="#ff3b52"/>`;
    x += w + rr(-6, 10);
  }
  return out;
}
// a car seen from the side (a generic coupé), facing right
export function carSide(col = '#ffb81c', x = 0, y = 0, s = 1, glowCol = '') {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${glowCol ? `<ellipse cx="0" cy="6" rx="200" ry="22" fill="${glowCol}" opacity="0.55" filter="url(#blur8)"/>` : ''}
    <ellipse cx="0" cy="4" rx="190" ry="12" fill="#000" opacity="0.6"/>
    <path d="M-190 -20C-190 -46 -170 -56 -140 -60L-70 -66C-40 -100 30 -104 70 -70L150 -58C180 -54 196 -40 196 -18L194 -6L-188 -6Z" fill="${col}"/>
    <path d="M-60 -66C-34 -94 26 -96 60 -68Z" fill="#0d1420"/><path d="M-50 -68C-30 -88 0 -90 6 -68Z" fill="#26364d" opacity="0.6"/>
    <path d="M-190 -30L196 -30" stroke="#000" stroke-opacity="0.25" stroke-width="3"/>
    <path d="M150 -50L194 -40L192 -32L156 -38Z" fill="#fff6d8"/><path d="M-190 -44L-176 -46L-176 -34L-190 -32Z" fill="#ff2a3a"/>
    ${[-118, 118].map((wx) => `<circle cx="${wx}" cy="-8" r="36" fill="#0a0a0c"/><circle cx="${wx}" cy="-8" r="22" fill="#9aa3ad"/><circle cx="${wx}" cy="-8" r="8" fill="#2a2e35"/>`).join('')}
  </g>`;
}
// a standing figure in silhouette (for crowds)
const person = (x, y, s, col) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${col}"><circle cx="0" cy="-150" r="18"/><path d="M-26 -128C-30 -90 -30 -60 -22 0L-6 0L0 -60L6 0L22 0C30 -60 30 -90 26 -128C16 -134 -16 -134 -26 -128Z"/></g>`;

const BUILD = {
  docks() {
    let s = `<defs>${sky('k', '#070a1c', '#1b1c44', '#3b2347')}${glow('am', '#ffae3a')}${glow('mo', '#dfe8ff')}</defs><rect width="1600" height="900" fill="url(#k)"/>${stars(90, 380)}
      <circle cx="1260" cy="150" r="140" fill="url(#mo)"/><circle cx="1260" cy="150" r="46" fill="#eef2ff"/>`;
    s += `<g opacity="0.9">${skyline(560, '#141530', '#ffd27a')}</g>`;
    // cranes
    for (const cx of [260, 620, 1040]) s += `<g fill="#0b0c18"><rect x="${cx}" y="250" width="22" height="340"/><rect x="${cx - 160}" y="236" width="380" height="20"/><path d="M${cx + 11} 170L${cx + 30} 236L${cx - 8} 236Z"/><rect x="${cx - 120}" y="256" width="4" height="120"/></g><circle cx="${cx + 11}" cy="172" r="5" fill="#ff3b52"/><circle cx="${cx - 150}" cy="246" r="4" fill="#ffae3a"/>`;
    // containers
    const cc = ['#7a2b2b', '#1f4f7a', '#2f6b4a', '#8a6a20', '#5a2f6a'];
    for (let i = 0; i < 22; i++) { const x = i * 76 - 20, h = 3 + (R() * 3 | 0); for (let k = 0; k < h; k++) s += `<rect x="${x}" y="${600 - (k + 1) * 34}" width="74" height="32" fill="${cc[(R() * 5) | 0]}" opacity="0.75"/><path d="M${x + 6} ${600 - (k + 1) * 34 + 4}v24M${x + 20} ${600 - (k + 1) * 34 + 4}v24M${x + 34} ${600 - (k + 1) * 34 + 4}v24M${x + 48} ${600 - (k + 1) * 34 + 4}v24M${x + 62} ${600 - (k + 1) * 34 + 4}v24" stroke="#000" stroke-opacity="0.3" stroke-width="2"/>`; }
    // water and quay
    s += `<rect y="600" width="1600" height="300" fill="#060813"/>`;
    for (let i = 0; i < 70; i++) s += `<rect x="${rr(0, 1600).toFixed(0)}" y="${rr(610, 880).toFixed(0)}" width="${rr(20, 90).toFixed(0)}" height="2" fill="${R() < 0.5 ? '#ffae3a' : '#7a8cff'}" opacity="${rr(0.15, 0.5).toFixed(2)}"/>`;
    for (const lx of [140, 520, 900, 1300]) s += `<circle cx="${lx}" cy="560" r="120" fill="url(#am)" opacity="0.6"/><rect x="${lx - 3}" y="560" width="6" height="60" fill="#0b0c18"/>`;
    return s;
  },
  garage() {
    let s = `<defs>${sky('w', '#1a1f2b', '#141820', '#0c0e13')}${glow('lamp', '#ffe7b0')}${glow('neon', '#ff3fa4')}${glow('neo2', '#33c4ff')}
      <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#20242c"/><stop offset="1" stop-color="#0a0b0e"/></linearGradient></defs>
      <rect width="1600" height="900" fill="url(#w)"/>`;
    // roller door, half open, the night outside
    s += `<rect x="900" y="180" width="600" height="440" fill="#0a0e22"/>${skyline(620, '#11142a', '#ffd27a').replace(/<rect x="(-?\d+)"/g, (m, x) => (+x < 900 || +x > 1480 ? '<rect x="-999"' : m))}
      <g>${Array.from({ length: 12 }, (_, i) => `<rect x="900" y="${180 + i * 18}" width="600" height="16" fill="#3a404c"/><rect x="900" y="${194 + i * 18}" width="600" height="2" fill="#1c2027"/>`).join('')}</g>
      <rect x="884" y="170" width="16" height="460" fill="#2a2f38"/><rect x="1500" y="170" width="16" height="460" fill="#2a2f38"/>`;
    // tool wall
    s += `<rect x="80" y="200" width="620" height="300" fill="#262b33"/>`;
    for (let i = 0; i < 30; i++) for (let k = 0; k < 10; k++) s += `<circle cx="${100 + i * 20}" cy="${220 + k * 28}" r="2" fill="#151820"/>`;
    for (let i = 0; i < 16; i++) { const x = 110 + i * 36, h = rr(60, 130); s += `<rect x="${x}" y="240" width="${rr(6, 14).toFixed(0)}" height="${h.toFixed(0)}" rx="3" fill="${R() < 0.3 ? '#b3262e' : '#8b939e'}"/><circle cx="${x + 5}" cy="236" r="${rr(6, 12).toFixed(0)}" fill="none" stroke="#8b939e" stroke-width="4"/>`; }
    // neon sign
    s += `<rect x="150" y="70" width="520" height="100" fill="url(#neon)" opacity="0.5"/><text x="410" y="140" font-family="Barlow Condensed,sans-serif" font-weight="800" font-style="italic" font-size="72" text-anchor="middle" fill="#ffd1ec" stroke="#ff3fa4" stroke-width="3">JO'S WERKSTATT</text>`;
    s += `<rect x="1020" y="90" width="360" height="60" fill="url(#neo2)" opacity="0.45"/><text x="1200" y="134" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="40" text-anchor="middle" fill="#bdeeff" stroke="#33c4ff" stroke-width="2">OPEN 24 H</text>`;
    // floor, lift and a car on it
    s += `<rect y="620" width="1600" height="280" fill="url(#fl)"/><rect x="360" y="560" width="20" height="160" fill="#c9a227"/><rect x="1060" y="560" width="20" height="160" fill="#c9a227"/><rect x="340" y="560" width="760" height="16" fill="#6b6f78"/>`;
    s += carSide('#2a6be0', 720, 548, 1.6);
    s += `<path d="M720 0L560 620L880 620Z" fill="url(#lamp)" opacity="0.35"/><rect x="690" y="0" width="60" height="18" fill="#444"/>`;
    for (let i = 0; i < 4; i++) s += `<ellipse cx="${rr(100, 1500).toFixed(0)}" cy="${rr(700, 880).toFixed(0)}" rx="${rr(60, 160).toFixed(0)}" ry="${rr(8, 18).toFixed(0)}" fill="#000" opacity="0.4"/>`;
    return s;
  },
  meet() {
    let s = `<defs>${sky('k', '#05060d', '#0f1020', '#1d1622')}${glow('na', '#ff9a2a')}${glow('np', '#ff3fa4')}${glow('nb', '#33c4ff')}${glow('nv', '#a06bff')}<filter id="blur8"><feGaussianBlur stdDeviation="8"/></filter></defs>
      <rect width="1600" height="900" fill="url(#k)"/>`;
    // the motorway bridge overhead with pillars
    s += `<rect y="90" width="1600" height="110" fill="#14161d"/><rect y="200" width="1600" height="14" fill="#0b0c11"/>`;
    for (const px of [120, 560, 1000, 1440]) s += `<rect x="${px}" y="200" width="90" height="520" fill="#1d2029"/><rect x="${px}" y="200" width="14" height="520" fill="#262a35"/>
      <g transform="translate(${px + 10} ${rr(380, 520).toFixed(0)}) rotate(${rr(-8, 8).toFixed(0)})"><rect width="70" height="40" fill="${['#ff3fa4', '#ffb81c', '#33c4ff', '#a06bff'][(R() * 4) | 0]}" opacity="0.35"/></g>`;
    for (const lx of [340, 780, 1220]) s += `<circle cx="${lx}" cy="230" r="260" fill="url(#na)" opacity="0.55"/><rect x="${lx - 26}" y="212" width="52" height="8" fill="#ffd27a"/>`;
    s += `<rect y="700" width="1600" height="200" fill="#0b0c10"/>`;
    for (let i = 0; i < 9; i++) s += `<path d="M${i * 200 - 60} 900L${i * 200 + 40} 700" stroke="#ffd27a" stroke-opacity="0.12" stroke-width="6"/>`;
    // the crowd and the cars
    for (let i = 0; i < 26; i++) s += person(rr(0, 1600), rr(700, 730), rr(0.6, 0.9), '#07080c');
    s += carSide('#b3262e', 380, 760, 1.05, '#ff3fa4') + carSide('#e8e8ea', 1240, 770, 1.1, '#33c4ff') + carSide('#1f8a5b', 820, 800, 0.8, '#a06bff');
    return s;
  },
  // the haulage yard: floodlights, parked lorries with their trailers, a portacabin office
  depot() {
    let s = `<defs>${sky('k', '#05070f', '#111a2c', '#2a2533')}${glow('fl', '#fff2c4')}${glow('am', '#ffae3a')}</defs><rect width="1600" height="900" fill="url(#k)"/>${stars(60, 300)}`;
    s += `<g opacity="0.7">${skyline(520, '#10142a', '#ffd27a')}</g><rect y="520" width="1600" height="380" fill="#101216"/>`;
    // fence along the back
    s += `<rect y="470" width="1600" height="4" fill="#3a404c"/>`; for (let x = 0; x < 1600; x += 40) s += `<rect x="${x}" y="470" width="3" height="60" fill="#3a404c"/>`;
    // floodlight masts
    for (const lx of [220, 800, 1380]) s += `<rect x="${lx - 4}" y="150" width="8" height="380" fill="#1b1e26"/><rect x="${lx - 40}" y="140" width="80" height="16" fill="#e8e3cf"/><path d="M${lx} 150L${lx - 330} 900L${lx + 330} 900Z" fill="url(#fl)" opacity="0.22"/>`;
    // lorries: cab and box trailer, side on
    const cols = ['#c8281e', '#1f4f7a', '#e8e6e0', '#2f6b4a'];
    for (let i = 0; i < 3; i++) { const x = 30 + i * 520, y = 680 + (i % 2) * 50, c = cols[i];
      s += `<rect x="${x}" y="${y - 190}" width="290" height="170" fill="${i === 2 ? '#d8d6cf' : '#c9ccd2'}"/><rect x="${x}" y="${y - 190}" width="290" height="10" fill="#8b939e"/>
        <text x="${x + 145}" y="${y - 95}" font-family="Barlow Condensed,sans-serif" font-weight="800" font-size="30" text-anchor="middle" fill="#2a2e35" textLength="250" lengthAdjust="spacingAndGlyphs">SPEDITION BRUNO</text>
        <path d="M${x + 296} ${y - 150}h70l30 50v80h-100Z" fill="${c}"/><path d="M${x + 314} ${y - 138}h46l20 34h-66Z" fill="#0d1420"/>
        ${[x + 50, x + 110, x + 340].map((wx) => `<circle cx="${wx}" cy="${y - 10}" r="24" fill="#0a0a0c"/><circle cx="${wx}" cy="${y - 10}" r="10" fill="#8b939e"/>`).join('')}`; }
    // the office: a portacabin with a lit window
    s += `<rect x="1240" y="350" width="300" height="120" fill="#2c3340"/><rect x="1270" y="375" width="90" height="50" fill="#ffd27a" opacity="0.85"/><rect x="1390" y="380" width="50" height="90" fill="#151820"/>
      <text x="1390" y="342" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="30" text-anchor="middle" fill="#ffd27a">BÜRO · DISPO</text>`;
    for (let i = 0; i < 6; i++) s += `<ellipse cx="${rr(100, 1500).toFixed(0)}" cy="${rr(760, 880).toFixed(0)}" rx="${rr(60, 180).toFixed(0)}" ry="${rr(6, 14).toFixed(0)}" fill="#ffae3a" opacity="0.08"/>`;
    return s;
  },
  // inside the parts warehouse: high racks of boxes, a forklift, a loading bay door open to the night
  warehouse() {
    let s = `<defs>${sky('w', '#1d222b', '#161a21', '#0d0f13')}${glow('lamp', '#e9f2ff')}</defs><rect width="1600" height="900" fill="url(#w)"/>`;
    for (const lx of [300, 800, 1300]) s += `<rect x="${lx - 70}" y="40" width="140" height="10" fill="#cfd8e6"/><path d="M${lx} 50L${lx - 260} 900L${lx + 260} 900Z" fill="url(#lamp)" opacity="0.16"/>`;
    // racks
    for (let r = 0; r < 3; r++) { const x0 = 40 + r * 360; s += `<rect x="${x0}" y="160" width="10" height="520" fill="#2d64b0"/><rect x="${x0 + 320}" y="160" width="10" height="520" fill="#2d64b0"/>`;
      for (let k = 0; k < 4; k++) { const y = 260 + k * 120; s += `<rect x="${x0}" y="${y}" width="330" height="10" fill="#e07a1a"/>`;
        for (let b = 0; b < 5; b++) if (R() < 0.85) s += `<rect x="${x0 + 14 + b * 62}" y="${y - rr(50, 90).toFixed(0)}" width="56" height="${(rr(50, 90)).toFixed(0)}" fill="${R() < 0.5 ? '#b08a5a' : '#9c7748'}" transform="translate(0 0)"/>`; } }
    s += `<text x="560" y="130" font-family="Barlow Condensed,sans-serif" font-weight="800" font-size="56" text-anchor="middle" fill="#d6dbe4">TEILEWERK HARBURG</text>`;
    // the loading bay, open
    s += `<rect x="1150" y="200" width="380" height="460" fill="#070a18"/>${stars(25, 120).replace(/cy="(\d+)"/g, (m, y) => `cy="${+y + 210}"`).replace(/cx="(\d+)"/g, (m, x) => `cx="${1150 + (+x % 380)}"`)}
      <rect x="1150" y="200" width="380" height="60" fill="#3a404c"/><rect x="1130" y="190" width="20" height="480" fill="#c9a227"/><rect x="1530" y="190" width="20" height="480" fill="#c9a227"/>`;
    // floor, a pallet and a forklift
    s += `<rect y="660" width="1600" height="240" fill="#121419"/><rect x="0" y="660" width="1600" height="6" fill="#c9a227" opacity="0.6"/>`;
    s += `<rect x="640" y="600" width="200" height="16" fill="#8a6a3a"/><rect x="650" y="520" width="180" height="80" fill="#b08a5a"/><text x="740" y="570" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="18" text-anchor="middle" fill="#3a2a18">FRAGILE · ST. PAULI</text>`;
    s += `<g transform="translate(940 520)"><rect x="0" y="40" width="150" height="90" fill="#e8b21a"/><rect x="20" y="-60" width="10" height="100" fill="#2a2e35"/><rect x="60" y="-60" width="10" height="100" fill="#2a2e35"/><rect x="20" y="-60" width="80" height="8" fill="#2a2e35"/>
      <rect x="-60" y="110" width="70" height="8" fill="#6b6f78"/><circle cx="30" cy="140" r="22" fill="#0a0a0c"/><circle cx="120" cy="140" r="22" fill="#0a0a0c"/></g>`;
    return s;
  },
  autobahn() {
    let s = `<defs>${sky('k', '#04060f', '#0d1530', '#24223c')}${glow('tl', '#ff2a3a')}${glow('hl', '#fff1c8')}</defs><rect width="1600" height="900" fill="url(#k)"/>${stars(70, 340)}`;
    s += `<path d="M0 470L260 420L520 450L760 400L1040 440L1300 410L1600 450L1600 520L0 520Z" fill="#0a0c18"/>`;
    s += `<path d="M640 500L960 500L1600 900L0 900Z" fill="#14161c"/><path d="M800 500L800 900" stroke="#fff" stroke-opacity="0" />`;
    for (let i = 0; i < 9; i++) { const t0 = i / 9, t1 = t0 + 0.05, y0 = 500 + t0 * t0 * 400, y1 = 500 + t1 * t1 * 400; for (const lx of [-0.33, 0.33]) s += `<path d="M${800 + lx * (160 + t0 * 640)} ${y0}L${800 + lx * (160 + t1 * 640)} ${y1}" stroke="#e8e8e8" stroke-width="${2 + t0 * 10}" opacity="0.7"/>`; }
    s += `<path d="M640 500L0 900M960 500L1600 900" stroke="#e8e8e8" stroke-width="6" opacity="0.6"/><path d="M630 496L-40 880" stroke="#8b939e" stroke-width="10"/><path d="M970 496L1640 880" stroke="#8b939e" stroke-width="10"/>`;
    // a blue motorway sign
    s += `<rect x="1060" y="300" width="300" height="130" rx="8" fill="#1f4aa8" stroke="#fff" stroke-width="5"/><text x="1210" y="358" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="44" text-anchor="middle" fill="#fff">München</text><text x="1210" y="408" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="34" text-anchor="middle" fill="#fff">Hannover  152</text><rect x="1200" y="430" width="8" height="80" fill="#555"/>`;
    // speed streaks: tail lights ahead, head lights coming
    for (let i = 0; i < 26; i++) { const y = rr(520, 700); s += `<rect x="${rr(560, 1000).toFixed(0)}" y="${y.toFixed(0)}" width="${rr(40, 160).toFixed(0)}" height="3" fill="${R() < 0.6 ? '#ff2a3a' : '#fff1c8'}" opacity="${rr(0.3, 0.8).toFixed(2)}"/>`; }
    s += `<circle cx="760" cy="540" r="80" fill="url(#tl)" opacity="0.6"/><circle cx="860" cy="540" r="80" fill="url(#tl)" opacity="0.6"/>`;
    return s;
  },
  police() {
    let s = `<defs>${sky('k', '#04060f', '#0b1022', '#141a2a')}${glow('b', '#2a6bff')}${glow('r', '#ff2a3a')}</defs><rect width="1600" height="900" fill="url(#k)"/>${stars(40, 300)}
      <path d="M0 520L1600 520L1600 900L0 900Z" fill="#101318"/><path d="M0 600L1600 560" stroke="#fff" stroke-opacity="0.5" stroke-width="5" stroke-dasharray="60 50"/>`;
    s += `<g class="flash-b"><circle cx="1100" cy="560" r="520" fill="url(#b)" opacity="0.55"/></g><g class="flash-r"><circle cx="1320" cy="560" r="420" fill="url(#r)" opacity="0.4"/></g>`;
    s += carSide('#e8e8ea', 1180, 700, 1.25) + `<rect x="1130" y="604" width="90" height="12" rx="4" fill="#2a6bff"/><rect x="1160" y="604" width="30" height="12" fill="#ff2a3a"/><rect x="1000" y="650" width="340" height="14" fill="#1a7a4a" opacity="0.9"/>`;
    for (let i = 0; i < 8; i++) s += `<path d="M${200 + i * 80} 640L${210 + i * 80} 700L${190 + i * 80} 700Z" fill="#ff6a1a"/><rect x="${193 + i * 80}" y="666" width="14" height="6" fill="#fff"/>`;
    return s;
  },
  pass() {
    let s = `<defs>${sky('k', '#03040c', '#0f1636', '#2b2a4a')}${glow('mo', '#dfe8ff')}${glow('fog', '#8090c0')}</defs><rect width="1600" height="900" fill="url(#k)"/>${stars(140, 420)}
      <circle cx="380" cy="170" r="170" fill="url(#mo)"/><circle cx="380" cy="170" r="54" fill="#f1f4ff"/>`;
    s += `<path d="M0 520L180 330L320 420L520 250L700 400L880 300L1100 440L1300 280L1600 460L1600 900L0 900Z" fill="#141a33"/>
      <path d="M0 620L220 470L420 560L640 420L860 560L1080 460L1340 580L1600 500L1600 900L0 900Z" fill="#0c1024"/>`;
    s += `<ellipse cx="800" cy="640" rx="900" ry="80" fill="url(#fog)" opacity="0.25"/>`;
    // a serpentine road climbing the hill
    s += `<path d="M120 900C400 820 1300 820 1200 740C1100 660 400 700 520 620C640 540 1200 580 1100 520" stroke="#20242e" stroke-width="44" fill="none"/><path d="M120 900C400 820 1300 820 1200 740C1100 660 400 700 520 620C640 540 1200 580 1100 520" stroke="#e8e8e8" stroke-width="2" stroke-dasharray="20 22" fill="none" opacity="0.6"/>`;
    for (let i = 0; i < 70; i++) { const x = rr(0, 1600), y = rr(640, 900), h = rr(40, 110); s += `<path d="M${x.toFixed(0)} ${(y - h).toFixed(0)}L${(x + h * 0.28).toFixed(0)} ${y.toFixed(0)}L${(x - h * 0.28).toFixed(0)} ${y.toFixed(0)}Z" fill="#05070f"/>`; }
    s += `<circle cx="1100" cy="520" r="6" fill="#fff6d8"/><circle cx="1114" cy="522" r="6" fill="#fff6d8"/>`;
    return s;
  },
  dawn() {
    let s = `<defs>${sky('k', '#1a2350', '#d0587a', '#ffb35a')}${glow('sun', '#ffe0a0')}</defs><rect width="1600" height="900" fill="url(#k)"/>
      <circle cx="800" cy="600" r="420" fill="url(#sun)"/><circle cx="800" cy="610" r="110" fill="#fff0c8"/>`;
    s += `<path d="M0 600L200 420L360 520L560 360L760 520L960 380L1160 520L1380 400L1600 560L1600 900L0 900Z" fill="#3a2a4a"/><path d="M0 700L300 560L600 660L900 560L1200 660L1600 580L1600 900L0 900Z" fill="#20182c"/>`;
    s += carSide('#cfd3da', 800, 800, 1.4, '#ffb81c');
    return s;
  },
};
const cache = {};
export function sceneSVG(name) {
  if (!cache[name]) { seed = [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483646 + 1; cache[name] = `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><filter id="blur8"><feGaussianBlur stdDeviation="8"/></filter></defs>${(BUILD[name] || BUILD.docks)()}</svg>`; }
  return cache[name];
}
export const SCENE_NAMES = Object.keys(BUILD);
