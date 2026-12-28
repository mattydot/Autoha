// Hamburg, part two: the open world. Real streets, buildings, water and trees from OpenStreetMap (true scale,
// 23 x 20 km: the city, its suburbs, the harbour, the Autobahnen and the Vierlande villages) in one piece, streamed
// in 500 m tiles round the car. It answers the same questions as a race track or the Landstrasse (grip, height,
// walls, traffic), so the car, cameras and weather are the game's own. Map data (c) OpenStreetMap contributors.
import * as THREE from 'three';
import { Net, inflate, decode, buildTile, DEPOT, yardAt, inYard } from './hamburg-build.js';
import { canvasTex, clamp, lerp, rng } from './course.js';
import { sat, resolve } from './physics.js';
import { everyday } from './country.js';
import { lodFor } from './cars.js';
import { asphaltNormal } from './gfx.js';
import { VIEW } from './view.js';
import { treeTex } from './trees.js';
import { People, signSheet, fenceSheet, powerLines, townSign } from './citylife.js';
import { Trams } from './tram.js';
import { Farms } from './farm.js';
import { Cops } from './citycops.js';
import { landmark, pylon, craneParts, BOXES } from './landmarks.js';

const KMH = 3.6, wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const WALL = { x: 0, s: 0, psi: 0, L: 1, W: 0.5, vx: 0, vs: 0, r: 0, m: Infinity, I: Infinity };

/* ------------------------------ painted surfaces ------------------------------ */
const speck = (g, w, h, n, cols, s = 1.6) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };
function brick(g, w, h, base, mortar, rows, len) { g.fillStyle = mortar; g.fillRect(0, 0, w, h); const bh = h / rows, bw = w / len; const [r0, g0, b0] = base;
  for (let y = 0; y < rows; y++) for (let x = -1; x <= len; x++) { const k = 0.8 + Math.random() * 0.35; g.fillStyle = `rgb(${r0 * k | 0},${g0 * k | 0},${b0 * k | 0})`; g.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + 0.4, y * bh + 0.4, bw - 0.8, bh - 0.8); } }
const plasterC = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); speck(g, w, h, 900, ['rgba(0,0,0,0.035)', 'rgba(255,255,255,0.05)'], 3); };
// a front is painted 4 bays wide; window panes are cut out of the alpha channel, so the shader can light and mirror them
const GLASS = 'rgba(46,58,70,';
function pane(g, x, y, w, h, frame, bars = 1, cross = 0) { g.fillStyle = frame; g.fillRect(x - 2.5, y - 2.5, w + 5, h + 5); g.clearRect(x, y, w, h); g.fillStyle = GLASS + '0.02)'; g.fillRect(x, y, w, h); g.fillStyle = frame; for (let i = 1; i <= bars; i++) g.fillRect(x + w * i / (bars + 1) - 1.2, y, 2.4, h); for (let i = 1; i <= cross; i++) g.fillRect(x, y + h * i / (cross + 1) - 1.2, w, 2.4); }
const BR = { dark: [112, 58, 46], red: [146, 70, 50], clink: [94, 52, 48], warm: [164, 84, 58] };
const UP = [   // two floors, four bays
  (g, w, h) => { brick(g, w, h, BR.red, '#8d7f74', 44, 26); for (let f = 0; f < 2; f++) { g.fillStyle = '#7f8f86'; g.fillRect(0, f * h / 2 + h / 2 - 5, w, 4); for (let i = 0; i < 4; i++) { const x = (i + 0.24) * w / 4, y = f * h / 2 + h * 0.15; g.fillStyle = '#5c2f26'; g.beginPath(); g.arc(x + w * 0.065, y, w * 0.085, Math.PI, 0); g.fill(); g.fillStyle = '#d8cdb8'; g.fillRect(x - 5, y + h * 0.25, w * 0.13 + 10, 4); pane(g, x, y - 4, w * 0.13, h * 0.25, '#3b4a44', 1, 3); } } },
  (g, w, h) => { brick(g, w, h, BR.clink, '#5b4a46', 46, 24); for (let i = 0; i <= 4; i++) { g.fillStyle = 'rgba(44,24,22,0.75)'; g.fillRect(i * w / 4 - 7, 0, 14, h); } for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) pane(g, (i + 0.2) * w / 4, f * h / 2 + h * 0.1, w * 0.15, h * 0.28, '#e9e6dc', 1, 3); },
  (g, w, h) => { plasterC(g, w, h, '#f1ebdd'); for (let f = 0; f < 2; f++) { const y0 = f * h / 2; g.fillStyle = '#d9d0bd'; g.fillRect(0, y0 + h / 2 - 9, w, 5); g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, y0 + h / 2 - 4, w, 3); for (let i = 0; i < 4; i++) { const x = (i + 0.3) * w / 4, y = y0 + h * 0.11; g.fillStyle = '#fffaf0'; g.fillRect(x - 9, y - 11, w * 0.1 + 18, 7); if (f) { g.beginPath(); g.moveTo(x - 10, y - 11); g.lineTo(x + w * 0.05, y - 22); g.lineTo(x + w * 0.1 + 10, y - 11); g.fill(); } g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x - 9, y - 4, w * 0.1 + 18, 2); g.fillStyle = '#e4dac6'; g.fillRect(x - 7, y, 5, h * 0.29); g.fillRect(x + w * 0.1 + 2, y, 5, h * 0.29); pane(g, x, y, w * 0.1, h * 0.28, '#fbf9f3', 1, 1); g.fillStyle = '#cfc5af'; g.fillRect(x - 8, y + h * 0.29, w * 0.1 + 16, 5); } } },
  (g, w, h) => { brick(g, w, h, BR.warm, '#a08c80', 40, 24); for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) { const x = (i + 0.2) * w / 4, y = f * h / 2 + h * 0.12; pane(g, x, y, w * 0.15, h * 0.24, '#f4f2ec', i % 2 ? 2 : 1, 1); g.fillStyle = '#c9b9a6'; g.fillRect(x - 5, y + h * 0.245, w * 0.15 + 10, 4); } },
  (g, w, h) => { g.fillStyle = '#c9d0d4'; g.fillRect(0, 0, w, h); for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) { const k = (i + f) % 3; pane(g, (i + 0.05) * w / 4, f * h / 2 + h * 0.06, w * 0.225, h * 0.38, k ? '#8b959b' : '#dfe4e6', k ? 0 : 1, 0); } },
  (g, w, h) => { plasterC(g, w, h, '#e9e3d6'); for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) { const x = (i + 0.18) * w / 4, y = f * h / 2 + h * 0.1; if (i === 2) { pane(g, x, y, w * 0.16, h * 0.34, '#f7f6f2', 1, 0); g.fillStyle = '#b9b2a4'; g.fillRect(x - 12, y + h * 0.2, w * 0.16 + 24, h * 0.16); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x - 12, y + h * 0.36, w * 0.16 + 24, 5); } else pane(g, x, y, w * 0.15, h * 0.24, '#f7f6f2', 1, 0); } },
  (g, w, h) => { brick(g, w, h, BR.red, '#b4a193', 42, 24); for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) { const x = (i + 0.22) * w / 4, y = f * h / 2 + h * 0.14; pane(g, x, y, w * 0.13, h * 0.22, '#fafaf6', 1, 1); g.fillStyle = '#7d3a2c'; g.fillRect(x - 5, y + h * 0.225, w * 0.13 + 10, 5); } },
  (g, w, h) => { g.fillStyle = '#c3cbd0'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = x % 16 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)'; g.fillRect(x, 0, 4, h); } pane(g, w * 0.04, h * 0.08, w * 0.92, h * 0.07, '#9aa4aa', 11, 0); },
  (g, w, h) => { plasterC(g, w, h, '#d9ccb2'); for (let y = 0; y < h; y += h / 10) { g.fillStyle = 'rgba(0,0,0,0.09)'; g.fillRect(0, y, w, 1.6); } for (let f = 0; f < 2; f++) { g.fillStyle = '#c2b495'; g.fillRect(0, f * h / 2 + h / 2 - 7, w, 6); for (let i = 0; i < 4; i++) { const x = (i + 0.26) * w / 4, y = f * h / 2 + h * 0.1; g.fillStyle = '#c8bb9e'; g.fillRect(x - 7, y - 8, w * 0.12 + 14, h * 0.34); pane(g, x, y, w * 0.12, h * 0.29, '#5a5046', 1, 2); } } },
  (g, w, h) => { brick(g, w, h, BR.red, '#d9d2c4', 40, 22); g.fillStyle = '#f2ede0'; g.lineCap = 'butt'; const B = '#f4f1e6'; for (let f = 0; f <= 2; f++) { g.fillStyle = B; g.fillRect(0, f * h / 2 - 5, w, 10); } for (let i = 0; i <= 8; i++) g.fillRect(i * w / 8 - 4, 0, 8, h); g.strokeStyle = B; g.lineWidth = 8; for (const i of [0, 3]) { g.beginPath(); g.moveTo(i * w / 4, h / 2); g.lineTo((i + 0.5) * w / 4, 0); g.moveTo((i + 1) * w / 4, h); g.lineTo((i + 0.5) * w / 4, h / 2); g.stroke(); } for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) pane(g, (i + 0.6) * w / 4, f * h / 2 + h * 0.12, w * 0.075, h * 0.2, '#2f5a3e', 1, 1); },
  (g, w, h) => { plasterC(g, w, h, '#f5f3ec'); for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) { const x = (i + 0.2) * w / 4, y = f * h / 2 + h * 0.13; pane(g, x, y, w * 0.14, h * 0.23, i % 2 ? '#4c5358' : '#f8f8f5', 1, 0); g.fillStyle = '#bdb7aa'; g.fillRect(x - 5, y + h * 0.235, w * 0.14 + 10, 4); } },
  (g, w, h) => { plasterC(g, w, h, '#cfc9bd'); for (let f = 0; f < 2; f++) { pane(g, 0, f * h / 2 + h * 0.1, w, h * 0.25, '#6b7176', 15, 0); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, f * h / 2 + h * 0.36, w, 4); } },
];
const WALLC = ['br red', 'br clink', '#e2d9c6', 'br warm', '#aeb7bc', '#d8d1c2', 'br red', '#aab3b8', '#c9bb9c', 'br red', '#ece9e0', '#bdb7ab'];
function ground(st) { return (g, w, h) => { const c = WALLC[st]; if (c.startsWith('br')) brick(g, w, h, BR[c.slice(3)], '#94857a', 22, 24); else plasterC(g, w, h, c); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, h - 12, w, 12); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, 0, w, 7);
  if (st === 7) { for (let x = 0; x < w; x += 8) { g.fillStyle = x % 16 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)'; g.fillRect(x, 0, 4, h); } g.fillStyle = '#5f7f94'; g.fillRect(w * 0.55, h * 0.12, w * 0.32, h * 0.88); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = h * 0.12; y < h; y += h * 0.11) g.fillRect(w * 0.55, y, w * 0.32, 2); return; }
  for (let i = 0; i < 4; i++) { const x = (i + 0.22) * w / 4; if (i === 1) { g.fillStyle = '#efe9da'; g.fillRect(x - 7, h * 0.12, w * 0.14 + 8, h * 0.88); g.fillStyle = ['#2f4a3c', '#4a2c20', '#28384e', '#6a2020'][st % 4]; g.fillRect(x, h * 0.26, w * 0.11, h * 0.74); pane(g, x + 3, h * 0.15, w * 0.11 - 6, h * 0.09, '#efe9da', 0, 0); g.fillStyle = '#d8b25a'; g.fillRect(x + w * 0.09, h * 0.62, 4, 8); } else pane(g, x, h * 0.2, w * (st === 4 || st === 11 ? 0.2 : 0.13), h * 0.5, st === 9 ? '#2f5a3e' : '#f4f2ea', 1, st === 4 ? 0 : 1); } }; }
// two fronts for each kind of shop on the map (kinds: see SHOP in tools/hamburg/build.py)
const SHOPS = [['KIOSK', '#b3261e', '#ffffff'], ['FAHRRÄDER', '#e07b10', '#1c1c1e'], ['HAUSHALT', '#2d6f8f', '#ffffff'], ['SPIELWAREN', '#7a2f6b', '#ffe9a8'], ['RESTAURANT', '#4a1f24', '#f0d9a0'], ['TRATTORIA', '#22563a', '#fff4dc'], ['CAFÉ', '#1f4a3a', '#f4ead0'], ['BÄCKEREI', '#7a3b1d', '#fff2d8'], ['SUPERMARKT', '#1d6b3a', '#ffffff'], ['FRISCHEMARKT', '#c9471c', '#ffffff'], ['BANK', '#1f3a5f', '#ffffff'], ['GELDAUTOMAT', '#1f3a5f', '#ffd23f'], ['APOTHEKE', '#c8102e', '#ffffff'], ['APOTHEKE', '#f4f4f0', '#c8102e'], ['HOTEL', '#2a2430', '#e8cf94'], ['HOTEL GARNI', '#3d3227', '#f0e2c0'], ['MODE', '#1c1c1e', '#f2f2f2'], ['SCHUHE', '#8a7a68', '#ffffff'], ['BUCHHANDLUNG', '#22345c', '#f1e6c8'], ['ANTIQUARIAT', '#4a3a28', '#f1e6c8'], ['BLUMEN', '#2e6b34', '#ffffff'], ['GESCHENKE', '#b8567a', '#ffffff'], ['KNEIPE', '#2c1a12', '#e7b04a'], ['BAR', '#16161d', '#5ad1e6'], ['FRISEUR', '#1c1c1e', '#f2f2f2'], ['KOSMETIK', '#e6d3d8', '#5a2f40'], ['ELEKTRO', '#e2b714', '#1c1c1e'], ['HANDY-SHOP', '#5a2d91', '#ffffff']];
function shop(k) { return (g, w, h) => { plasterC(g, w, h, ['#e6dfd0', '#8f8478', '#3e4348'][k % 3]); for (let i = 0; i < 2; i++) { const [n, bg, fg] = SHOPS[k * 2 + i], x = i * w / 2 + 6, W = w / 2 - 12; g.fillStyle = bg; g.fillRect(x, h * 0.05, W, h * 0.17); g.fillStyle = fg; g.font = `700 ${Math.round(h * 0.115)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + W / 2, h * 0.14, W - 10); pane(g, x + 3, h * 0.3, W * 0.6, h * 0.58, '#2c2e31', 1, 0); g.fillStyle = '#2c2e31'; g.fillRect(x + W * 0.68, h * 0.28, W * 0.28, h * 0.72); pane(g, x + W * 0.71, h * 0.32, W * 0.22, h * 0.6, '#2c2e31', 0, 0); g.fillStyle = bg; g.beginPath(); g.moveTo(x, h * 0.22); g.lineTo(x + W, h * 0.22); g.lineTo(x + W, h * 0.29); g.lineTo(x, h * 0.29); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; for (let q = 0; q < 8; q += 2) g.fillRect(x + q * W / 8, h * 0.22, W / 8, h * 0.07); } }; }
function fronts(size) {
  const all = [...UP, ...UP.map((_, i) => ground(i)), ...[...Array(14).keys()].map(shop)], n = all.length, data = new Uint8Array(size * size * 4 * n), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  all.forEach((f, k) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size); g.scale(size / 512, size / 512); f(g, 512, 512); const d = g.getImageData(0, 0, size, size).data;
    for (let y = 0; y < size; y++) data.set(d.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), (k * size + y) * size * 4); });
  // glass keeps its place in alpha, but the colour underneath must not bleed white when it is made smaller
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 128) { data[i] = 46; data[i + 1] = 58; data[i + 2] = 70; data[i + 3] = 0; }
  const t = new THREE.DataArrayTexture(data, size, size, n); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const railTex = () => canvasTex(128, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#39413f'; g.fillRect(0, 2, w, 7); g.fillRect(0, h - 12, w, 4); for (let x = 2; x < w; x += 16) g.fillRect(x, 4, 4, h); g.fillRect(0, 2, 8, h); });
const cobble = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8d8b85'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 160 + Math.random() * 34 | 0; g.fillStyle = `rgb(${v},${v - 2},${v - 8})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } speck(g, w, h, 2500, ['rgba(0,0,0,0.08)', 'rgba(255,255,255,0.08)']); });
const asph = () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#56575a'; g.fillRect(0, 0, w, h); speck(g, w, h, 26000, ['rgba(120,120,124,0.5)', 'rgba(40,40,44,0.5)', 'rgba(90,90,92,0.5)'], 1.5); for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(30,30,32,0.35)'; g.lineWidth = 1.6; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo((x += Math.random() * 50 - 25), (y += Math.random() * 40)); g.stroke(); } for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(36,36,40,0.2)'; g.fillRect(Math.random() * w, Math.random() * h, 60 + Math.random() * 80, 40 + Math.random() * 60); } });
const turf = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, w, h); speck(g, w, h, 9000, ['rgba(150,150,150,0.5)', 'rgba(255,255,255,0.5)', 'rgba(120,125,115,0.4)'], 2.4); });
const tiles = () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y * 16, w, 3); for (let x = 0; x < 8; x++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.14})`; g.fillRect(x * 16, y * 16 + 3, 15, 13); } } });
const ripples = () => { const n = 128, d = new Uint8Array(n * n * 4), H = (x, y) => { const T = 2 * Math.PI / n; return Math.sin(3 * T * x + 2 * T * y) + 0.7 * Math.sin(-5 * T * x + 4 * T * y + 1) + 0.5 * Math.sin(9 * T * x + 7 * T * y + 2) + 0.4 * Math.sin(-8 * T * x + 13 * T * y + 4) + 0.25 * Math.sin(17 * T * x - 11 * T * y); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1); d[i] = clamp(128 + dx * 130, 0, 255); d[i + 1] = clamp(128 + dy * 130, 0, 255); d[i + 2] = 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };

export class Hamburg {
  constructor(scene, factory, snowy) {
    this.scene = scene; this.factory = factory; this.snowy = snowy; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.loc = { i: 0, lat: 0, along: 0 }; this.y = 0; this.cars = []; this.pool = {}; this.tiles = new Map(); this.clock = 0; this.low = false; this.R = Math.random; this.dist = 0; this.U = { uNight: { value: 0 }, uTime: { value: 0 }, uSky: { value: new THREE.Color(0.6, 0.75, 0.9) }, uSun: { value: new THREE.Vector3(0.4, 0.6, 0.3) }, uRain: { value: 0 } };
  }
  setVisible(v) { this.group.visible = v; }

  /** once: fetch the map and read the road network */
  async load(progress) {
    if (this.net) return; const res = await fetch('assets/hamburg/world.bin'); if (!res.ok) throw new Error('Hamburg map: HTTP ' + res.status);
    const buf = new Uint8Array(await res.arrayBuffer()); progress?.(0.5); if (String.fromCharCode(...buf.subarray(0, 4)) !== 'HHW1') throw new Error('Hamburg map: wrong file');
    const hl = new DataView(buf.buffer).getUint32(4, true), H = this.head = JSON.parse(new TextDecoder().decode(await inflate(buf.subarray(8, 8 + hl)))), glob = buf.slice(8 + hl, 8 + hl + H.glob);
    let o = 8 + hl + H.glob; this.pack = H.tiles.map(([n, len]) => { const r = [n, o, len]; o += len; return r; }); this.buf = buf;
    this.net = new Net(H, await inflate(glob)); progress?.(0.75); this._mats(); this._worker(glob); this._marks(); this._signals(); this.glow = new THREE.AmbientLight(0xffd2a6, 0); this.group.add(this.glow); this.people = new People(this); this.trams = new Trams(this); this.farms = new Farms(this); this.cops = new Cops(this); this._depot(); this.wires = powerLines(H, this.net); this.group.add(this.wires); this.town = new Map(); progress?.(1);
  }
  _worker(glob) {
    this.wait = new Map(); try { this.w = new Worker(new URL('./hamburg-worker.js', import.meta.url), { type: 'module' }); const h = { ...this.head, tiles: null };
      this.w.onmessage = (e) => { const m = e.data; if (m.ready) { this.wready = true; return; } if (m.err) console.error('Hamburg tile', m.key, m.err); this._arrived(m.key, m.err ? null : m.R); };
      this.w.onerror = (e) => { console.warn('Hamburg worker', e.message); this.w = null; for (const k of [...this.wait.keys()]) this._local(k); }; this.w.postMessage({ glob, head: h, low: this.low }); } catch (e) { this.w = null; }
  }
  async _local(key) { const [i, j] = key.split(',').map(Number), H = this.head, [n, o, l] = this.pack[j * H.nx + i]; this._arrived(key, buildTile(this.net, decode(await inflate(this.buf.subarray(o, o + l)), n), H.x0 + i * H.tile, H.s0 + j * H.tile, H.tile, this.low)); }

  _mats() {
    const U = this.U, S = (m, k) => (this.snowy ? this.snowy(m, k) : m), std = (o) => new THREE.MeshStandardMaterial(o);
    const M = this.M = {}; const nrm = asphaltNormal().clone(); nrm.repeat.set(3, 3); nrm.needsUpdate = true;
    M.road = S(std({ map: asph(), roughness: 0.93, normalMap: this.low ? null : nrm, normalScale: new THREE.Vector2(0.5, 0.5) }), 0.05);
    M.pave = S(std({ map: cobble(), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 0.3);
    M.ground = S(new THREE.MeshLambertMaterial({ map: turf(), vertexColors: true }), 0.75);
    M.stone = std({ map: canvasTex(128, 128, (g, w, h) => brick(g, w, h, [205, 198, 188], '#8d877d', 8, 4)), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
    M.rail = new THREE.MeshLambertMaterial({ map: railTex(), alphaTest: 0.4, side: THREE.DoubleSide });
    M.roof = S(std({ color: 0xcfcfcf, map: tiles(), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 0.62);
    M.mark = std({ color: 0xffffff, vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    // big soft patches of dry and lush, so a field is not one flat colour
    { const f = M.ground.onBeforeCompile; M.ground.onBeforeCompile = (sh, r) => { f(sh, r); sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 vGp;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGp = position.xz;'); sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec2 vGp;\nfloat gh(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\n { float a = gn(vGp / 37.0) * 0.6 + gn(vGp / 9.0) * 0.4; diffuseColor.rgb *= mix(vec3(0.74, 0.8, 0.72), vec3(1.2, 1.12, 1.0), a); }'); }; const k = M.ground.customProgramCacheKey; M.ground.customProgramCacheKey = () => k() + 'patch'; }
    M.tuft = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4, map: canvasTex(512, 128, (g) => { g.clearRect(0, 0, 512, 128); const R = rng(5), blade = (x, h, l, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + l * 0.3, 128 - h * 0.6, x + l, 128 - h); g.stroke(); };
      for (let k = 0; k < 2; k++) for (let i = 0; i < 90; i++) { const x = k * 128 + 14 + R() * 100; blade(x, 30 + R() * 80, (R() - 0.5) * 26, ['#7f9648', '#96a65a', '#6b8440', '#b5ad70'][R() * 4 | 0], 1.6 + R() * 1.6); } for (let i = 0; i < 26; i++) { g.fillStyle = ['#f2e9d0', '#e7c545', '#b86a9a'][i % 3]; g.beginPath(); g.arc(142 + R() * 100, 22 + R() * 50, 2.6, 0, 7); g.fill(); }
      for (let i = 0; i < 420; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 54, x = 320 + Math.cos(a) * r, y = 70 + Math.sin(a) * r * 0.95; g.fillStyle = ['#4d6b2f', '#5d7d38', '#6f8f45', '#3f5a28'][R() * 4 | 0]; g.beginPath(); g.ellipse(x, Math.min(126, y), 5, 3.4, a, 0, 7); g.fill(); } for (let i = 0; i < 40; i++) blade(392 + R() * 110, 70 + R() * 50, (R() - 0.5) * 12, '#a59a62', 2.2); }, false) }); M.tuft.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.x = (vMapUv.x + aV) * 0.25;').replace('void main() {', 'attribute float aV;\nvoid main() {'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
    M.tree = new THREE.MeshLambertMaterial({ map: treeTex(this.low ? 256 : 512), alphaTest: 0.45, side: THREE.DoubleSide });
    M.pole = std({ color: 0x4d5457, roughness: 0.6, metalness: 0.5 }); M.lamp = std({ color: 0xfff6e0, emissive: 0xffd9a0, emissiveIntensity: 0 });
    M.pool = new THREE.MeshBasicMaterial({ color: 0xffcf8a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, map: canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false) });
    M.stuff = std({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }); M.sign = new THREE.MeshLambertMaterial({ map: signSheet(), alphaTest: 0.5 }); M.fence = new THREE.MeshLambertMaterial({ map: fenceSheet(), alphaTest: 0.4, side: THREE.DoubleSide });
    M.hedge = new THREE.MeshLambertMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); speck(g, w, h, 2600, ['rgba(40,50,30,0.6)', 'rgba(255,255,235,0.5)', 'rgba(120,130,100,0.6)'], 5); }), vertexColors: true, side: THREE.DoubleSide });
    M.path = S(new THREE.MeshLambertMaterial({ map: M.ground.map, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0.7);
    M.post = std({ color: 0xf0f0ec, roughness: 0.8 }); M.car = std({ vertexColors: true, roughness: 0.35, metalness: 0.35 });
    // house fronts: one material, all styles in one layered texture; panes mirror the sky by day and light up at night
    M.wall = std({ vertexColors: true, roughness: 0.9 }); if (!this.low) M.wall.defines = { ...M.wall.defines, DEEP: 1 }; const tx = { value: fronts(this.low ? 256 : 512) };
    M.wall.onBeforeCompile = (sh) => { sh.uniforms.uFront = tx; sh.uniforms.uNight = U.uNight; sh.uniforms.uSkyC = U.uSky;
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 aK; attribute vec2 uvw; varying vec2 vW; varying vec3 vK; varying vec3 vWn;\nvoid main() { vW = uvw; vK = aK; vWn = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'precision highp sampler2DArray; uniform sampler2DArray uFront; uniform float uNight; uniform vec3 uSkyC; varying vec2 vW; varying vec3 vK; varying vec3 vWn; float gGlass = 0.0; float gLit = 0.0; float gRoom = 0.5;\nfloat h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nvoid main() {')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { float ky = floor(vK.y + 0.5), st = floor(vK.x + 0.5), fl = floor(vW.y + 0.001); bool g0 = fl < 0.5; vec2 u = vec2(vW.x * 0.25, g0 ? clamp(vW.y, 0.004, 0.996) : vW.y * 0.5); vec2 dx = dFdx(vec2(vW.x * 0.25, vW.y * (g0 ? 1.0 : 0.5))), dy = dFdy(vec2(vW.x * 0.25, vW.y * (g0 ? 1.0 : 0.5)));
            float lay = !g0 ? st : vK.z > 2.5 ? 24.0 + floor(vK.z - 2.5) : 12.0 + st; if (vK.z > 1.5 && vK.z < 2.5) { u = vec2(0.01, 0.985); lay = st; }
            vec4 f = textureGrad(uFront, vec3(u, lay), dx, dy); vec3 tint = diffuseColor.rgb; gGlass = vK.z > 1.5 && vK.z < 2.5 ? 0.0 : 1.0 - f.a; float side = 1.0;
            #ifdef DEEP
            // the panes sit a hand's breadth back in the wall: look past the edge of the opening and one sees its side
            if (gGlass > 0.5 && length(vViewPosition) < 70.0) { vec3 wd = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz), wn = normalize(vWn); float nv = max(0.12, dot(wd, wn)); vec2 of = -vec2(dot(wd, vec3(wn.z, 0.0, -wn.x)), wd.y) / nv * 0.17 * vec2(0.076, g0 ? 0.29 : 0.15); vec4 f2 = textureGrad(uFront, vec3(u + clamp(of, vec2(-0.05), vec2(0.05)), lay), dx, dy); if (f2.a > 0.5) { f = f2; gGlass = 0.0; side = 0.5 + 0.18 * wn.x; } }
            #endif
            tint *= side;
            float r = h21(vec2(floor(vW.x + 0.001) + ky * 3.7, fl + ky)); gRoom = fract(r * 17.3); if (g0 && lay > 23.5) gRoom = 0.75; gLit = gGlass * step(g0 && lay > 23.5 ? 0.15 : 0.58, r) * uNight;
            float sky = 0.35 + 0.4 * h21(vec2(floor(vW.x) * 1.3, fl * 2.1 + ky)); diffuseColor.rgb = mix(f.rgb / max(f.a, 0.35) * min(1.0, f.a + 0.35) * tint * 0.8, mix(vec3(0.05, 0.07, 0.09), uSkyC * 0.55, sky * sky * 1.5), gGlass); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.12, gGlass);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.9, 0.72), fract(floor(vK.y + 0.5) * 0.37)) * gLit * (0.22 + 0.6 * gRoom) + diffuseColor.rgb * vec3(1.0, 0.7, 0.42) * uNight * (1.0 - gGlass) * 0.3 * exp(-max(vW.y, 0.0) * 0.55);'); };
    // the river: two trains of ripples drifting downstream, the sky in it at a flat angle, the sun glittering
    M.water = std({ color: 0x24403c, roughness: 0.16, metalness: 0.05, normalMap: ripples(), normalScale: new THREE.Vector2(0.28, 0.28) });
    M.water.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.uTime; sh.uniforms.uSkyC = U.uSky; sh.uniforms.uNight = U.uNight; sh.uniforms.uRain = U.uRain;
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uTime, uNight, uRain; uniform vec3 uSkyC;\nvoid main() {')
        .replace('#include <normal_fragment_maps>', `vec2 wp = vNormalMapUv; vec3 r1 = texture2D(normalMap, mat2(0.92, 0.39, -0.39, 0.92) * wp * 0.83 + vec2(uTime * 0.022, uTime * 0.006)).xyz * 2.0 - 1.0, r2 = texture2D(normalMap, wp * 2.7 + vec2(uTime * 0.05, -uTime * 0.017)).xyz * 2.0 - 1.0, r3 = texture2D(normalMap, mat2(0.8, -0.6, 0.6, 0.8) * wp * 0.13 + vec2(uTime * 0.006, 0.0)).xyz * 2.0 - 1.0;
          float fz = 1.0 / (1.0 + length(vViewPosition) * 0.03); vec2 sl = ((r1.xy * 0.5 + r2.xy * (0.35 + uRain * 0.5)) * fz + r3.xy * 0.3) * 0.36; vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), ea = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), so = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz); normal = normalize(up + ea * sl.x + so * sl.y);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float f0 = 0.04 + 0.96 * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0); totalEmissiveRadiance += uSkyC * f0 * 0.62; diffuseColor.rgb *= 1.0 - 0.5 * f0; }`); };
    for (const m of [M.pave, M.stone, M.rail, M.roof]) m.shadowSide = THREE.FrontSide;
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5d6450 })); m.position.y = -4.6; m.frustumCulled = false; this.floor = m; this.group.add(m); this._far(m.material); }
    // small things that stand about in numbers
    const merge = (l) => { const p = [], n = [], c = [], ix = []; for (const [g, col] of l) { const b = p.length / 3, P = g.attributes.position, Q = g.attributes.normal; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(Q.getX(i), Q.getY(i), Q.getZ(i)); c.push(...col); } for (const i of g.index.array) ix.push(b + i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; };
    const bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), W1 = [1, 1, 1], DK = [0.09, 0.1, 0.11];
    // a parked car in about 90 triangles: rounded nose and tail, sloped glass, roof, wheels as discs
    const loft = (rows, col) => { const p = [], ix = []; rows.forEach(([z, y0, y1, w0, w1]) => p.push(-w0, y0, z, w0, y0, z, w1, y1, z, -w1, y1, z)); for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; ix.push(a, b, a + 4, b, b + 4, a + 4); } const e = (rows.length - 1) * 4; ix.push(0, 2, 1, 0, 3, 2, e, e + 1, e + 2, e, e + 2, e + 3); let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g = g.toNonIndexed(); const Q = g.attributes.position; g.computeVertexNormals(); g.setIndex([...Array(Q.count).keys()]); return [g, col]; };
    const disc = (x, z) => { const g = new THREE.CircleGeometry(0.32, 9).rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2).translate(x, 0.32, z); return [g, DK]; };
    this.geoCar = merge([loft([[-2.12, 0.42, 0.62, 0.74, 0.7], [-1.9, 0.28, 0.76, 0.86, 0.8], [-0.95, 0.24, 0.9, 0.88, 0.82], [0.9, 0.24, 0.94, 0.88, 0.82], [1.95, 0.28, 0.92, 0.86, 0.78], [2.12, 0.42, 0.8, 0.76, 0.72]], W1), loft([[-0.98, 0.86, 0.9, 0.78, 0.76], [-0.3, 0.88, 1.36, 0.78, 0.6], [1.0, 0.9, 1.38, 0.78, 0.6], [1.75, 0.9, 0.95, 0.76, 0.72]], DK), loft([[-0.28, 1.36, 1.42, 0.62, 0.55], [0.98, 1.37, 1.43, 0.62, 0.55]], W1), disc(0.89, 1.3), disc(-0.89, 1.3), disc(0.89, -1.3), disc(-0.89, -1.3), [bx(1.5, 0.13, 0.04, 0, 0.7, 2.11), [0.5, 0.05, 0.04]], [bx(1.4, 0.11, 0.04, 0, 0.58, -2.11), [0.8, 0.82, 0.85]]]);
    this.geoLamp = merge([[new THREE.CylinderGeometry(0.06, 0.09, 7, 6).translate(0, 3.5, 0), W1], [bx(0.07, 0.07, 1.5, 0, 6.95, -0.7), W1]]); this.geoHead = bx(0.22, 0.09, 0.6, 0, 6.88, -1.5); this.geoPool = new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(0, 0.16, -2.6); this.geoPost = bx(0.12, 1, 0.12, 0, 0.5, 0);
    { const p = [], u = [], n = [], ix = []; for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2, c = Math.cos(a) * 3.6, s = Math.sin(a) * 3.6, b = k * 4; p.push(-c, 0, -s, c, 0, s, c, 8.2, s, -c, 8.2, -s); u.push(0, 0, 1, 0, 1, 1, 0, 1); n.push(...[0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = this.geoTree = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix);
      M.tree.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float aV;\nvoid main() {').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2((aV + uv.x) / 5.0, uv.y);'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; }
  }

  /** the lie of the land beyond the built tiles, a little too low, so real ground always covers it */
  _far(mat) {
    const H = this.head, N = this.net, st = 250, nx = Math.ceil(H.nx * H.tile / st) + 1, ns = Math.ceil(H.ns * H.tile / st) + 1, p = [], ix = []; for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const x = H.x0 + i * st, s = H.s0 + j * st; let y = 1e9; for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) y = Math.min(y, N.H(x + a * 50, s + b * 50)); p.push(x, y - 3.4, -s); if (i && j) { const k = j * nx + i; ix.push(k - nx - 1, k - nx, k, k - nx - 1, k, k - 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.group.add(m);
  }

  /* ------------------------------ tiles ------------------------------ */
  _stream(all = false) {
    const H = this.head, T = H.tile, R = VIEW.d > 0 ? Math.min(1450, VIEW.d - 60) : 1450, px = this.px, ps = this.ps, ci = Math.floor((px - H.x0) / T), cj = Math.floor((ps - H.s0) / T), n = Math.ceil(R / T) + 1, want = [];
    const dist = (i, j) => Math.hypot(Math.max(H.x0 + i * T - px, 0, px - H.x0 - (i + 1) * T), Math.max(H.s0 + j * T - ps, 0, ps - H.s0 - (j + 1) * T));
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { if (i < 0 || j < 0 || i >= H.nx || j >= H.ns) continue; const d = dist(i, j), key = i + ',' + j; if (d < R && !this.tiles.has(key) && !this.wait.has(key)) want.push([d, key, i, j]); }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, key, i, j] of want) { if (!all && this.wait.size >= 3) break; this.wait.set(key, 1); const [cnt, o, l] = this.pack[j * H.nx + i];
      if (this.w) this.w.postMessage({ key, bytes: this.buf.slice(o, o + l), n: cnt, x0: H.x0 + i * T, s0: H.s0 + j * T }); else this._local(key); }
    for (const [key, t] of this.tiles) { const [i, j] = key.split(',').map(Number); if (dist(i, j) > R + 260) this._drop(key, t); }
  }
  _drop(key, t) { this.tiles.delete(key); this.group.remove(t.g); t.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }
  _arrived(key, R) {
    this.wait.delete(key); if (!R || this.tiles.has(key)) return; const g = new THREE.Group(), M = this.M;
    const mesh = (a, m, sh) => { if (!a) return; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(a.p, 3)); q.setAttribute('normal', new THREE.BufferAttribute(a.n, 3, true)); if (m === M.wall) { q.setAttribute('uvw', new THREE.BufferAttribute(a.u, 2)); q.setAttribute('aK', new THREE.BufferAttribute(a.k, 3)); } else q.setAttribute('uv', new THREE.BufferAttribute(a.u, 2)); if (a.c) q.setAttribute('color', new THREE.BufferAttribute(a.c, 3, true)); q.setIndex(new THREE.BufferAttribute(a.i, 1)); q.computeBoundingSphere(); const o = new THREE.Mesh(q, m); o.receiveShadow = m !== M.water; o.castShadow = !!sh; o.matrixAutoUpdate = false; g.add(o); return o; };
    const near = []; for (const k of ['ground', 'road', 'pave', 'water', 'mark', 'stone', 'rail', 'path', 'hedge', 'fence', 'stuff', 'sign']) { const o = mesh(R[k], M[k], k === 'stone' || k === 'stuff' || k === 'hedge'); if (o && (k === 'stuff' || k === 'sign' || k === 'fence' || k === 'path')) near.push(o); } const Hy = (x, s) => this.net.H(x, s); mesh(R.wall, M.wall, true); mesh(R.roof, M.roof, true);
    const inst = (geo, mat, n, set, sh) => { if (!n) return null; const im = new THREE.InstancedMesh(geo, mat, n); im.userData.shared = true; const m = new THREE.Matrix4(); for (let i = 0; i < n; i++) { set(i, m, im); im.setMatrixAt(i, m); } im.castShadow = !!sh; im.computeBoundingSphere(); g.add(im); return im; };
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
    { const t = R.tufts, n = t ? t.length / 4 : 0; if (n) { const geo = this.geoTree.clone(); geo.scale(0.14, 0.122, 0.14); geo.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); const im = inst(geo, M.tuft, n, (i, m) => { geo.attributes.aV.array[i] = t[i * 4 + 3]; const k = t[i * 4 + 2]; m.compose(v.set(t[i * 4], Hy(t[i * 4], t[i * 4 + 1]) - 0.05, -t[i * 4 + 1]), q.setFromAxisAngle(up, i * 2.3), sc.set(k * (t[i * 4 + 3] === 2 ? 1.2 : 1.5), k, k * 1.5)); }, false); im.userData.shared = false; near.push(im); } }
    { const t = R.trees, n = t.length / 4; if (n) { const geo = this.geoTree.clone(); geo.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); const im = inst(geo, M.tree, n, (i, m) => { geo.attributes.aV.array[i] = t[i * 4 + 3]; const k = t[i * 4 + 2]; m.compose(v.set(t[i * 4], Hy(t[i * 4], t[i * 4 + 1]) - 0.1, -t[i * 4 + 1]), q.setFromAxisAngle(up, i * 1.7), sc.set(k, k * (1 + (i % 5) * 0.06), k)); }, false); im.userData.shared = false; } }
    { const l = R.lamps, n = l.length / 3, f = (i, m) => m.compose(v.set(l[i * 3], Hy(l[i * 3], l[i * 3 + 1]), -l[i * 3 + 1]), q.setFromAxisAngle(up, -l[i * 3 + 2]), sc.set(1, 1, 1)); inst(this.geoLamp, M.pole, n, f); inst(this.geoHead, M.lamp, n, f); const pl = inst(this.geoPool, M.pool, n, f); if (pl) pl.renderOrder = 1; }
    { const l = R.posts; inst(this.geoPost, M.post, l.length / 2, (i, m) => m.makeTranslation(l[i * 2], Hy(l[i * 2], l[i * 2 + 1]), -l[i * 2 + 1])); }
    const segs = [...R.segs]; let parkIm = null; { const l = R.parked, n = l.length / 4, col = new THREE.Color(), P = [0xd9dadb, 0x1b1c1f, 0x8d9399, 0x2b3f63, 0x7a1f1f, 0xf1f1ee, 0x4c5156, 0x35523f, 0xb7a88a, 0x5c86a8]; const im = inst(this.geoCar, M.car, n, (i, m) => { const z = l[i * 4 + 3]; m.compose(v.set(l[i * 4], 0.06 + Hy(l[i * 4], l[i * 4 + 1]), -l[i * 4 + 1]), q.setFromAxisAngle(up, -l[i * 4 + 2]), sc.set(0.95 + z * 0.1, 0.94 + z * 0.22, 0.88 + z * 0.24)); }, true); parkIm = im; if (im) for (let i = 0; i < n; i++) im.setColorAt(i, col.setHex(P[l[i * 4 + 3] * 97 % P.length | 0]));
      for (let i = 0; i < n; i++) { const s = Math.sin(l[i * 4 + 2]) * 2, c = Math.cos(l[i * 4 + 2]) * 2; segs.push(l[i * 4] - s, l[i * 4 + 1] - c, l[i * 4] + s, l[i * 4 + 1] + c, 2); } }
    // everything one can drive into, by 20 m squares
    const S = new Float32Array(segs), grid = new Map(); this._grid(S, grid);
    this.group.add(g); g.updateMatrixWorld(true); this._kt = 0; this.tiles.set(key, { g, S, grid, park: parkIm && { l: R.parked, im: parkIm }, pumps: R.pumps || [], walks: R.walks || [], spots: R.spots || [], farm: R.farm, mid: g.children.filter((o) => o.material === M.pole || o.material === M.lamp || o.material === M.mark || (this.low && (o.material === M.stone || o.material === M.rail || o.material === M.hedge))), near: g.children.filter((o) => near.includes(o) || o.material === M.car || o.isInstancedMesh && (o.geometry === this.geoCar || o.geometry === this.geoPost || o.geometry === this.geoPool)), cx: this.head.x0 + (+key.split(',')[0] + 0.5) * this.head.tile, cs: this.head.s0 + (+key.split(',')[1] + 0.5) * this.head.tile });
  }
  _grid(S, grid) { for (let i = 0; i < S.length; i += 5) { const n = Math.max(1, Math.ceil(Math.hypot(S[i + 2] - S[i], S[i + 3] - S[i + 1]) / 10)); let last = -1; for (let t = 0; t <= n; t++) { const k = this._ck(lerp(S[i], S[i + 2], t / n), lerp(S[i + 1], S[i + 3], t / n)); if (k === last) continue; last = k; let l = grid.get(k); if (!l) grid.set(k, (l = [])); if (l[l.length - 1] !== i) l.push(i); } } }
  _ck(x, s) { return (Math.floor(x / 20) + 2000) * 4096 + Math.floor(s / 20) + 2000; }
  _marks() {
    this.marks = new THREE.Group(); this.group.add(this.marks); const H = this.head, segs = [], put = (o, x, s, r, y = 0, far = 0) => { o.position.set(x, y + this.net.H(x, s), -s); o.rotation.y = -r; o.updateMatrixWorld(true); o.userData.at = [x, s, far]; this.marks.add(o); };
    for (const k in H.marks) { const d = H.marks[k], m = landmark(k, d, this.M); if (!m) continue; put(m, d[0], d[1], d[2], 0, ['tvtower', 'elphi', 'michel', 'nikolai', 'rathaus', 'petri', 'jacobi'].includes(k) ? 1 : 0); const r = d[6]; if (r) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; segs.push(r[i], r[i + 1], r[j], r[j + 1], 0); } }
    { const S = new Float32Array(segs), grid = new Map(); this._grid(S, grid); this.mTile = { S, grid }; }
    // the big harbour bridge: pylons where the roadway is highest; the Elbe bridges' steel arches
    const l = this.locate(-3536, -3168, undefined, 50); if (l && l.h > 30) for (const d of [-163, 163]) { let e = l.e, q = null; const x = l.tx * d, s = l.ts * d; q = this.locate(-3536 + x, -3168 + s, Math.atan2(l.tx, l.ts), 48); if (q) { e = q.e; const o = this.net.at(e, q.d); put(pylon(o.h, e.w + (e.one ? 2 : 4)), o.x, o.s, Math.atan2(o.tx, o.ts), 0, 1); } }
    if (H.cranes?.length) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); this.harbour = new THREE.Group(); for (const [g, mat] of craneParts()) { const im = new THREE.InstancedMesh(g, mat, H.cranes.length); H.cranes.forEach(([x, s, r], i) => im.setMatrixAt(i, m.compose(v.set(x, this.net.H(x, s), -s), q.setFromAxisAngle(up, -r), one))); im.computeBoundingSphere(); this.harbour.add(im); }
      const R = rng(11), bl = []; for (const [x, s, r] of H.cranes) for (let a = -1; a <= 1; a++) for (let b = 0; b < 3; b++) { const u = a * 28, w = -(34 + b * 17), px = x + Math.cos(r) * u + Math.sin(r) * w, ps = s - Math.sin(r) * u + Math.cos(r) * w; if (this.net.near(px, ps).some((k) => this.net.proj(this.net.edges[k], px, ps).dist < this.net.edges[k].w / 2 + 14)) continue; for (let c = 0; c < 4; c++) { const n = 1 + (R() * 4 | 0); for (let y = 0; y < n; y++) bl.push([px + Math.cos(r) * (c * 2.6 - 4), y * 2.6, ps - Math.sin(r) * (c * 2.6 - 4), r, R() * BOXES.length | 0]); } }
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.44, 2.59, 12.2).translate(0, 1.3, 0), new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.2 }), bl.length), col = new THREE.Color(); bl.forEach(([x, y, s, r, c], i) => { im.setMatrixAt(i, m.compose(v.set(x, y + this.net.H(x, s), -s), q.setFromAxisAngle(up, -r), one)); im.setColorAt(i, col.setHex(BOXES[c])); }); im.computeBoundingSphere(); this.harbour.add(im); this.group.add(this.harbour); }
  }

  /** what stands in the haulier's yard besides the hall: lorries at the docks and the firm's name */
  _depot() {
    const D = DEPOT, segs = [], G = this.depot = new THREE.Group(), put = (o, u, v, r) => { const [x, s] = yardAt(u, v); o.position.set(x, this.net.H(x, s) + 0.06, -s); o.rotation.y = -(D.psi + r); G.add(o); return [x, s]; };
    for (const u of [-6.9, 15.9]) { const m = this.factory.create('truck'); put(m, u, 31.2, -Math.PI / 2); const [a, b] = yardAt(u, 23.5), [c, d] = yardAt(u, 38.8); segs.push(a, b, c, d, 2); lodFor(m, 40); }
    const t = canvasTex(1024, 160, (g, w, q) => { g.fillStyle = '#b92c20'; g.fillRect(0, 0, w, q); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 92px system-ui, sans-serif'; g.fillText('SPEDITION NORD', w / 2, q * 0.54); }, false), m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.6 });
    put(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2, 12.8), m), 5, 40.2, 0).length; G.children[G.children.length - 1].position.y += 6.1; const b = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.15, 0.2), m); put(b, 27, 4.4, 0); b.position.y += 3.2; for (const v of [2.2, 6.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 8), this.M.pole); put(p, 27, v, 0); p.position.y += 1.6; }
    this.group.add(G); { const S = new Float32Array([...this.mTile.S, ...segs]), grid = new Map(); this._grid(S, grid); this.mTile = { S, grid }; }
  }
  /** a lorry's start: in the yard, alongside the street */
  yard() { const [x, s] = yardAt(-7, 10); return { x, s, psi: DEPOT.psi }; }
  tramCars() { return this._tc || []; }

  /* ------------------------------ where am I, how high, what do I hit ------------------------------ */
  _tileAt(x, s) { const H = this.head; return this.tiles.get(Math.floor((x - H.x0) / H.tile) + ',' + Math.floor((s - H.s0) / H.tile)); }
  /** the street under (or next to) a place: prefers the one already on, the right level and the way one is heading */
  locate(x, s, psi, y = 0, hint = -1) {
    const l = this.net.near(x, s, this._n || (this._n = [])), P = this._p || (this._p = {}); let best = 1e9, r = null;
    for (const k of l) { const e = this.net.edges[k]; this.net.proj(e, x, s, P); let c = Math.max(0, P.dist - e.w / 2 * 0.7) + Math.abs(P.h - y) * 1.5 + (k === hint ? -1.5 : 0); if (psi !== undefined) c += (1 - Math.abs(Math.sin(psi) * P.tx + Math.cos(psi) * P.ts)) * 5; if (c < best) { best = c; r = { i: k, e, d: P.d, lat: P.lat, dist: P.dist, tx: P.tx, ts: P.ts, h: P.h }; } }
    return r;
  }
  /** surface height: the highest road that is not above our heads, else the ground */
  heightAt(x, s, y = this.y) { return this.deckAt(x, s, y) + this.net.H(x, s); }
  /** the same above the ground: 0, or the height of the bridge one is on (this.y) */
  deckAt(x, s, y = this.y) {
    let h = this.onWater ? -2.4 : 0; const l = this.net.near(x, s, this._h || (this._h = [])), P = this._hp || (this._hp = {});
    for (const k of l) { const e = this.net.edges[k]; if (!e.up) continue; this.net.proj(e, x, s, P); if (P.h > h && P.h < y + 1.3 && P.dist < e.w / 2 + 0.9) h = P.h; } return h;
  }
  _onRoad(x, s, m = 0) { const l = this.net.near(x, s, this._g || (this._g = [])), P = this._gp || (this._gp = {}); for (const k of l) { const e = this.net.edges[k]; this.net.proj(e, x, s, P); if (P.dist < e.w / 2 + m && Math.abs(P.h - this.y) < 2) return e; } return null; }
  grip(x, s) { if (inYard(x, s)) return 1; const e = this._onRoad(x, s, 0.1); if (e) return 1; return this._onRoad(x, s, 3) ? 0.93 : 0.66; }
  drag(x, s) { return inYard(x, s) || this._onRoad(x, s, 3.2) ? 0 : 0.14; }
  walls(veh) {
    let best = null; const t = this._tileAt(veh.x, veh.s);
    const hit = (ax, as, bx, bs, th) => { const L = Math.hypot(bx - ax, bs - as); if (L < 0.05) return; WALL.x = (ax + bx) / 2; WALL.s = (as + bs) / 2; WALL.psi = Math.atan2(bx - ax, bs - as); WALL.L = L; WALL.W = th; const h = sat(veh, WALL); if (!h) return; const j = resolve(veh, WALL, h, 0.15, 0.32); if (!best || j > best.j) best = { j, n: h.n, p: h.p }; };
    if (this.y < 2.2) { const seen = this._seen || (this._seen = new Set()); seen.clear(); const m0 = veh.L / 2 + 1.7;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = veh.x + i * 20, s = veh.s + j * 20, k = this._ck(x, s);
        for (const T of new Set([t, this._tileAt(x, s), this._tileAt(x - 10, s), this._tileAt(x, s - 10), this.mTile])) { if (!T) continue; const l = T.grid.get(k); if (!l) continue; for (const q of l) { const id = T.S[q] * 7 + T.S[q + 1] * 3 + q; if (seen.has(id)) continue; seen.add(id); const S = T.S; if (Math.max(S[q], S[q + 2]) < veh.x - m0 || Math.min(S[q], S[q + 2]) > veh.x + m0 || Math.max(S[q + 1], S[q + 3]) < veh.s - m0 || Math.min(S[q + 1], S[q + 3]) > veh.s + m0) continue; hit(S[q], S[q + 1], S[q + 2], S[q + 3], S[q + 4] === 2 ? 1.7 : 0.4); } } } }
    // on a bridge or its ramp: the parapets
    if (this.y > 0.8) { const L = this.loc, e = L.e; if (e && e.up) { const P = this._w || (this._w = {}); for (const sd of [-1, 1]) for (const f of [-1, 1]) { const sn = Math.sin(veh.psi), c = Math.cos(veh.psi), x = veh.x + sn * f * veh.L / 2 + c * sd * veh.W / 2, s = veh.s + c * f * veh.L / 2 - sn * sd * veh.W / 2; if (this._onRoad(x, s, 0.45)) continue; this.net.proj(e, x, s, P); if (P.dist < e.w / 2 + 0.3 || P.dist > e.w / 2 + 5) continue; const g = Math.sign(P.lat) || 1, n = [P.ts * g, -P.tx * g]; WALL.x = x + n[0]; WALL.s = s + n[1]; const j = resolve(veh, WALL, { n, depth: Math.min(0.6, P.dist - e.w / 2 - 0.3), p: [x, s] }, 0.15, 0.32); if (!best || j > best.j) best = { j, n, p: [x, s] }; } } }
    const b = this.head, m = 30; if (veh.x < b.x0 + m) veh.x = b.x0 + m; if (veh.s < b.s0 + m) veh.s = b.s0 + m; if (veh.x > b.x0 + b.nx * b.tile - m) veh.x = b.x0 + b.nx * b.tile - m; if (veh.s > b.s0 + b.ns * b.tile - m) veh.s = b.s0 + b.ns * b.tile - m;
    return best;
  }
  limit() { return this.loc.e && this.loc.dist < this.loc.e.w / 2 + 3 ? this.loc.e.lim : 0; }
  biome() { return 'city'; }
  roadHeading() { const l = this.loc; if (!l.e) return 0; return l.dir > 0 ? Math.atan2(l.tx, l.ts) : Math.atan2(-l.tx, -l.ts); }
  recover(veh) { const l = this.locate(veh.x, veh.s, veh.psi, this.y, this.loc.i) || this.loc, e = l.e, dir = e.one ? 1 : this.loc.dir || 1, o = this.net.at(e, clamp(l.d, 6, e.len - 6)), lat = this._lane(e, dir, e.lanes - 1) * dir; veh.reset(o.x + o.ts * lat, o.s - o.tx * lat, 0); veh.psi = Math.atan2(o.tx * dir, o.ts * dir); this.y = o.h; for (const c of this.cars) if (Math.hypot(c.x - veh.x, c.s - veh.s) < 14) c.done = true; }
  /** put the car on the street nearest to a place */
  place(x, s, ring) { let l = null; if (ring === 1) { let b = 1e9; for (const e of this.net.edges) if (e.ring && !e.link) { const o = this.net.at(e, e.len / 2, {}), d = Math.hypot(o.x - x, o.s - s); if (d < b) { b = d; l = { e, d: e.len / 2 }; } } const o = this.net.at(l.e, l.d), lat = this._lane(l.e, 1, l.e.lanes - 1); return { x: o.x + o.ts * lat, s: o.s - o.tx * lat, psi: Math.atan2(o.tx, o.ts), i: l.e.id, h: o.h }; } for (let r = 0; r < 12 && !l; r++) for (let k = 0; k < 8 && !l; k++) l = this.locate(x + Math.cos(k * 0.785) * r * 40, s + Math.sin(k * 0.785) * r * 40); const e = l.e, o = this.net.at(e, clamp(l.d, Math.min(8, e.len / 2), Math.max(e.len - 8, e.len / 2))), lat = this._lane(e, 1, e.lanes - 1); return { x: o.x + o.ts * lat, s: o.s - o.tx * lat, psi: Math.atan2(o.tx, o.ts), i: e.id, h: o.h, lat }; }
  start(x = 60, s = -60, ring = 0) {
    for (const c of this.cars) this._free(c); this.cars.length = 0; this.people?.clear(); this.cops?.reset(); this.farms?.clear(); this._tc = []; const p = this.place(x, s, ring); this.trams?.clear(p.x, p.s); this.px = p.x; this.ps = p.s; this.y = p.h; this.dist = 0; this.loc = { ...this.locate(p.x, p.s, p.psi, p.h), dir: 1, along: 0 }; this.lx = p.x; this.ls = p.s; this._stream(true); return p;
  }
  /** metres to the nearest petrol pump in the tiles that are there */
  pumpDist(x, s) { let b = 1e9; for (const t of this.tiles.values()) for (let i = 0; i < t.pumps.length; i += 3) b = Math.min(b, Math.hypot(t.pumps[i] - x, t.pumps[i + 1] - s)); return b; }
  /** the tiles round the car are there (for the loading screen) */
  get ready() { const H = this.head; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = Math.floor((this.px + i * 220 - H.x0) / H.tile), b = Math.floor((this.ps + j * 220 - H.s0) / H.tile); if (a >= 0 && b >= 0 && a < H.nx && b < H.ns && !this.tiles.has(a + ',' + b)) return false; } return true; }

  update(dt, veh, sky) {
    this.clock += dt; this.px = veh.x; this.ps = veh.s; this.veh = veh; const ev = [];
    const l = this.locate(veh.x, veh.s, veh.psi, this.y, this.loc.i); if (l) { l.dir = l.e.one ? 1 : Math.sin(veh.psi) * l.tx + Math.cos(veh.psi) * l.ts >= 0 ? 1 : -1; const d = Math.hypot(veh.x - this.lx, veh.s - this.ls); if (d < 60) this.dist += d; l.along = this.dist; l.lat2 = l.lat; l.lat = l.dist > l.e.w / 2 + 8 ? 10 : l.lat * l.dir; if (l.e.name && l.e.name !== this.street && l.dist < l.e.w / 2 + 2) { this.street = l.e.name; ev.push({ type: 'street', name: l.e.name }); } this.loc = l; }
    this.lx = veh.x; this.ls = veh.s; this.y = this.deckAt(veh.x, veh.s); if (Math.abs((this._st || 0) - this.clock) > 0.25) { this._st = this.clock; this._stream(); }
    if ((this._pt = (this._pt || 0) - dt) <= 0) { this._pt = 2; let b = 1e9, n = ''; for (const [nm, x, s] of this.head.places) { const d = Math.hypot(x - veh.x, s - veh.s); if (d < b) { b = d; n = nm; } } if (n !== this.quarter) { this.quarter = n; ev.push({ type: 'quarter', name: n }); } }
    this._lights(); if (!this.noTraffic) { this._traffic(dt, veh); if (this.trams.update(dt, veh, this.cars)) ev.push({ type: 'bell' }); this._tc = this.trams.near.flatMap((t) => t.sec); this.farms.update(dt, veh); this.people.update(dt, veh, sky, this.low); }
    if ((this._tt = (this._tt || 0) - dt) <= 0) { this._tt = 1; (this.head.towns || []).forEach((t, i) => { const d = Math.hypot(t[0] - veh.x, t[1] - veh.s), o = this.town.get(i); if (d < 420 && !o) { const g = townSign(this.head.places[t[3]][0], this.net, t); this.town.set(i, g); this.group.add(g); } else if (o && d > 700) { this.group.remove(o); o.traverse((m) => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); this.town.delete(i); } }); }
    return ev;
  }
  /** parked cars close to the camera are proper models; the boxy ones stand further off */
  _parkNear(cam) {
    if (!this.pk) { this.pk = { on: new Map(), kinds: ['hatch', 'wagon', 'sedan', 'suv', 'compact', 'van'].map((k) => { const u = this.factory.create(k, Math.random, 0xffffff).userData, im = new THREE.InstancedMesh((this.low ? u.lo2 : u.lo).children[0].geometry, this.M.car, 24); im.count = 0; im.frustumCulled = false; im.castShadow = !this.low; im.receiveShadow = true; im.setColorAt(0, new THREE.Color(1, 1, 1)); this.group.add(im); return im; }), M: new THREE.Matrix4(), Z: new THREE.Matrix4().makeScale(0, 0, 0), Q: new THREE.Quaternion(), U: new THREE.Vector3(0, 1, 0), V: new THREE.Vector3(), O: new THREE.Vector3(1, 1, 1), C: new THREE.Color() }; }
    const K = this.pk, x = cam.position.x, s = -cam.position.z, R = this.low ? 32 : 75, L = [], now = new Map(); for (const t of this.tiles.values()) { if (!t.park || Math.max(Math.abs(t.cx - x), Math.abs(t.cs - s)) > 250 + R) continue; const l = t.park.l; for (let i = 0; i < l.length; i += 4) { const d = Math.hypot(l[i] - x, l[i + 1] - s); if (d < R) L.push([d, t, i / 4]); } }
    L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, this.low ? 12 : 64); for (const k of K.kinds) k.count = 0;
    for (const [, t, i] of L) { const l = t.park.l, z = l[i * 4 + 3], im = K.kinds[[0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 0, 2][z * 1571 % 12 | 0]]; if (im.count >= 24) continue; const n = im.count++; im.setMatrixAt(n, K.M.compose(K.V.set(l[i * 4], 0.03 + this.net.H(l[i * 4], l[i * 4 + 1]), -l[i * 4 + 1]), K.Q.setFromAxisAngle(K.U, -l[i * 4 + 2]), K.O)); t.park.im.getColorAt(i, K.C); im.setColorAt(n, K.C); let q = now.get(t.park); if (!q) now.set(t.park, (q = new Set())); q.add(i); }
    for (const k of K.kinds) { k.instanceMatrix.needsUpdate = true; k.instanceColor.needsUpdate = true; }
    for (const [p, o] of K.on) { const q = now.get(p); let ch = false; for (const [i, m] of o) if (!q?.has(i)) { p.im.setMatrixAt(i, m); o.delete(i); ch = true; } if (ch) p.im.instanceMatrix.needsUpdate = true; if (!o.size) K.on.delete(p); }
    for (const [p, q] of now) { let o = K.on.get(p); if (!o) K.on.set(p, (o = new Map())); let ch = false; for (const i of q) if (!o.has(i)) { const m = new THREE.Matrix4(); p.im.getMatrixAt(i, m); o.set(i, m); p.im.setMatrixAt(i, K.Z); ch = true; } if (ch) p.im.instanceMatrix.needsUpdate = true; }
  }
  /** look: time of day and weather, every frame */
  mood(dt, sky, cam) {
    const U = this.U, n = sky.night; U.uTime.value += dt; U.uNight.value = n; U.uRain.value = sky.cur.rain || 0; if (this.scene.fog) U.uSky.value.copy(this.scene.fog.color); if (!this.M) return; this.M.lamp.emissiveIntensity = n * 3; this.M.pool.opacity = n * 0.5; this.glow.intensity = n * 0.6; if ((this._kt = (this._kt || 0) - dt) <= 0) { this._kt = 0.25; this._parkNear(cam); } this.M.pool.visible = n > 0.05; const w = sky.wet || 0; this.M.road.roughness = 0.93 - 0.55 * w; this.M.road.color.setScalar(1 - 0.35 * w); this.M.pave.roughness = 0.95 - 0.45 * w;
    for (const t of this.tiles.values()) { const d = Math.max(Math.abs(t.cx - cam.position.x), Math.abs(t.cs + cam.position.z)) - 250, v = d < (this.low ? 110 : 280), w = d < (this.low ? 330 : 620); for (const o of t.near) o.visible = v; for (const o of t.mid) o.visible = w; } this.floor.position.set(cam.position.x, -4.6, cam.position.z); for (const o of this.wires.children) o.visible = Math.hypot(o.userData.c.x - cam.position.x, o.userData.c.z - cam.position.z) < o.userData.r; for (const m of this.marks.children) m.visible = Math.hypot(m.userData.at[0] - cam.position.x, m.userData.at[1] + cam.position.z) < (m.userData.at[2] ? 5200 : 1700);
  }

  /* ------------------------------ traffic lights ------------------------------ */
  _signals() {
    const N = this.net, up = new Map(), top = (n) => { while (up.get(n) !== n) n = up.get(n); return n; }; this.sigAxis = new Map(); this.sigOff = new Map(); this.sigIn = new Set();
    // a big crossing is several nodes a few metres apart: they belong together, share one plan, and the short links inside it are always clear to leave
    for (const n of N.sig) up.set(n, n); for (const n of N.sig) for (const k of N.adj[n]) { const e = N.edges[k]; if (e.len < 42 && N.sig.has(e.a) && N.sig.has(e.b)) { up.set(top(e.a), top(e.b)); this.sigIn.add(k); } }
    const ref = new Map(); for (const n of N.sig) { const g = top(n); this.sigOff.set(n, (g * 7) % 30); for (const k of N.adj[n]) { if (this.sigIn.has(k)) continue; const e = N.edges[k], end = e.b === n, o = N.at(e, end ? e.len - 2 : 2), h = Math.atan2(o.tx, o.ts); if (!ref.has(g)) ref.set(g, h); this.sigAxis.set(n * 65536 + k, Math.abs(Math.cos(h - ref.get(g))) > 0.7 ? 0 : 1); } }
    const pole = new THREE.CylinderGeometry(0.07, 0.07, 3.4, 6).translate(0, 1.7, 0), box = new THREE.BoxGeometry(0.34, 1.0, 0.26).translate(0, 3.2, 0), lampG = new THREE.CircleGeometry(0.115, 12), M = 48; const dark = new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.8 });
    this.sP = new THREE.InstancedMesh(pole, this.M.pole, M); this.sB = new THREE.InstancedMesh(box, dark, M); this.sL = new THREE.InstancedMesh(lampG, new THREE.MeshBasicMaterial({ color: 0xffffff }), M * 3); for (const m of [this.sP, this.sB, this.sL]) { m.frustumCulled = false; m.count = 0; this.group.add(m); } this.sL.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  /** 0 green, 1 amber, 2 red (3 red and amber) for the street e arriving at node n */
  phase(n, e) { const ax = this.sigAxis.get(n * 65536 + e.id); if (ax === undefined) return 0; const t = (this.clock + this.sigOff.get(n) + ax * 15) % 30; return t < 11 ? 0 : t < 13 ? 1 : t < 29 ? 2 : 3; }
  _lights() {
    if ((this._lt = (this._lt || 0) - 1) > 0) return; this._lt = 6; const N = this.net, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color(), o = {}; let k = 0; const l = []; for (const n of N.sig) { const d = Math.hypot(N.NX[n] - this.px, N.NS[n] - this.ps); if (d < 260) l.push([d, n]); } l.sort((a, b) => a[0] - b[0]);
    for (const [, n] of l) for (const id of N.adj[n]) { const e = N.edges[id], end = e.b === n; if (k >= 48 || (e.one && !end) || this.sigIn.has(id)) continue; const tr = N.trim(e, n); N.at(e, end ? e.len - tr : tr, o); const dir = end ? 1 : -1, tx = o.tx * dir, ts = o.ts * dir, lat = e.w / 2 + 0.6, x = o.x + ts * lat, s = o.s - tx * lat, h = Math.atan2(tx, ts); o.h += N.H(x, s); q.setFromAxisAngle(up, -h); m.compose(v.set(x, o.h, -s), q, one); this.sP.setMatrixAt(k, m); this.sB.setMatrixAt(k, m); const ph = this.phase(n, e);
      for (let c = 0; c < 3; c++) { const on = c === 0 ? ph >= 2 : c === 1 ? ph === 1 || ph === 3 : ph === 0; m.compose(v.set(x - tx * 0.14, o.h + 3.5 - c * 0.3, -(s - ts * 0.14)), q, one); this.sL.setMatrixAt(k * 3 + c, m); col.setRGB(...(on ? [[3, 0.15, 0.1], [3, 1.6, 0.1], [0.15, 2.6, 0.6]][c] : [[0.12, 0.02, 0.02], [0.12, 0.07, 0.01], [0.01, 0.08, 0.03]][c])); this.sL.setColorAt(k * 3 + c, col); } k++; }
    this.sP.count = this.sB.count = k; this.sL.count = k * 3; for (const i of [this.sP, this.sB, this.sL]) i.instanceMatrix.needsUpdate = true; if (this.sL.instanceColor) this.sL.instanceColor.needsUpdate = true;
  }

  /* ------------------------------ traffic ------------------------------ */
  _get(kind) { const p = this.pool[kind] || (this.pool[kind] = []), m = p.pop() || this._make(kind); m.visible = true; m.rotation.order = 'YXZ'; this.group.add(m); return m; }
  /** taxis (cream, with a roof sign) and yellow parcel vans are ordinary cars in another coat */
  _make(kind) {
    if (kind === 'post') return this.factory.create('van', Math.random, 0xf2c200); if (kind !== 'taxi') return this.factory.create(kind);
    const m = this.factory.create(Math.random() < 0.6 ? 'wagon' : 'sedan', Math.random, 0xe6dcb8); if (!this.taxiM) { const t = canvasTex(64, 32, (g, w, h) => { g.fillStyle = '#f5d521'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = '800 24px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', w / 2, h / 2 + 1); }, false); this.taxiM = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.4 }); }
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.17, 0.16), this.taxiM); b.position.set(0, (m.userData.H || 1.46) + 0.07, 0.1); m.add(b); return m;
  }
  _kind(e) {
    const r = this.R(), hx = this.px, ind = e.cls < 2 ? 0.16 : e.busy < 1 && e.cls < 5 && !e.urban ? 0.1 : hx < -500 && this.ps < -900 ? 0.24 : 0.025; if (r < ind) return 'truck'; const q = this.R();
    if (!this.noCops && this.R() < (e.urban ? 0.035 : 0.022) && this.cars.filter((c) => c.kind === 'police').length < 2) return 'police';
    if (e.urban && e.cls > 1) { if (q < 0.03 + Math.min(0.1, e.busy * 0.012)) return 'taxi'; if (q < 0.2 && e.cls < 5 && this.R() < 0.4) return 'bus'; if (q < 0.27) return this.R() < 0.4 ? 'post' : 'van'; } else if (!e.urban && e.cls > 2 && q < 0.05) return 'tractor'; else if (q < 0.14) return 'van'; return everyday(this.R);
  }
  _free(c) { this.group.remove(c.mesh); (this.pool[c.kind] || (this.pool[c.kind] = [])).push(c.mesh); }
  _lane(e, dir, k) { const n = Math.max(1, e.lanes); if (e.one) return -e.w / 2 + 0.3 + (e.w - 0.6) * (Math.min(k, n - 1) + 0.5) / n; return e.w / 2 * (Math.min(k, n - 1) + 0.5) / n; }
  _next(c) { const N = this.net, node = c.dir > 0 ? c.e.b : c.e.a, opt = []; const o = N.at(c.e, c.dir > 0 ? c.e.len - 1 : 1), h = Math.atan2(o.tx * c.dir, o.ts * c.dir);
    for (const k of N.adj[node]) { const e = N.edges[k]; for (const dir of [1, -1]) { if ((dir > 0 ? e.a : e.b) !== node || (e.one && dir < 0) || (e === c.e && dir === -c.dir)) continue; const p = N.at(e, dir > 0 ? 1 : e.len - 1), t = wrap(Math.atan2(p.tx * dir, p.ts * dir) - h); if (Math.abs(t) > 2.7) continue; opt.push({ e, dir, turn: t, w: (e.cls <= c.e.cls ? 3 : 1) * (Math.abs(t) < 0.5 ? 3 : 1) }); } }
    if (!opt.length) return null; let r = this.R() * opt.reduce((a, b) => a + b.w, 0); for (const q of opt) if ((r -= q.w) <= 0) return q; return opt[0]; }
  _spawn(veh) {
    const N = this.net, a = this.R() * 6.28, r = 170 + this.R() * 190, x = veh.x + Math.sin(a) * r, s = veh.s + Math.cos(a) * r, l = N.near(x, s, this._sp || (this._sp = [])); if (!l.length) return;
    let e = null, w = 0; for (const k of l) { const q = N.edges[k], z = [9, 7, 6, 5, 3, 1, 1.5, 0.4][q.cls] * Math.min(q.len, 60); w += z; if (this.R() * w < z) e = q; } if (!e || e.len < 14) return;
    const dir = e.one || this.R() < 0.5 ? 1 : -1, d = N.proj(e, x, s).d, k = (this.R() * e.lanes) | 0, o = N.at(e, d); if (Math.hypot(o.x - veh.x, o.s - veh.s) < 130 || this.cars.some((c) => Math.hypot(c.x - o.x, c.s - o.s) < 16)) return;
    const kind = this._kind(e), slow = kind === 'tractor' ? 0.45 : kind === 'truck' || kind === 'bus' ? 0.85 : 1, mesh = this._get(kind); const c = { kind, mesh, e, dir, p: dir > 0 ? d : e.len - d, k, v: e.v * 0.6, want: (0.9 + this.R() * 0.2) * slow, x: o.x, s: o.s, h: o.h, psi: 0, vx: 0, vs: 0, r: 0, L: mesh.userData.L, W: mesh.userData.W, m: kind === 'truck' ? 16000 : kind === 'bus' ? 11000 : kind === 'tractor' ? 6000 : kind === 'van' ? 2400 : 1500, I: 9000, crashed: false, wait: 0, gap: 2 + this.R() * 1.5 }; c.nx = this._next(c); this.cars.push(c); this._where(c, 0);
  }
  /** position on the street, or on the curve through the junction */
  _where(c, dt) {
    const N = this.net, A = this._a || (this._a = {}), B = this._b || (this._b = {}); let x, s, h, tx, ts; const len = c.e.len, d = c.dir > 0 ? c.p : len - c.p, o = N.at(c.e, d, A), lat = this._lane(c.e, c.dir, c.k) + (c.sl || 0); x = o.x + o.ts * c.dir * lat; s = o.s - o.tx * c.dir * lat; h = o.h; tx = o.tx * c.dir; ts = o.ts * c.dir;
    const bend = (e1, d1, k1, e2, d2, k2, t) => { const pt = (e, dr, p, k, out) => { const q = N.at(e, dr > 0 ? p : e.len - p, out), la = this._lane(e, dr, k) + (c.sl || 0); return [q.x + q.ts * dr * la, q.s - q.tx * dr * la, q.tx * dr, q.ts * dr, q.h]; }; const r1 = Math.min(e1.len * 0.45, c.tr || 7), r2 = Math.min(e2.len * 0.45, c.tr || 7), P = pt(e1, d1, e1.len - r1, k1, A), Q = pt(e2, d2, r2, k2, B), den = P[2] * Q[3] - P[3] * Q[2]; let cx, cs; if (Math.abs(den) > 0.15) { const u = ((Q[0] - P[0]) * Q[3] - (Q[1] - P[1]) * Q[2]) / den; const w = clamp(u, 0, r1 * 2.2); cx = P[0] + P[2] * w; cs = P[1] + P[3] * w; } else { cx = (P[0] + Q[0]) / 2; cs = (P[1] + Q[1]) / 2; } const i = 1 - t; x = i * i * P[0] + 2 * i * t * cx + t * t * Q[0]; s = i * i * P[1] + 2 * i * t * cs + t * t * Q[1]; tx = i * (cx - P[0]) + t * (Q[0] - cx); ts = i * (cs - P[1]) + t * (Q[1] - cs); h = lerp(P[4], Q[4], t); };
    const n = c.nx; if (n) { const r1 = Math.min(len * 0.45, c.tr || 7), r2 = Math.min(n.e.len * 0.45, c.tr || 7); if (c.p > len - r1) bend(c.e, c.dir, c.k, n.e, n.dir, c.k, (c.p - len + r1) / (r1 + r2)); } if (c.pv) { const r1 = Math.min(c.pv.e.len * 0.45, c.tr0 || 7), r2 = Math.min(len * 0.45, c.tr0 || 7); if (c.p < r2) { const t = c.tr; c.tr = c.tr0; bend(c.pv.e, c.pv.dir, c.pv.k, c.e, c.dir, c.k, (r1 + c.p) / (r1 + r2)); c.tr = t; } else c.pv = null; }
    h += N.H(x, s); const m = Math.hypot(tx, ts) || 1; tx /= m; ts /= m; if (dt > 0) { c.vx = (x - c.x) / dt; c.vs = (s - c.s) / dt; } c.x = x; c.s = s; c.pitch = Math.atan2(h - c.h, Math.max(0.5, c.v * dt)) * (dt > 0 && c.v > 1 ? 1 : 0); c.h = h; const want = Math.atan2(tx, ts); c.psi += dt > 0 ? wrap(want - c.psi) * Math.min(1, dt * 9) : want - c.psi;
  }
  _traffic(dt, veh) {
    const N = this.net, cap = Math.round((this.low ? 14 : 26) * (this.dens = (this.dens ?? 1) + ((this.loc.e ? this.loc.e.cls < 2 ? 1 : this.loc.e.urban ? 0.72 + Math.min(0.5, this.loc.e.busy * 0.06) : 0.5 : 0.7) - (this.dens ?? 1)) * Math.min(1, dt * 0.2))), G = this.npcG ?? 1; this.sT = (this.sT || 0) - dt; if (this.sT <= 0) { this.sT = 0.12; if (this.cars.length < cap) this._spawn(veh); }
    const blue = this.cops.active && this.cops.phase === 'chase' ? this.cops.l : this.siren ? [veh] : []; const vp = veh.speed, by = this._by || (this._by = new Map()); by.clear(); for (const c of this.cars) if (!c.crashed) { let l = by.get(c.e.id); if (!l) by.set(c.e.id, (l = [])); l.push(c); }
    for (const c of this.cars) {
      if (c.crashed) { const sp = Math.hypot(c.vx, c.vs); if (sp > 0.05) { const q = Math.min(sp, 7 * G * dt); c.vx -= c.vx / sp * q; c.vs -= c.vs / sp * q; } c.r *= Math.exp(-dt * 2); c.psi += c.r * dt; c.x += c.vx * dt; c.s += c.vs * dt; c.dead = (c.dead || 0) + dt; if (c.dead > 40) c.done = true; }
      else {
        const e = c.e, left = e.len - c.p, node = c.dir > 0 ? e.b : e.a, tr = N.trim(e, node); c.tr = Math.max(4, tr); let vt = e.v * c.want * (0.7 + 0.3 * G), stop = 1e9, lead = 1e9, lv = 0;
        const turn = c.nx ? Math.abs(c.nx.turn) : 1.5; if (turn > 0.35) vt = Math.min(vt, Math.sqrt((turn > 0.9 ? 5.2 : 10) ** 2 * G + 2 * 2.6 * G * Math.max(0, left - tr)));
        if (c.pv && c.pvT > 0.5 && c.p < 8) vt = Math.min(vt, 7); if (e.rb) vt = Math.min(vt, 8.3); if (c.fast) vt = Math.min(vt * c.fast, turn > 0.35 && left < 60 ? vt * 1.25 : 40);
        // blue lights behind: over to the right and slower
        { let y = !!c.pull; for (const o of blue) { const dx = c.x - o.x, ds = c.s - o.s, d = Math.hypot(dx, ds); if (d < 55 && Math.cos(wrap(o.psi - c.psi)) > 0.6 && dx * Math.sin(o.psi) + ds * Math.cos(o.psi) > 0) y = true; } if (y || c.sl) { c.sl = clamp((c.sl || 0) + (y ? 1 : -1) * dt * 0.9, 0, 0.95); if (y) vt *= 0.6; } if (c.pull) vt = 0; }
        // whoever is in front, here or on the next street
        for (const o of by.get(e.id) || []) if (o !== c && o.dir === c.dir && o.p > c.p && (o.k === c.k || o.p - c.p < 0)) { const g = o.p - c.p - (o.L + c.L) / 2; if (g < lead) { lead = g; lv = o.v; } }
        if (c.nx && left < 60) for (const o of by.get(c.nx.e.id) || []) if (o !== c && o.dir === c.nx.dir && o.k === Math.min(c.k, c.nx.e.lanes - 1)) { const g = left + o.p - (o.L + c.L) / 2; if (g < lead) { lead = g; lv = o.v; } }
        const see = (ox, os, oL, ov) => { const dx = ox - c.x, ds = os - c.s, f = dx * Math.sin(c.psi) + ds * Math.cos(c.psi), la = dx * Math.cos(c.psi) - ds * Math.sin(c.psi); if (f > 0 && f < 45 && Math.abs(la) < 1.9) { const g = f - (oL + c.L) / 2; if (g < lead) { lead = g; lv = Math.max(0, ov); } } };
        see(veh.x, veh.s, veh.L, vp * Math.cos(wrap(veh.psi - c.psi))); for (const o of this.cars) if (o !== c && (o.crashed || o.e !== e)) { if (Math.abs(o.x - c.x) + Math.abs(o.s - c.s) < 40 && Math.abs(wrap(o.psi - c.psi)) < 2.2 && Math.abs(o.h - c.h) < 2) see(o.x, o.s, o.L, o.crashed ? 0 : o.v * Math.cos(wrap(o.psi - c.psi))); }
        for (const o of this._tc) if (Math.abs(o.x - c.x) + Math.abs(o.s - c.s) < 60 && Math.abs(o.h - c.h) < 2) see(o.x, o.s, o.L, o.v * Math.cos(wrap(o.psi - c.psi)));
        // red light, or giving way to the bigger street
        const line = left - tr - 1.2 - c.L / 2; if (line > (c.v < 2.5 ? -5 : -1.5) && line < 60) { if (N.sig.has(node) && !c.fast) { const ph = this.phase(node, e); if (ph >= 2 || (ph === 1 && line > c.v * c.v / 7)) stop = line; }
          else if (!e.rb && N.isRound(node)) { if (line < 25 && c.wait < 14) { const X = N.NX[node], S = N.NS[node], b = (o, v) => { const dx = X - o.x, ds = S - o.s, d = Math.hypot(dx, ds); return d < 5 || (d < 6 + v * 2.2 && v > 1 && dx * Math.sin(o.psi) + ds * Math.cos(o.psi) > -1); }, p0 = this.loc.e; if ((p0?.rb && b(veh, vp)) || this.cars.some((o) => o !== c && o.e.rb && !o.crashed && b(o, o.v))) stop = line; else if (line < 6) vt = Math.min(vt, 7); } }
          else if (N.deg(node) > 2 && line < 25 && !e.rb) { const big = Math.min(...N.adj[node].map((k) => N.edges[k].cls)); if (e.cls > big && c.wait < 7) { const X = N.NX[node], S = N.NS[node], busy = (x, s, v, psi) => { const d = Math.hypot(X - x, S - s); return d < 7 + v * 2.6 && (d < 7 || ((X - x) * Math.sin(psi) + (S - s) * Math.cos(psi)) > 0) && v > 1.5; }; if (busy(veh.x, veh.s, vp, veh.psi) || this.cars.some((o) => o !== c && o.e !== e && o.e.cls < e.cls && busy(o.x, o.s, o.v, o.psi))) { stop = line; } else if (line < 3 && c.v > 6) vt = Math.min(vt, 6); } } }
        // a light behind a short street has to be seen from the street before it
        if (stop > 1e8 && c.nx && left < 60) { const f = c.nx.e, n2 = c.nx.dir > 0 ? f.b : f.a, l2 = left + f.len - N.trim(f, n2) - 1.2 - c.L / 2; if (N.sig.has(n2) && l2 < 60 && l2 > left - 3) { const ph = this.phase(n2, f); if (ph >= 2 || (ph === 1 && l2 > c.v * c.v / 7)) stop = l2; } }
        if (c.v < 0.4) c.wait += dt; else c.wait = Math.max(0, c.wait - dt * 2);
        if (stop < 1e8) vt = Math.min(vt, Math.sqrt(2 * 3 * G * Math.max(0, stop - 0.4)));
        const g = lead - c.gap; if (lead < 80) vt = Math.min(vt, lv + (g > 0 ? Math.sqrt(2 * 3.4 * G * g) * 0.8 : g * 0.8)); vt = Math.max(0, vt);
        if (c.hold > 0) { c.hold -= dt; vt = 0; }
        const acc = clamp((vt - c.v) * (stop < 1e8 && vt < c.v ? 4 : 1.6), -8.5 * G, 2.1 * G); c.v = Math.max(0, c.v + acc * dt); c.brake = acc < -0.8 || (c.v < 0.3 && vt < 0.5); c.p += c.v * dt;
        if (c.p >= e.len) { if (!c.nx) c.done = true; else { c.pv = { e, dir: c.dir, k: c.k }; c.pvT = Math.abs(c.nx.turn); c.tr0 = c.tr; c.p -= e.len; c.e = c.nx.e; c.dir = c.nx.dir; c.k = Math.min(c.k, c.e.lanes - 1); c.nx = this._next(c); } }
        if (!c.done) this._where(c, dt); if (c.wait > 45) c.done = true;
      }
      const d = Math.hypot(c.x - veh.x, c.s - veh.s); if (d > 430) c.done = true; const m = c.mesh, u = m.userData; m.position.set(c.x, c.h, -c.s); m.rotation.y = -c.psi; m.rotation.x = clamp(c.pitch || 0, -0.2, 0.2); const sp = c.v * dt / u.wheelR; for (const w of u.wheels) w.rotation.z -= sp; u.tail.emissiveIntensity = c.brake || c.crashed ? 6 : 0.3; lodFor(m, d);
    }
    if (this.cars.some((c) => c.done)) this.cars = this.cars.filter((c) => (c.done ? (this._free(c), false) : true));
  }
  collide(veh, onHit) { const y0 = this.y + this.net.H(veh.x, veh.s), rr = veh.L / 2 + 7; for (const c of [...this.cars, ...this.cops.l, ...this._tc || []]) { if (Math.abs(c.x - veh.x) > rr || Math.abs(c.s - veh.s) > rr || Math.abs(c.h - y0) > 2.5) continue; const hit = sat(veh, c); if (!hit) continue; const cv = c.v || 0, mv = Math.hypot(veh.vx, veh.vs), pre = Math.hypot(veh.vx - c.vx, veh.vs - c.vs), ox = c.x, os = c.s, j = resolve(veh, c, hit, 0.15, 0.35), tram = c.kind === 'tram';
      if (j > 0 && !c.crashed && !tram && !c.police && (j / c.m > 2 || pre > 6)) c.crashed = c.brake = true;
      if (!c.crashed) { veh.x -= c.x - ox; veh.s -= c.s - os; c.x = ox; c.s = os; c.v = 0; c.vx = c.vs = c.r = 0; c.hold = c.police ? 0.5 : 1.5; if (tram) { c.t.hold = 3; c.t.v = 0; } }   // a nudge: it stands on its brakes, our car is the one moved clear
      if (j > 0 && this.clock - (c.hitAt ?? -9) > 0.5) { c.hitAt = this.clock; onHit(c, j, pre); if (!this.noCops && !c.police && !tram && pre > 2.5 && mv > cv + 1) { const w = this.cops.witness(150); if (w || pre > 13) this.cops.trigger('UNFALLFLUCHT', 2, w); } if (c.police && this.cops.phase === 'stop' && pre > 5) this.cops.t = 99; } } }
  passes() { return []; }

  /* ------------------------------ finding the way ------------------------------ */
  /** metres to drive along a route from the car */
  span(r) { if (!r) return 1e9; const L = this.loc; let d = 0; r.forEach(({ e, dir }, k) => { const a = k === 0 && L.e === e ? (dir > 0 ? L.d : e.len - L.d) : 0, b = k === r.length - 1 ? (dir > 0 ? r.end.d : e.len - r.end.d) : e.len; d += Math.max(0, b - a); }); return d; }
  /** fastest way from the car (or a street and direction) to a place: [{ e, dir }] */
  route(x, s, from = this.loc) {
    const N = this.net, g = this.locate(x, s); if (!g || !from.e) return null; const goal = g.e, tm = (e) => e.len / (e.v * (e.cls > 4 ? 0.62 : 0.8)) + 1.5, h = (n) => Math.hypot(N.NX[n] - x, N.NS[n] - s) / 28, cost = new Map(), prev = new Map(), heap = []; const push = (f, k) => { heap.push([f, k]); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
    const key = (e, d) => e.id * 2 + (d > 0 ? 1 : 0), first = from.e, fd = first.one ? 1 : from.dir || 1; if (first === goal && (fd > 0 ? g.d >= from.d - 5 : g.d <= from.d + 5)) return Object.assign([{ e: first, dir: fd }], { end: g });
    const st = [[first, fd]]; if (!first.one) st.push([first, -fd]); st.forEach(([e, d], i) => { const k = key(e, d); cost.set(k, i * 45); push(i * 45, k); }); let n = 0;
    while (heap.length && n++ < 60000) { const [, k] = pop(), e = N.edges[k >> 1], dir = k & 1 ? 1 : -1, c = cost.get(k); if (e === goal && n > 1) { const out = []; let q = k; while (q !== undefined) { out.push({ e: N.edges[q >> 1], dir: q & 1 ? 1 : -1 }); q = prev.get(q); } return Object.assign(out.reverse(), { end: g }); } const node = dir > 0 ? e.b : e.a;
      for (const id of N.adj[node]) { const f = N.edges[id]; for (const d of [1, -1]) { if ((d > 0 ? f.a : f.b) !== node || (f.one && d < 0) || (f === e && d === -dir)) continue; const kk = key(f, d), v = c + tm(f) + (N.sig.has(node) ? 4 : 0); if (v < (cost.get(kk) ?? 1e18)) { cost.set(kk, v); prev.set(kk, k); push(v + h(d > 0 ? f.b : f.a), kk); } } } }
    return null;
  }
}
