// Track map in the HUD: the circuit outline, the rivals as dots, the player as a yellow arrow and the
// best-lap ghost as a hollow ring. The outline is drawn once into an offscreen canvas, so a frame only
// copies it and draws a few dots.
export class MiniMap {
  constructor(canvas) { this.c = canvas; this.ctx = canvas.getContext('2d'); this.bg = null; this.path = null; this.size = 0; }

  setTrack(path) { this.path = path; this.bg = null; }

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
