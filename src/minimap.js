// Track map in the HUD: the circuit outline, the rivals as dots, the player as a yellow arrow and the
// best-lap ghost as a hollow ring. The outline is drawn once into an offscreen canvas, so a frame only
// copies it and draws a few dots.
export class MiniMap {
  constructor(canvas) { this.c = canvas; this.ctx = canvas.getContext('2d'); this.bg = null; this.path = null; this.size = 0; }

  setTrack(path) { this.path = path; this.bg = null; }

  /** the sat-nav in Hamburg: streets round the car, the way it drives upwards, the route in blue */
  setCity(c) { this.city = c; this.list = null; this.t = 0; }
  drawCity(veh, route, from, target) {
    const now = performance.now(); if (now - (this.last || 0) < 66) return; this.last = now;
    const C = this.city, N = C.net, dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(this.c.clientWidth * dpr), h = Math.round(this.c.clientHeight * dpr), g = this.ctx; if (!w || !h) return; if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } this.bg = null;
    const fast = veh.speed > 24, R = (this.R = (this.R || 260) + ((fast ? 620 : 260) - (this.R || 260)) * 0.05), k = w / 2 / R, cy = h * 0.64, sn = Math.sin(veh.psi), cs = Math.cos(veh.psi), X = (x, s) => w / 2 + ((x - veh.x) * cs - (s - veh.s) * sn) * k, Y = (x, s) => cy - ((x - veh.x) * sn + (s - veh.s) * cs) * k;
    if (!this.list || now - this.t > 500) { this.t = now; const S = new Set(), tmp = []; for (let i = -R * 1.5; i <= R * 1.5; i += 140) for (let j = -R * 1.5; j <= R * 1.5; j += 140) for (const e of N.near(veh.x + i, veh.s + j, tmp)) S.add(e); this.list = [...S].map((i) => N.edges[i]); this.list.sort((a, b) => b.cls - a.cls); }
    g.fillStyle = '#1b2230'; g.fillRect(0, 0, w, h); g.lineJoin = g.lineCap = 'round'; const line = (e) => { g.moveTo(X(e.X[0], e.S[0]), Y(e.X[0], e.S[0])); for (let i = 1; i < e.n; i++) g.lineTo(X(e.X[i], e.S[i]), Y(e.X[i], e.S[i])); };
    for (const [lo, hi, col, lw] of [[5, 9, '#4a5568', 2], [2, 5, '#8a95a8', 3], [0, 2, '#4f97ff', 4.5]]) { g.beginPath(); for (const e of this.list) if (e.cls >= lo && e.cls < hi) line(e); g.strokeStyle = col; g.lineWidth = lw * dpr * 0.8; g.stroke(); }
    g.beginPath(); for (let i = 0; i < C.trams.tr.length; i++) { const T = C.trams.tr[i]; let on = false; for (let q = 0; q < T.n; q += 4) { if (Math.abs(T.X[q] - veh.x) > R * 1.6 || Math.abs(T.S[q] - veh.s) > R * 1.6) { on = false; continue; } const a = X(T.X[q], T.S[q]), b = Y(T.X[q], T.S[q]); if (on) g.lineTo(a, b); else g.moveTo(a, b); on = true; } } g.strokeStyle = 'rgba(214,60,54,0.75)'; g.lineWidth = 1.2 * dpr; g.stroke();
    if (route) { g.beginPath(); for (let i = from; i < Math.min(route.length, from + 40); i++) line(route[i].e); g.strokeStyle = '#3ee07f'; g.lineWidth = 3.6 * dpr; g.stroke(); }
    for (const T of C.tiles.values()) for (let i = 0; i < T.pumps.length; i += 9) { const a = X(T.pumps[i], T.pumps[i + 1]), b = Y(T.pumps[i], T.pumps[i + 1]); if (a < 0 || b < 0 || a > w || b > h) continue; g.beginPath(); g.arc(a, b, 3.2 * dpr, 0, 7); g.fillStyle = '#ff7a1a'; g.fill(); }
    const dot = (x, s, r, c) => { const a = X(x, s), b = Y(x, s); if (a < 0 || b < 0 || a > w || b > h) return; g.beginPath(); g.arc(a, b, r * dpr, 0, 7); g.fillStyle = c; g.fill(); }; for (const T of C.trams.near) dot(T.sec[1].x, T.sec[1].s, 3, '#e8473f'); const bl = (performance.now() / 250 | 0) % 2; for (const c of C.cops.l) dot(c.x, c.s, 3.6, bl ? '#3b7bff' : '#ffffff'); for (const c of C.cars) if (c.kind === 'police') dot(c.x, c.s, 2.8, '#3b7bff');
    if (target) { let a = X(target.x, target.s), b = Y(target.x, target.s); const m = 8 * dpr; a = Math.max(m, Math.min(w - m, a)); b = Math.max(m, Math.min(h - m, b)); g.beginPath(); g.arc(a, b, 4.6 * dpr, 0, 7); g.fillStyle = '#ffd60a'; g.fill(); g.lineWidth = 1.4 * dpr; g.strokeStyle = '#000'; g.stroke(); }
    const r = 6 * dpr; g.save(); g.translate(w / 2, cy); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.75, r * 0.8); g.lineTo(0, r * 0.35); g.lineTo(-r * 0.75, r * 0.8); g.closePath(); g.fillStyle = '#ffd60a'; g.fill(); g.lineWidth = 1.2 * dpr; g.strokeStyle = '#000'; g.stroke(); g.restore();
  }

  _layout() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(this.c.clientWidth * dpr), h = Math.round(this.c.clientHeight * dpr);
    if (!w || !h) return false;
    if (this.bg && w === this.c.width && h === this.c.height) return true;
    this.c.width = w; this.c.height = h;
    const P = this.path; let x0 = 1e9, x1 = -1e9, s0 = 1e9, s1 = -1e9;
    for (let i = 0; i < P.n; i++) { x0 = Math.min(x0, P.X[i]); x1 = Math.max(x1, P.X[i]); s0 = Math.min(s0, P.S[i]); s1 = Math.max(s1, P.S[i]); }
    const pad = 7 * dpr, k = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (s1 - s0));
    const ox = (w - (x1 - x0) * k) / 2, oy = (h - (s1 - s0) * k) / 2;
    // north up: s grows upwards on the screen
    this.map = (x, s) => [ox + (x - x0) * k, h - oy - (s - s0) * k]; this.k = k; this.dpr = dpr;
    const bg = this.bg = document.createElement('canvas'); bg.width = w; bg.height = h; const g = bg.getContext('2d');
    g.lineJoin = 'round'; g.lineCap = 'round';
    const trace = () => { g.beginPath(); for (let i = 0; i <= P.n; i++) { const j = i % P.n, [a, b] = this.map(P.X[j], P.S[j]); i ? g.lineTo(a, b) : g.moveTo(a, b); } };
    trace(); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 6 * dpr; g.stroke();
    trace(); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2.6 * dpr; g.stroke();
    // start / finish line
    const [a, b] = this.map(P.X[0], P.S[0]); g.fillStyle = '#ffd60a'; g.fillRect(a - 3 * dpr, b - 3 * dpr, 6 * dpr, 6 * dpr);
    return true;
  }

  draw(player, npcs, ghost) {
    if (!this.path || !this._layout()) return;
    const g = this.ctx, d = this.dpr; g.clearRect(0, 0, this.c.width, this.c.height); g.drawImage(this.bg, 0, 0);
    for (const n of npcs) { const [a, b] = this.map(n.x, n.s); g.beginPath(); g.arc(a, b, 2.8 * d, 0, 7); g.fillStyle = '#e8ecf2'; g.fill(); g.lineWidth = 1 * d; g.strokeStyle = '#000'; g.stroke(); }
    if (ghost) { const [a, b] = this.map(ghost.x, ghost.s); g.beginPath(); g.arc(a, b, 3.4 * d, 0, 7); g.lineWidth = 1.6 * d; g.strokeStyle = '#7fd4ff'; g.stroke(); }
    // player: an arrow pointing where the car points (psi 0 = +s = up on the map)
    const [a, b] = this.map(player.x, player.s), h = player.psi, r = 5.5 * d;
    g.save(); g.translate(a, b); g.rotate(h); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.75, r * 0.8); g.lineTo(0, r * 0.35); g.lineTo(-r * 0.75, r * 0.8); g.closePath();
    g.fillStyle = '#ffd60a'; g.fill(); g.lineWidth = 1.2 * d; g.strokeStyle = '#000'; g.stroke(); g.restore();
  }

}
