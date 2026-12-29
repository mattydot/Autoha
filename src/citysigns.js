// The signs that tell you where you are and where to go: yellow direction boards before the bigger junctions (with the
// blue Autobahn panel), blue boards at the on-ramps and before every exit of the ring, and street names on the corners.
// Every place that is signed gets the quickest way to it from every junction, worked out once while the city loads.
import * as THREE from 'three';
import { canvasTex } from './course.js';

const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, FONT = '"Barlow Condensed", system-ui, sans-serif';
const PLACES = [['Zentrum', 95, 75], ['Hafen', -3000, -1700], ['Altona', -3741, -320], ['Wandsbek', 5525, 2858], ['Harburg', -317, -10461], ['Wilhelmsburg', 279, -6450], ['Eppendorf', -339, 4458], ['Billstedt', 8639, -156], ['Ochsenwerder', 5891, -8350], ['Reeperbahn', -2050, -80]];
export const AUTOBAHN = 'Autobahn';

export class CitySigns {
  constructor(city) {
    this.c = city; this.on = new Map(); this.t = 0; this.q = []; const N = city.net; this.steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.6, metalness: 0.5 }); this.pole = new THREE.CylinderGeometry(0.06, 0.06, 1, 8).translate(0, 0.5, 0);
    this.tm = N.edges.map((e) => e.len / (e.v * (e.cls > 4 ? 0.62 : 0.8)) + 2);
    const ring = []; for (const e of N.edges) if (e.ring && !e.link) ring.push(e.a, e.b); this.ways = [[AUTOBAHN, this._field(ring)]];
    for (const [n, x, s] of PLACES) { let b = 1e9, k = 0; for (let i = 0; i < N.n; i++) { const d = Math.hypot(N.NX[i] - x, N.NS[i] - s); if (d < b && N.adj[i].some((q) => N.edges[q].cls > 1 && N.edges[q].cls < 6 && !N.edges[q].ring)) { b = d; k = i; } } if (b < 900) this.ways.push([n, this._field([k])]); }
  }
  /** seconds from every junction to the nearest of these */
  _field(from) {
    const N = this.c.net, D = new Float32Array(N.n).fill(1e9), hf = [], hk = []; const push = (f, k) => { let i = hf.length; hf.push(f); hk.push(k); while (i) { const p = i - 1 >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hk[i] = hk[p]; i = p; } hf[i] = f; hk[i] = k; };
    for (const k of from) if (D[k]) { D[k] = 0; push(0, k); }
    while (hf.length) { const c = hf[0], k = hk[0], f = hf.pop(), z = hk.pop(), n = hf.length; if (n) { let i = 0; for (;;) { let q = i * 2 + 1; if (q >= n) break; if (q + 1 < n && hf[q + 1] < hf[q]) q++; if (hf[q] >= f) break; hf[i] = hf[q]; hk[i] = hk[q]; i = q; } hf[i] = f; hk[i] = z; }
      if (c > D[k] + 0.01) continue; for (const id of N.adj[k]) { const e = N.edges[id]; if (e.b !== k && e.one) continue; const u = e.b === k ? e.a : e.b, v = c + this.tm[id]; if (v < D[u]) { D[u] = v; push(v, u); } } }
    return D;
  }
  /** the street to take at junction `node` */
  _next(node, D, not) { const N = this.c.net; let b = null, c = 1e8; for (const id of N.adj[node]) { const e = N.edges[id]; if (e === not) continue; for (const dir of [1, -1]) { if ((dir > 0 ? e.a : e.b) !== node || (e.one && dir < 0)) continue; const v = this.tm[id] + D[dir > 0 ? e.b : e.a]; if (v < c) { c = v; b = { e, dir }; } } } return b && { ...b, cost: c }; }
  /** where the nearest on-ramp from here joins the Autobahn: { x, s, e, d } */
  ramp() {
    const C = this.c, N = C.net, L = C.loc; if (!L?.e || L.e.ring) return null; const D = this.ways[0][1]; let node = L.e.one || L.dir > 0 ? L.e.b : L.e.a, last = null; for (let k = 0; k < 900 && D[node] > 0; k++) { last = this._next(node, D); if (!last) return null; node = last.dir > 0 ? last.e.b : last.e.a; }
    if (!last) return null; const d = last.dir > 0 ? last.e.len - 2 : 2, o = N.at(last.e, d, {}); return { x: o.x, s: o.s, goal: { e: last.e, d } };
  }
  _turn(e, dir, f, fd) { const N = this.c.net, a = N.at(e, dir > 0 ? e.len - 3 : 3, {}), h = Math.atan2(a.tx * dir, a.ts * dir), q = Math.min(14, f.len / 2), b = N.at(f, fd > 0 ? q : f.len - q, {}); return wrap(Math.atan2(b.tx * fd, b.ts * fd) - h); }
  _want() {
    const C = this.c, N = C.net, S = new Set(), tmp = [], out = []; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const k of N.near(C.px + i * 75, C.ps + j * 75, tmp)) S.add(k);
    for (const id of S) { const e = N.edges[id]; for (const dir of e.one ? [1] : [1, -1]) {
      const node = dir > 0 ? e.b : e.a, sides = N.adj[node].filter((q) => q !== id && !(N.edges[q].one && N.edges[q].b === node)).map((q) => N.edges[q]);
      if (e.ring && !e.link) { const x = sides.find((f) => f.link); if (x && e.len > 60) out.push(['X' + id, e, dir, Math.min(150, e.len - 12), 2, x]); continue; }
      if (e.link) { if (!e.ring && !dir) continue; const st = N.adj[e.a].some((q) => !N.edges[q].link && !N.edges[q].ring); if (dir > 0 && st && this.ways[0][1][e.b] < 60 && this.ways[0][1][e.a] - this.ways[0][1][e.b] > 0) out.push(['R' + id, e, 1, e.len - Math.min(6, e.len / 3), 1]); continue; }
      if (e.cls > 0 && e.cls < 5 && !e.up && e.len > 30 && sides.length > 1 && sides.filter((f) => f.cls < 5 || f.link).length > 1) out.push(['B' + id + dir, e, dir, Math.min(48, e.len - 9), 0]);
      if (e.cls > 1 && e.name && !e.up && e.len > 26 && dir > 0) out.push(['N' + id, e, 1, e.len - 8 - Math.min(5, e.w / 2), 3]);
    } } return out;
  }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = 0.12; const C = this.c, N = C.net; if ((this.wt = (this.wt || 0) - 1) <= 0) { this.wt = 7; this.q = []; for (const w of this._want()) { if (this.on.has(w[0])) continue; const o = N.at(w[1], w[2] > 0 ? w[1].len - w[3] : w[3], {}), d = Math.hypot(o.x - C.px, o.s - C.ps); if (d < (w[4] === 3 ? 85 : 230)) this.q.push([d, w, { ...o }]); } this.q.sort((a, b) => b[0] - a[0]); for (const [k, g] of this.on) if (g && Math.hypot(g.position.x - C.px, -g.position.z - C.ps) > (g.userData.small ? 130 : 300)) { C.group.remove(g); g.traverse((m) => { if (m.userData.own) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); } }); this.on.delete(k); } }
    const n = this.q.pop(); if (n) { const g = this._make(n[1], n[2]); this.on.set(n[1][0], g); if (g) C.group.add(g); else this.on.delete(n[1][0]); if (!g) (this.no || (this.no = new Set())).add(n[1][0]); }
  }
  clear() { for (const g of this.on.values()) if (g) this.c.group.remove(g); this.on.clear(); this.q = []; }
  _make([key, e, dir, , kind, x], o) {
    const C = this.c, N = C.net, psi = Math.atan2(o.tx * dir, o.ts * dir), side = (lat) => { const px = o.x + o.ts * dir * lat, ps = o.s - o.tx * dir * lat; return [px, ps]; };
    let tex, W, H, y, lat;
    if (kind === 3) { W = Math.min(2, 0.5 + e.name.length * 0.085); H = 0.26; y = 2.5; lat = e.w / 2 + 0.7; tex = canvasTex(512, Math.round(512 * H / W), (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#17479e'; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.round(h * 0.72)}px ${FONT}`; g.fillText(e.name, w / 2, h * 0.53, w - 40); }, false); }
    else if (kind === 1) { W = H = 1.5; y = 2.1; lat = e.w / 2 + 1; tex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b4ea2'; g.fillRect(7, 7, w - 14, h - 14); motorway(g, w / 2, h / 2, 88); }, false); }
    else if (kind === 2) { const p = this._quarter(N.at(x, x.len, {})), far = Math.max(50, Math.round(Math.min(150, e.len - 12) / 50) * 50); W = 5.6; H = 2.7; y = 2.6; lat = e.w / 2 + (o.h > 1.5 ? 0.6 : 4.2); tex = canvasTex(768, 370, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b4ea2'; g.fillRect(9, 9, w - 18, h - 18); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `600 62px ${FONT}`; g.fillText(`Ausfahrt  ${far} m`, 44, 78, w - 250); g.font = `700 104px ${FONT}`; g.fillText(p, 44, 190, w - 230); g.font = `600 58px ${FONT}`; g.fillText('Zentrum', 44, 296, w - 250); arrow(g, w - 110, h / 2 + 6, 0.62, 118); }, false); }
    else {
      const node = dir > 0 ? e.b : e.a, rows = []; for (const [n, D] of this.ways) { const v = this._next(node, D, e); if (!v || v.cost > 1e7 || v.cost < 40 && n !== AUTOBAHN) continue; const a = this._turn(e, dir, v.e, v.dir); if (Math.abs(a) > 2.7) continue; rows.push([n, a, v.cost]); }
      const ab = rows[0]?.[0] === AUTOBAHN ? rows.shift() : null; rows.sort((p, q) => p[2] - q[2]); const pick = [], seen = {}; for (const r of rows) { const k = Math.abs(r[1]) < 0.6 ? 0 : Math.sign(r[1]); if (seen[k] > 1) continue; seen[k] = (seen[k] || 0) + 1; pick.push(r); if (pick.length > 2) break; } if (ab) pick.push(ab); if (!pick.length) return null; const ord = (a) => (Math.abs(a) < 0.6 ? 0 : a < 0 ? 1 : 2); pick.sort((p, q) => ord(p[1]) - ord(q[1]));
      W = 3; H = 0.62 * pick.length + 0.08; y = 2.3; lat = e.w / 2 + 1.7; tex = canvasTex(512, Math.round(512 * H / W), (g, w, h) => {
        g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#f7c600'; g.fillRect(5, 5, w - 10, h - 10); const rh = (h - 10) / pick.length; pick.forEach(([n, a], i) => { const yy = 5 + rh * (i + 0.5), left = a < 0.6, blue = n === AUTOBAHN; if (i) { g.fillStyle = '#111'; g.fillRect(5, yy - rh / 2 - 1.5, w - 10, 3); } if (blue) { g.fillStyle = '#0b4ea2'; g.fillRect(left ? 92 : 14, yy - rh * 0.4, w - 106, rh * 0.8); } g.strokeStyle = g.fillStyle = '#111'; arrow(g, left ? 48 : w - 48, yy, Math.abs(a) < 0.35 ? 0 : Math.abs(a) < 1 ? Math.sign(a) * 0.8 : Math.sign(a) * 1.571, rh * 0.62); g.fillStyle = blue ? '#fff' : '#111'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `600 ${Math.round(rh * 0.68)}px ${FONT}`; const tx = left ? 106 : 30; if (blue) { motorway(g, tx + rh * 0.3, yy, rh * 0.31); g.fillText(n, tx + rh * 0.75, yy + 3, w - 250); } else g.fillText(n, tx, yy + 3, w - 130); }); }, false);
    }
    const [px, ps] = side(lat); if (kind !== 2 && (C.people?._wall(px, ps) || N.edges.length && this._road(px, ps, e))) return null;
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 }), geo = new THREE.PlaneGeometry(W, H), f = new THREE.Mesh(geo, m), G = new THREE.Group(); f.userData.own = true; f.position.y = y + H / 2; const turn = kind === 3 ? Math.PI / 2 : 0;
    if (kind === 3) { const b = f.clone(); b.rotation.y = Math.PI; b.position.z = -0.02; f.position.z = 0.02; G.add(b); G.userData.small = true; const q = new THREE.Mesh(this.pole, this.steel); q.scale.set(0.6, y + H, 0.6); q.position.x = -W / 2 - 0.02; G.add(q); f.position.x = b.position.x = 0; }
    else { const b = new THREE.Mesh(geo, this.steel); b.rotation.y = Math.PI; b.position.set(0, y + H / 2, -0.03); b.castShadow = true; G.add(b); const n = W > 2 ? [-W * 0.36, W * 0.36] : [0]; G.userData.half = W > 2 ? W * 0.36 : 0; for (const k of n) { const q = new THREE.Mesh(this.pole, this.steel); q.scale.set(kind === 2 ? 2 : 1, y + H * 0.9, kind === 2 ? 2 : 1); q.position.set(k, 0, -0.1); q.castShadow = true; G.add(q); } }
    f.position.z = Math.max(f.position.z, 0.01); G.add(f); G.position.set(px, (o.h > 0.3 ? o.h : 0) + N.H(px, ps), -ps); G.rotation.y = Math.PI - psi + turn; return G;
  }
  _road(x, s, own) { const N = this.c.net, P = {}; for (const k of N.near(x, s, this._n || (this._n = []))) { const e = N.edges[k]; if (e === own) continue; N.proj(e, x, s, P); if (P.dist < e.w / 2 + 0.2 && P.h < 3) return true; } return false; }
  _quarter(p) { let b = 1e9, n = ''; for (const [nm, x, s] of this.c.head.places) { if (/platz|Quartier|Terrasse|\d|Passage|Parnass/i.test(nm)) continue; const d = Math.hypot(x - p.x, s - p.s); if (d < b) { b = d; n = nm; } } return n; }
}
/** an arrow on a sign: 0 straight on, + to the right */
function arrow(g, x, y, a, l) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); const w = l * 0.13; g.moveTo(-w / 2, l / 2); g.lineTo(-w / 2, -l * 0.12); g.lineTo(-l * 0.3, -l * 0.12 + 0.01); g.lineTo(0, -l / 2); g.lineTo(l * 0.3, -l * 0.12); g.lineTo(w / 2, -l * 0.12); g.lineTo(w / 2, l / 2); g.closePath(); g.fill(); g.restore(); }
/** the white motorway symbol: two carriageways running away under a bridge */
function motorway(g, x, y, r) { g.save(); g.translate(x, y); g.fillStyle = '#fff'; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * r * 0.1, r * 0.9); g.lineTo(q * r * 0.75, r * 0.9); g.lineTo(q * r * 0.34, -r * 0.9); g.lineTo(q * r * 0.05, -r * 0.9); g.closePath(); g.fill(); } g.fillRect(-r, -r * 0.38, r * 2, r * 0.24); g.restore(); }
