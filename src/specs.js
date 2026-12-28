// Player car specifications. Kept free of three.js so the physics can be
// tested on its own. All names are fictional.
// Power, mass, top speed and 0-100 / 0-200 km/h times are those of the real cars each one is modelled on;
// cal (fitted with a straight-line run of the vehicle model) makes the game car hit those times:
// kP scales the power for 0-200 (top speed unchanged), kL the launch pull and traction for 0-100.
export const CARS = [
  {
    id: 'm3', name: 'BAYERN M-DREI', sub: 'Competition · sport sedan',
    engine: '3.0 L twin-turbo inline-6', ps: 510, mass: 1730, vmax: 290, zeroTo100: 3.9, zeroTo200: 12.5, cal: { kP: 0.982, kL: 1.059 },
    handling: 1.0, awd: false, gears: 8, redline: 7200, idle: 850,
    colors: [0x1f6b3a, 0x0f3d8a, 0xd9d9d9, 0x111114, 0xf2c200, 0xb01018],
    sound: { cyl: 6, f1: 150, f2: 520, bright: 0.75, decay: 95, rasp: 0.35, turbo: 0.5, pops: 0.6, uneven: 0.08, gain: 1.0 },
    body: {
      L: 4.79, W: 1.90, H: 1.43, c: 0.16, wheelR: 0.345, wb: 2.86, fo: 0.86,
      hoodH: 0.80, noseH: 0.52, cowlH: 0.95, cowlX: 0.72, roofF: 0.05, roofR: -1.05,
      baseR: -1.72, beltR: 0.98, deckH: 0.96, tailH: 0.92,
      pillars: [-0.38], grille: 'kidney', head: 'slim', tail: 'L', wing: 'lip', exhaust: 'quad', flare: 0.03,
    },
  },
  {
    id: 'rs6', name: 'INGOLSTADT RS-SECHS', sub: 'Avant · super wagon',
    engine: '4.0 L biturbo V8', ps: 630, mass: 2075, vmax: 305, zeroTo100: 3.4, zeroTo200: 12.0, cal: { kP: 0.909, kL: 0.933 },
    handling: 0.92, awd: true, gears: 8, redline: 6800, idle: 800,
    colors: [0x6e7379, 0x101114, 0x7a1420, 0x16356e, 0xe9e9ea, 0x2e4d3a],
    sound: { cyl: 8, f1: 105, f2: 380, bright: 0.6, decay: 70, rasp: 0.3, turbo: 0.45, pops: 0.8, uneven: 0.45, gain: 1.05 },
    body: {
      L: 4.99, W: 1.95, H: 1.46, c: 0.15, wheelR: 0.36, wb: 2.93, fo: 0.92,
      hoodH: 0.84, noseH: 0.55, cowlH: 0.98, cowlX: 0.78, roofF: 0.12, roofR: -2.0,
      baseR: -2.36, beltR: 1.0, deckH: 0.99, tailH: 0.95,
      pillars: [-0.3, -1.25], grille: 'hex', head: 'angular', tail: 'bar', wing: 'roof', exhaust: 'oval', flare: 0.05,
    },
  },
  {
    id: 'maybach', name: 'STUTTGART MAIBACH S', sub: 'Landaulet · luxury limousine',
    engine: '6.0 L biturbo V12', ps: 612, mass: 2350, vmax: 250, zeroTo100: 4.5, zeroTo200: 15.0, cal: { kP: 1.059, kL: 0.783 },
    handling: 0.78, awd: true, gears: 9, redline: 6000, idle: 650,
    colors: [0x0c0c10, 0x3b2a1e, 0x1a2540, 0xc9c5bb, 0x4a0f18, 0x23362b],
    twoTone: [0xb9b6ad, 0xcbb892, 0xc0c0c4, 0x15151a, 0xd8cdb8, 0xbfc2b8],
    sound: { cyl: 12, f1: 95, f2: 300, bright: 0.3, decay: 80, rasp: 0.12, turbo: 0.2, pops: 0.0, uneven: 0.03, gain: 0.8 },
    body: {
      L: 5.47, W: 1.92, H: 1.51, c: 0.17, wheelR: 0.36, wb: 3.40, fo: 0.90,
      hoodH: 0.90, noseH: 0.62, cowlH: 1.02, cowlX: 0.95, roofF: 0.30, roofR: -1.55,
      baseR: -2.12, beltR: 1.03, deckH: 0.98, tailH: 0.90,
      pillars: [-0.2, -1.2], grille: 'chrome', head: 'big', tail: 'L', wing: 'none', exhaust: 'oval', flare: 0.0, chromeTrim: true,
    },
  },
  {
    id: 'v10', name: 'TORO URAGANO', sub: 'V10 · mid-engine supercar',
    engine: '5.2 L naturally aspirated V10', ps: 640, mass: 1490, vmax: 325, zeroTo100: 2.9, zeroTo200: 9.0, cal: { kP: 0.891, kL: 0.925 },
    handling: 1.12, awd: true, gears: 7, redline: 8600, idle: 950,
    colors: [0x7bd10f, 0xf28a00, 0xf6e000, 0xe8e8ea, 0x0e0e12, 0x0a5bd0],
    sound: { cyl: 10, f1: 190, f2: 760, bright: 1.0, decay: 120, rasp: 0.55, turbo: 0.0, pops: 0.9, uneven: 0.12, gain: 1.1 },
    body: {
      L: 4.52, W: 1.93, H: 1.17, c: 0.12, wheelR: 0.35, wb: 2.62, fo: 1.06,
      hoodH: 0.64, noseH: 0.37, cowlH: 0.79, cowlX: 0.95, roofF: -0.05, roofR: -0.55,
      baseR: -1.75, beltR: 0.92, deckH: 0.90, tailH: 0.84,
      pillars: [], grille: 'intakes', head: 'y', tail: 'y', wing: 'lip', exhaust: 'center2', flare: 0.04, midEngine: true,
    },
  },
  {
    id: 'v12', name: 'TORO AVENTURA SV', sub: 'V12 · flagship supercar',
    engine: '6.5 L naturally aspirated V12', ps: 770, mass: 1575, vmax: 350, zeroTo100: 2.8, zeroTo200: 8.6, cal: { kP: 0.773, kL: 1.002 },
    handling: 1.05, awd: true, gears: 7, redline: 8700, idle: 950,
    colors: [0xe8a400, 0xc40d12, 0x10a0c8, 0x0e0e12, 0xf0f0f2, 0x6a1fb0],
    sound: { cyl: 12, f1: 175, f2: 820, bright: 1.0, decay: 125, rasp: 0.6, turbo: 0.0, pops: 1.0, uneven: 0.05, gain: 1.15 },
    body: {
      L: 4.84, W: 2.03, H: 1.14, c: 0.115, wheelR: 0.365, wb: 2.70, fo: 1.14,
      hoodH: 0.62, noseH: 0.35, cowlH: 0.80, cowlX: 1.05, roofF: 0.05, roofR: -0.5,
      baseR: -1.95, beltR: 0.90, deckH: 0.88, tailH: 0.82,
      pillars: [], grille: 'intakes', head: 'y', tail: 'y', wing: 'wing', exhaust: 'center1', flare: 0.05, midEngine: true,
    },
  },
  {
    id: 'w16', name: 'MOLSHEIM W16', sub: 'Super Sport · hypercar',
    engine: '8.0 L quad-turbo W16', ps: 1600, mass: 1995, vmax: 440, zeroTo100: 2.4, zeroTo200: 5.8, cal: { kP: 0.87, kL: 1.008 },
    handling: 0.98, awd: true, gears: 7, redline: 7100, idle: 750,
    colors: [0x0a2a6e, 0x101014, 0xb8180f, 0xe6e6e8, 0x0f5e58, 0xd96a00],
    twoTone: [0x05070f, 0x2a2a30, 0x101014, 0x0a2a6e, 0x08090c, 0x101014],
    sound: { cyl: 16, f1: 80, f2: 330, bright: 0.55, decay: 60, rasp: 0.3, turbo: 1.0, pops: 0.4, uneven: 0.1, gain: 1.2 },
    body: {
      L: 4.72, W: 2.04, H: 1.21, c: 0.12, wheelR: 0.37, wb: 2.71, fo: 1.0,
      hoodH: 0.70, noseH: 0.44, cowlH: 0.86, cowlX: 0.80, roofF: -0.10, roofR: -0.70,
      baseR: -1.95, beltR: 0.96, deckH: 0.93, tailH: 0.86,
      pillars: [], grille: 'horseshoe', head: 'quad', tail: 'bar', wing: 'wing', exhaust: 'center2', flare: 0.04, midEngine: true, cLine: true,
    },
  },
  {
    id: 'r6', name: 'WOLFSBURG R-SECHS', sub: 'Stage 3 · modded hot hatch',
    engine: '3.6 L VR6 big turbo', ps: 580, mass: 1520, vmax: 300, zeroTo100: 3.2, zeroTo200: 10.0, cal: { kP: 0.936, kL: 0.883 },
    handling: 1.08, awd: true, gears: 7, redline: 7400, idle: 900,
    colors: [0x1d4fa8, 0xf0f0ee, 0x6d7177, 0x0d0d0f, 0xc8102e, 0x7fd0c8],
    blackWheels: true,
    sound: { cyl: 6, f1: 165, f2: 620, bright: 0.9, decay: 105, rasp: 0.6, turbo: 0.95, pops: 1.0, uneven: 0.18, gain: 1.25 },
    body: {
      L: 4.29, W: 1.84, H: 1.40, c: 0.115, wheelR: 0.345, wb: 2.63, fo: 0.86,
      hoodH: 0.83, noseH: 0.53, cowlH: 0.96, cowlX: 0.82, roofF: 0.22, roofR: -1.42,
      baseR: -1.98, beltR: 0.99, deckH: 0.97, tailH: 0.95,
      pillars: [-0.28], grille: 'vw', head: 'slim', tail: 'bar', wing: 'roof', exhaust: 'quad', flare: 0.075,
    },
  },
  {
    id: 'm5b', name: 'SCHATTEN M-FÜNF', sub: 'Blacked out · straight pipes',
    engine: '4.4 L V8 biturbo, no silencers', ps: 760, mass: 1940, vmax: 320, zeroTo100: 3.1, zeroTo200: 9.3, cal: { kP: 0.951, kL: 1.295 },
    handling: 0.98, awd: false, gears: 8, redline: 7200, idle: 700,
    colors: [0x0a0a0b, 0x161618, 0x22252a, 0x0c111c, 0x2c2f33, 0x101010],
    matte: [false, true, true, false, true, false], blackWheels: true, blackout: true,
    sound: { cyl: 8, f1: 92, f2: 340, bright: 0.85, decay: 58, rasp: 0.85, turbo: 0.45, pops: 1.0, uneven: 0.6, gain: 1.5 },
    body: {
      L: 5.0, W: 1.93, H: 1.44, c: 0.13, wheelR: 0.36, wb: 2.98, fo: 0.9,
      hoodH: 0.82, noseH: 0.53, cowlH: 0.96, cowlX: 0.82, roofF: 0.1, roofR: -1.15,
      baseR: -1.85, beltR: 0.98, deckH: 0.96, tailH: 0.92,
      pillars: [-0.4], grille: 'kidney', head: 'slim', tail: 'L', wing: 'lip', exhaust: 'quad', flare: 0.05,
    },
  },
  {
    id: 'g4', name: 'GRAZ G-VIERHOCH²', sub: 'Portal axles · off-road icon',
    engine: '4.0 L V8 biturbo', ps: 585, mass: 3020, vmax: 210, zeroTo100: 6.0, cal: { kP: 1, kL: 0.778 }, cg: 0.82, front: 0.5,
    handling: 0.72, awd: true, gears: 9, redline: 6500, idle: 700,
    colors: [0x5b6448, 0x0e0e10, 0xe8e6df, 0x8a6a3e, 0x9aa0a6, 0x2b3a4a], matte: [true, false, false, true, false, false],
    sound: { cyl: 8, f1: 88, f2: 300, bright: 0.6, decay: 55, rasp: 0.6, turbo: 0.6, pops: 0.7, uneven: 0.45, gain: 1.3 },
    body: {
      L: 4.87, W: 2.10, H: 2.20, c: 0.46, wheelR: 0.47, wb: 2.85, fo: 0.74,
      hoodH: 1.46, noseH: 1.36, cowlH: 1.56, cowlX: 0.72, roofF: 0.5, roofR: -2.25,
      baseR: -2.36, beltR: 1.56, deckH: 1.56, tailH: 1.52,
      pillars: [-0.32, -1.38], grille: 'slats', head: 'round', tail: 'plain', wing: 'none', exhaust: 'none', flare: 0.09,
      boxy: true, spare: true, rack: true, offroad: true, tyreW: 0.36,
    },
  },
  {
    id: 'kay', name: 'ZUFFENHAUSEN KAYENNE GT', sub: 'Turbo GT · SUV coupé',
    engine: '4.0 L V8 twin-turbo', ps: 659, mass: 2220, vmax: 305, zeroTo100: 3.3, zeroTo200: 11.6, cal: { kP: 0.964, kL: 0.931 }, cg: 0.6, front: 0.55,
    handling: 0.95, awd: true, gears: 8, redline: 6800, idle: 750,
    colors: [0xc9a227, 0x1a1a1d, 0x9aa1a8, 0x7a1f2b, 0xeeeeea, 0x2a5d8a],
    sound: { cyl: 8, f1: 110, f2: 400, bright: 0.8, decay: 70, rasp: 0.5, turbo: 0.7, pops: 0.8, uneven: 0.35, gain: 1.15 },
    body: {
      L: 4.93, W: 1.99, H: 1.64, c: 0.2, wheelR: 0.4, wb: 2.9, fo: 0.95,
      hoodH: 1.0, noseH: 0.7, cowlH: 1.12, cowlX: 0.78, roofF: 0.1, roofR: -1.5,
      baseR: -2.25, beltR: 1.12, deckH: 1.08, tailH: 1.04,
      pillars: [-0.42], grille: 'intakes', head: 'quad', tail: 'bar', wing: 'roof', exhaust: 'center2', flare: 0.03,
    },
  },
  {
    id: 'xm', name: 'BAYERN X-EM LABEL', sub: 'Plug-in V8 · super SUV',
    engine: '4.4 L V8 + e-motor', ps: 748, mass: 2710, vmax: 290, zeroTo100: 3.8, zeroTo200: 13.5, cal: { kP: 0.936, kL: 0.894 }, cg: 0.64, front: 0.52,
    handling: 0.88, awd: true, gears: 8, redline: 7000, idle: 700,
    colors: [0x3b3f45, 0xe2e2df, 0x5a1b2a, 0x1c2f55, 0x0b0b0d, 0xb8c0c8],
    sound: { cyl: 8, f1: 96, f2: 360, bright: 0.75, decay: 62, rasp: 0.55, turbo: 0.55, pops: 0.8, uneven: 0.5, gain: 1.25 },
    body: {
      L: 5.11, W: 2.0, H: 1.76, c: 0.22, wheelR: 0.41, wb: 3.1, fo: 0.92,
      hoodH: 1.08, noseH: 0.8, cowlH: 1.2, cowlX: 0.85, roofF: 0.25, roofR: -1.9,
      baseR: -2.42, beltR: 1.2, deckH: 1.18, tailH: 1.12,
      pillars: [-0.35, -1.35], grille: 'kidney', kidney: 1.45, head: 'slim', tail: 'L', wing: 'roof', exhaust: 'quad', flare: 0.03,
    },
  },
  {
    id: 'dakar', name: 'ZUFFENHAUSEN ELF DAKAR', sub: 'Raised · rally sports car',
    engine: '3.0 L flat-6 twin-turbo', ps: 480, mass: 1605, vmax: 240, zeroTo100: 3.4, zeroTo200: 12.8, cal: { kP: 1.114, kL: 1.003 }, cg: 0.55, front: 0.44,
    handling: 1.0, awd: true, gears: 8, redline: 7500, idle: 800,
    colors: [0xf2f2ee, 0x2e5e3e, 0x1c3b70, 0xd4b48a, 0x16171a, 0xc8102e],
    sound: { cyl: 6, f1: 160, f2: 640, bright: 0.85, decay: 110, rasp: 0.55, turbo: 0.6, pops: 0.6, uneven: 0.25, gain: 1.05 },
    body: {
      L: 4.53, W: 1.86, H: 1.36, c: 0.25, wheelR: 0.37, wb: 2.45, fo: 0.95,
      hoodH: 0.88, noseH: 0.62, cowlH: 1.0, cowlX: 0.62, roofF: 0.0, roofR: -0.85,
      baseR: -1.95, beltR: 0.97, deckH: 0.96, tailH: 0.92,
      pillars: [-0.5], grille: 'plain', head: 'round', tail: 'bar', wing: 'lip', exhaust: 'center2', flare: 0.07,
      rearEngine: true, rack: true, offroad: true, tyreW: 0.3,
    },
  },
  {
    id: 'gt3', name: 'ZUFFENHAUSEN ELF GT3 RS', sub: 'Rear-drive · track weapon',
    engine: '4.0 L flat-6 naturally aspirated', ps: 525, mass: 1450, vmax: 296, zeroTo100: 3.2, zeroTo200: 10.6, cal: { kP: 0.908, kL: 0.943 }, cg: 0.46, front: 0.44,
    handling: 1.14, awd: false, gears: 7, redline: 9000, idle: 950,
    colors: [0x9ad12b, 0xf2f2f2, 0x1d3f9a, 0x8a8f96, 0xd21a2a, 0x111114], blackWheels: true,
    sound: { cyl: 6, f1: 180, f2: 760, bright: 1.0, decay: 130, rasp: 0.7, turbo: 0, pops: 0.7, uneven: 0.12, gain: 1.1 },
    body: {
      L: 4.57, W: 1.9, H: 1.32, c: 0.11, wheelR: 0.355, wb: 2.45, fo: 0.98,
      hoodH: 0.74, noseH: 0.48, cowlH: 0.93, cowlX: 0.56, roofF: -0.05, roofR: -0.85,
      baseR: -1.98, beltR: 0.93, deckH: 0.9, tailH: 0.88,
      pillars: [-0.5], grille: 'intakes', head: 'round', tail: 'bar', wing: 'swan', exhaust: 'center2', flare: 0.06,
      rearEngine: true,
    },
  },
  {
    id: 'gtb', name: 'AFFALTERBACH GT SCHWARZ', sub: 'Black Series · front-mid V8',
    engine: '4.0 L V8 biturbo, flat-plane', ps: 730, mass: 1520, vmax: 325, zeroTo100: 3.2, zeroTo200: 9.0, cal: { kP: 0.835, kL: 1.02 }, cg: 0.45, front: 0.47,
    handling: 1.1, awd: false, gears: 7, redline: 7200, idle: 900,
    colors: [0xf07a12, 0x2a2b2e, 0xe9e9e6, 0x10101a, 0x6a737c, 0x0e4a8a], matte: [false, true, false, false, true, false],
    sound: { cyl: 8, f1: 118, f2: 470, bright: 0.95, decay: 85, rasp: 0.75, turbo: 0.5, pops: 1.0, uneven: 0.1, gain: 1.35 },
    body: {
      L: 4.6, W: 2.05, H: 1.24, c: 0.11, wheelR: 0.36, wb: 2.63, fo: 0.82,
      hoodH: 0.84, noseH: 0.5, cowlH: 0.94, cowlX: 0.05, roofF: -0.4, roofR: -1.2,
      baseR: -1.95, beltR: 0.93, deckH: 0.9, tailH: 0.88,
      pillars: [], grille: 'pana', head: 'slim', tail: 'bar', wing: 'wing', exhaust: 'quad', flare: 0.05,
    },
  },
  // ---- 1.35: the three starter cars (pick one) and the cheaper cars on the way up ----
  {
    id: 'golfo', name: 'WOLFSBURG GOLFO 1.8T', sub: 'Starter · turbo hatchback', starter: true, fwd: true, front: 0.61,
    engine: '1.8 L turbo inline-4', ps: 180, mass: 1280, vmax: 224, zeroTo100: 7.8, cal: { kP: 1, kL: 0.852 },
    handling: 0.95, awd: false, gears: 5, redline: 6300, idle: 850,
    colors: [0x2b4f8e, 0xc8cbd0, 0x8a1a1a, 0x1b1c1f, 0x2f5a36, 0xe8e6e0],
    sound: { cyl: 4, f1: 130, f2: 470, bright: 0.45, decay: 80, rasp: 0.2, turbo: 0.45, pops: 0, uneven: 0.05, gain: 0.8 },
    body: { L: 4.15, W: 1.735, H: 1.44, c: 0.15, wheelR: 0.3, wb: 2.51, fo: 0.82, hoodH: 0.84, noseH: 0.55, cowlH: 0.97, cowlX: 0.8,
      roofF: 0.2, roofR: -1.5, baseR: -1.98, beltR: 0.98, deckH: 0.97, tailH: 0.96, pillars: [-0.3], grille: 'vw', head: 'angular', tail: 'plain', wing: 'none', exhaust: 'none', flare: 0 },
  },
  {
    id: 'drei', name: 'BAYERN DREI 325i', sub: 'Starter · rear-drive saloon', starter: true, front: 0.5,
    engine: '2.5 L inline-6', ps: 192, mass: 1390, vmax: 238, zeroTo100: 7.2, cal: { kP: 1, kL: 0.826 },
    handling: 1.0, awd: false, gears: 5, redline: 6500, idle: 800,
    colors: [0x9aa3ab, 0x0f2a5c, 0x1a1a1d, 0xe9e9e6, 0x5a1218, 0x2c4a34],
    sound: { cyl: 6, f1: 135, f2: 490, bright: 0.58, decay: 85, rasp: 0.22, turbo: 0, pops: 0.05, uneven: 0.05, gain: 0.85 },
    body: { L: 4.47, W: 1.74, H: 1.42, c: 0.16, wheelR: 0.31, wb: 2.73, fo: 0.82, hoodH: 0.82, noseH: 0.54, cowlH: 0.96, cowlX: 0.76,
      roofF: 0.1, roofR: -1.05, baseR: -1.66, beltR: 0.98, deckH: 0.96, tailH: 0.92, pillars: [-0.38], grille: 'kidney', head: 'angular', tail: 'L', wing: 'none', exhaust: 'none', flare: 0 },
  },
  {
    id: 'd250', name: 'STUTTGART 300 D TURBO', sub: 'Starter · turbo diesel taxi, built like a tank', starter: true, tough: 0.5, front: 0.53,
    engine: '3.0 L turbo inline-6 diesel', ps: 177, mass: 1480, vmax: 215, zeroTo100: 8.7, cal: { kP: 1, kL: 0.798 },
    handling: 0.9, awd: false, gears: 5, redline: 4900, idle: 700,
    colors: [0xe8dcb0, 0x1a1a1d, 0x6c6f73, 0x203a5c, 0x6a1c1c, 0xdedcd6],
    sound: { cyl: 6, f1: 66, f2: 230, bright: 0.25, decay: 55, rasp: 0.35, turbo: 0.3, pops: 0, uneven: 0.25, gain: 0.95 },
    body: { L: 4.74, W: 1.74, H: 1.44, c: 0.12, wheelR: 0.31, wb: 2.8, fo: 0.86, hoodH: 0.84, noseH: 0.6, cowlH: 0.98, cowlX: 0.78,
      roofF: 0.12, roofR: -1.15, baseR: -1.74, beltR: 1.0, deckH: 0.98, tailH: 0.95, pillars: [-0.38], grille: 'chrome', head: 'big', tail: 'bar', wing: 'none', exhaust: 'none', flare: 0, boxy: true },
  },
  {
    id: 'gti', name: 'WOLFSBURG GOLFO GTI', sub: 'Hot hatch · the classic', fwd: true, front: 0.6,
    engine: '2.0 L turbo inline-4', ps: 230, mass: 1336, vmax: 248, zeroTo100: 6.4, zeroTo200: 22.0, cal: { kP: 1.086, kL: 0.911 },
    handling: 1.02, awd: false, gears: 6, redline: 6500, idle: 850,
    colors: [0xb01018, 0x1b1c1f, 0xe9e9e6, 0x6e7379, 0x123e7a, 0xd4d4d0],
    sound: { cyl: 4, f1: 140, f2: 520, bright: 0.6, decay: 90, rasp: 0.3, turbo: 0.55, pops: 0.25, uneven: 0.05, gain: 0.95 },
    body: { L: 4.22, W: 1.76, H: 1.47, c: 0.15, wheelR: 0.32, wb: 2.58, fo: 0.84, hoodH: 0.85, noseH: 0.54, cowlH: 0.98, cowlX: 0.8,
      roofF: 0.18, roofR: -1.55, baseR: -2.0, beltR: 0.99, deckH: 0.98, tailH: 0.96, pillars: [-0.3], grille: 'vw', head: 'slim', tail: 'bar', wing: 'roof', exhaust: 'center2', flare: 0.02 },
  },
  {
    id: 'drei330', name: 'BAYERN DREI 330i', sub: 'Straight-six saloon', front: 0.5,
    engine: '3.0 L inline-6', ps: 258, mass: 1430, vmax: 250, zeroTo100: 5.9, zeroTo200: 20.5, cal: { kP: 1.1, kL: 0.792 },
    handling: 1.0, awd: false, gears: 6, redline: 6700, idle: 800,
    colors: [0x1a1a1d, 0x9aa3ab, 0x0f2a5c, 0xe9e9e6, 0x3a3f45, 0x7a1420],
    sound: { cyl: 6, f1: 140, f2: 500, bright: 0.65, decay: 95, rasp: 0.25, turbo: 0, pops: 0.1, uneven: 0.04, gain: 0.95 },
    body: { L: 4.47, W: 1.74, H: 1.41, c: 0.16, wheelR: 0.33, wb: 2.73, fo: 0.82, hoodH: 0.82, noseH: 0.53, cowlH: 0.96, cowlX: 0.76,
      roofF: 0.1, roofR: -1.05, baseR: -1.66, beltR: 0.98, deckH: 0.96, tailH: 0.92, pillars: [-0.38], grille: 'kidney', head: 'angular', tail: 'L', wing: 'lip', exhaust: 'oval', flare: 0.01 },
  },
  {
    id: 's4', name: 'INGOLSTADT S-VIER AVANT', sub: 'Biturbo · sleeper estate', awd: true, front: 0.57,
    engine: '2.7 L biturbo V6', ps: 265, mass: 1620, vmax: 250, zeroTo100: 5.9, zeroTo200: 21.0, cal: { kP: 1.183, kL: 0.693 },
    handling: 0.97, gears: 6, redline: 6800, idle: 800,
    colors: [0x5d6168, 0x1a1a1d, 0x153a6e, 0xd9d9d9, 0x3e5a3a, 0x6e1420],
    sound: { cyl: 6, f1: 115, f2: 420, bright: 0.55, decay: 80, rasp: 0.25, turbo: 0.6, pops: 0.15, uneven: 0.2, gain: 0.95 },
    body: { L: 4.52, W: 1.73, H: 1.42, c: 0.16, wheelR: 0.33, wb: 2.61, fo: 0.88, hoodH: 0.83, noseH: 0.55, cowlH: 0.97, cowlX: 0.78,
      roofF: 0.12, roofR: -1.85, baseR: -2.18, beltR: 0.99, deckH: 0.98, tailH: 0.95, pillars: [-0.3, -1.2], grille: 'hex', head: 'angular', tail: 'bar', wing: 'roof', exhaust: 'oval', flare: 0.02 },
  },
  {
    id: 'c32', name: 'STUTTGART C 32 KOMPRESSOR', sub: 'Supercharged V6 saloon', front: 0.53,
    engine: '3.2 L supercharged V6', ps: 354, mass: 1560, vmax: 250, zeroTo100: 5.2, zeroTo200: 18.0, cal: { kP: 0.974, kL: 0.884 },
    handling: 0.98, awd: false, gears: 5, redline: 6200, idle: 750,
    colors: [0x8d939a, 0x111114, 0x1d2f52, 0xe1e1df, 0x3a3f45, 0x5c121a],
    sound: { cyl: 6, f1: 110, f2: 400, bright: 0.6, decay: 75, rasp: 0.35, turbo: 0.35, pops: 0.25, uneven: 0.2, gain: 1.05 },
    body: { L: 4.53, W: 1.73, H: 1.43, c: 0.15, wheelR: 0.33, wb: 2.72, fo: 0.82, hoodH: 0.83, noseH: 0.55, cowlH: 0.97, cowlX: 0.76,
      roofF: 0.12, roofR: -1.08, baseR: -1.68, beltR: 0.99, deckH: 0.97, tailH: 0.93, pillars: [-0.38], grille: 'chrome', head: 'round', tail: 'bar', wing: 'lip', exhaust: 'quad', flare: 0.02 },
  },
  {
    id: 'e46', name: 'BAYERN M-DREI E46', sub: 'Classic · high-revving coupé', front: 0.51,
    engine: '3.2 L inline-6, 8,000 rpm', ps: 343, mass: 1570, vmax: 250, zeroTo100: 5.2, zeroTo200: 18.5, cal: { kP: 0.991, kL: 0.852 },
    handling: 1.03, awd: false, gears: 6, redline: 8000, idle: 900,
    colors: [0x2e4f9a, 0x9aa3ab, 0x1a1a1d, 0xe9e9e6, 0xd2a414, 0x6a1a1a],
    sound: { cyl: 6, f1: 160, f2: 560, bright: 0.85, decay: 105, rasp: 0.4, turbo: 0, pops: 0.35, uneven: 0.04, gain: 1.1 },
    body: { L: 4.49, W: 1.78, H: 1.37, c: 0.15, wheelR: 0.34, wb: 2.73, fo: 0.82, hoodH: 0.8, noseH: 0.52, cowlH: 0.94, cowlX: 0.72,
      roofF: 0.0, roofR: -1.05, baseR: -1.6, beltR: 0.96, deckH: 0.95, tailH: 0.91, pillars: [], grille: 'kidney', head: 'angular', tail: 'L', wing: 'lip', exhaust: 'quad', flare: 0.04 },
  },
];

// Chassis numbers that decide how each car turns (src/vehicle.js).
//  grip:     most lateral grip on dry tarmac, in g. Grip caps how fast the car can bend its path, so its
//            turn rate falls along 1/speed: rate (rad/s) = grip * 9.81 / speed.
//  aero:     downforce at 250 km/h as a share of the car's weight; it grows with speed squared up to
//            aeroMax. The winged supercars and the hypercar get sharper on fast sweeps; saloons barely change.
//  turnR:    smallest turning radius in metres (steering lock), so nothing spins on the spot at walking pace.
//  steerLag: how quickly the wheels follow the steering (1 = a sports saloon; heavier cars are slower).
//  yawI:     extra resistance to starting and stopping a rotation (tall, heavy SUVs feel it most).
const CHASSIS = {
  m3: { grip: 1.01, aero: 0.05, aeroMax: 0.08, turnR: 5.8, steerLag: 1.0, yawI: 1.0 },
  rs6: { grip: 1.05, aero: 0.04, aeroMax: 0.07, turnR: 6.0, steerLag: 1.15, yawI: 1.05 },
  maybach: { grip: 0.9, aero: 0.02, aeroMax: 0.04, turnR: 6.5, steerLag: 1.4, yawI: 1.2 },
  v10: { grip: 1.12, aero: 0.17, aeroMax: 0.22, turnR: 5.7, steerLag: 0.8, yawI: 0.92 },
  v12: { grip: 1.1, aero: 0.2, aeroMax: 0.24, turnR: 6.2, steerLag: 0.75, yawI: 0.92 },
  w16: { grip: 1.06, aero: 0.17, aeroMax: 0.24, turnR: 6.2, steerLag: 0.9, yawI: 0.95 },
  r6: { grip: 1.0, aero: 0.05, aeroMax: 0.08, turnR: 5.4, steerLag: 0.9, yawI: 1.0 },
  m5b: { grip: 1.0, aero: 0.05, aeroMax: 0.08, turnR: 6.1, steerLag: 1.05, yawI: 1.05 },
  g4: { grip: 0.79, aero: 0, aeroMax: 0, turnR: 6.8, steerLag: 1.7, yawI: 1.3 },
  kay: { grip: 1.07, aero: 0.04, aeroMax: 0.07, turnR: 6.1, steerLag: 1.2, yawI: 1.1 },
  xm: { grip: 0.95, aero: 0.03, aeroMax: 0.05, turnR: 6.3, steerLag: 1.35, yawI: 1.15 },
  dakar: { grip: 0.95, aero: 0.03, aeroMax: 0.05, turnR: 5.6, steerLag: 1.0, yawI: 1.0 },
  gt3: { grip: 1.18, aero: 0.22, aeroMax: 0.3, turnR: 5.6, steerLag: 0.75, yawI: 0.92 },
  gtb: { grip: 1.15, aero: 0.2, aeroMax: 0.28, turnR: 5.9, steerLag: 0.8, yawI: 0.95 },
  // the cheap cars: narrow tyres, softer steering
  golfo: { grip: 0.9, aero: 0, aeroMax: 0.02, turnR: 5.3, steerLag: 1.15, yawI: 1.0 },
  drei: { grip: 0.92, aero: 0, aeroMax: 0.02, turnR: 5.4, steerLag: 1.1, yawI: 1.0 },
  d250: { grip: 0.86, aero: 0, aeroMax: 0.02, turnR: 5.6, steerLag: 1.35, yawI: 1.1 },
  gti: { grip: 0.97, aero: 0.02, aeroMax: 0.04, turnR: 5.4, steerLag: 1.0, yawI: 1.0 },
  drei330: { grip: 0.97, aero: 0.02, aeroMax: 0.04, turnR: 5.4, steerLag: 1.0, yawI: 1.0 },
  s4: { grip: 0.98, aero: 0.02, aeroMax: 0.04, turnR: 5.7, steerLag: 1.1, yawI: 1.05 },
  c32: { grip: 0.97, aero: 0.02, aeroMax: 0.04, turnR: 5.6, steerLag: 1.05, yawI: 1.02 },
  e46: { grip: 1.0, aero: 0.03, aeroMax: 0.05, turnR: 5.5, steerLag: 0.95, yawI: 1.0 },
};
for (const c of CARS) Object.assign(c, CHASSIS[c.id] || { grip: 1, aero: 0.05, aeroMax: 0.08, turnR: 6, steerLag: 1, yawI: 1 });

// LKW mode: a 40-tonne articulated lorry, driven as one long rigid body (the trailer does not swing out).
// Governed a little above the real 90 km/h so the job stays lively; heavy, slow to steer, high centre of gravity.
// cockpit: where the cab's windscreen, dash and roof lining sit (body x forward), for the cockpit view.
export const TRUCK = {
  id: 'truck', name: 'SPEDITION 18.500', sub: 'Sattelzug · 40 t', engine: '12.8 L inline-6 diesel', ps: 640, mass: 16000, vmax: 112, zeroTo100: 21, brakeMul: 0.7,
  handling: 0.5, awd: false, gears: 6, redline: 2300, idle: 600, colors: [0xc8281e], front: 0.45, cg: 1.35,
  sound: { cyl: 6, f1: 42, f2: 150, bright: 0.2, decay: 40, rasp: 0.12, turbo: 0.8, pops: 0, uneven: 0.05, gain: 1.15 },
  body: { L: 16.5, W: 2.55, H: 4, c: 0.3, wheelR: 0.52, wb: 7.5, fo: 1.4, hoodH: 1.4, noseH: 1.2, beltR: 2, tailH: 1.3 },
  cockpit: { roofF: 7.98, roofR: 6.2, cowlX: 8.17, cowlH: 2.3, H: 2.85, beltR: 2.3, boxy: true },
  grip: 0.55, aero: 0, aeroMax: 0, turnR: 12, steerLag: 2.4, yawI: 1.1,
};
