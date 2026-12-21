// Time-trial ghost: the best lap on a circuit is recorded (position and heading every 0.1 s) and kept on
// the device, then driven by a see-through copy of the car on the next laps. It also gives the live gap
// to the best lap: how much earlier or later the ghost passed the point where the player is now.
import * as THREE from 'three';
const KEY = 'autobahn-rush-ghost-', STEP = 0.1;
const GHOST_MAT = new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.32, depthWrite: false });

export class Ghost {
  constructor(group, factory) { this.group = group; this.factory = factory; this.mesh = null; this.best = null; this.rec = null; this.t = 0; this.on = false; this.i = 0; }

  /** a new session on a circuit (solo only): load the saved best lap */
  begin(trackId, on, challenge = null) {
    this.trackId = trackId; this.on = on; this.rec = null; this.t = 0; this.i = 0; this.best = null; this.challenge = challenge;
    if (on && challenge) this.best = challenge;   // a friend's lap from a ghost code: raced, never overwritten
    else if (on) { try { const d = JSON.parse(localStorage.getItem(KEY + trackId) || 'null'); if (d && d.p && d.p.length > 30) this.best = d; } catch { /* none saved */ } }
    this._mesh();
  }

  _mesh() {
    const want = this.on && this.best ? this.best.car : null;
    if (this.mesh && this.mesh.userData.car === want) { this.mesh.visible = false; return; }
    if (this.mesh) { this.group.remove(this.mesh); this.mesh = null; }
    if (!want) return;
    let m; try { m = this.factory.create(want); } catch { return; }
    m.traverse((o) => { if (o.isMesh) { o.material = GHOST_MAT; o.castShadow = false; o.receiveShadow = false; } });
    m.userData.car = want; m.rotation.order = 'YXZ'; m.visible = false; this.mesh = m; this.group.add(m);
  }

  /** the clock started on a new lap */
  lapStart() { if (!this.on) return; this.rec = []; this.t = 0; this.i = 0; this._acc = STEP; }

  /** a lap was completed; keep it if it is the best so far */
  lapDone(time, carId) {
    if (!this.on || !this.rec || this.rec.length < 30) return;
    let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY + this.trackId) || 'null'); } catch { /* none */ }
    const mine = this.challenge ? saved : this.best;
    if (!mine || time < mine.time) {
      const lap = { time, car: carId, p: this.rec };
      try { localStorage.setItem(KEY + this.trackId, JSON.stringify(lap)); } catch { /* storage full: keep it for this session */ }
      if (!this.challenge) { this.best = lap; this._mesh(); }
    }
  }

  update(dt, veh, heightAt) {
    if (!this.on || !this.rec) { if (this.mesh) this.mesh.visible = false; return; }
    this.t += dt; this._acc += dt;
    if (this._acc >= STEP) { this._acc -= STEP; this.rec.push(Math.round(veh.x * 10) / 10, Math.round(veh.s * 10) / 10, Math.round(veh.psi * 1000) / 1000); }
    const b = this.best; if (!b || !this.mesh) return;
    const p = b.p, n = p.length / 3, f = this.t / (b.step || STEP), i = Math.floor(f);
    if (i >= n - 1) { this.mesh.visible = false; this.pos = null; return; }
    const u = f - i, a = i * 3, c = a + 3;
    let dpsi = p[c + 2] - p[a + 2]; dpsi -= Math.round(dpsi / (2 * Math.PI)) * 2 * Math.PI;
    const x = p[a] + (p[c] - p[a]) * u, s = p[a + 1] + (p[c + 1] - p[a + 1]) * u, psi = p[a + 2] + dpsi * u;
    // fade out when the player's car is right on top of it, so it never blocks the view
    const near = Math.hypot(x - veh.x, s - veh.s);
    this.mesh.visible = near > 3 && !(this.hideBehind && s < veh.s && veh.s - s < this.hideBehind); this.mesh.position.set(x, heightAt(x, s), -s); this.mesh.rotation.set(0, -psi, 0);   // (drag: hidden while it is right behind, between the chase camera and the car)
    this.pos = { x, s };
  }

  /** seconds ahead (negative) or behind (positive) the best lap, at the player's position; null if unknown */
  delta(veh) {
    const b = this.best; if (!this.on || !b || !this.rec || this.t < 1) return null;
    const p = b.p, n = p.length / 3;
    // the ghost sample nearest the player, searched forward from the last match
    let bi = this.i, bd = 1e18;
    const look = Math.round(80 * STEP / (b.step || STEP));
    for (let k = Math.max(0, this.i - 5); k < Math.min(n, this.i + look); k++) { const d = (p[k * 3] - veh.x) ** 2 + (p[k * 3 + 1] - veh.s) ** 2; if (d < bd) { bd = d; bi = k; } }
    if (bd > 30 * 30) return null;
    this.i = bi; return this.t - bi * (b.step || STEP);
  }

  /** the saved best lap on a circuit (for a ghost code), or null */
  static saved(trackId) { try { const d = JSON.parse(localStorage.getItem(KEY + trackId) || 'null'); return d && d.p && d.p.length > 30 ? d : null; } catch { return null; } }

  hide() { if (this.mesh) this.mesh.visible = false; this.rec = null; }
}
