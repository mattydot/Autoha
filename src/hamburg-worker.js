// builds Hamburg's tiles off the main thread (see hamburg-build.js)
import { Net, inflate, decode, buildTile, buffers, quarter, lump } from './hamburg-build.js';
let net = null, head = null, low = false, avg = {}, line = Promise.resolve();
onmessage = (ev) => { line = line.then(() => work(ev)); };   // one after the other: the road network first
async function work(ev) {
  const m = ev.data;
  if (m.glob) { head = m.head; low = m.low; avg = m.avg || {}; net = new Net(head, await inflate(m.glob)); if (m.water) net.setWater(await inflate(m.water), head.x0, head.s0, head.nx * head.tile / 10); postMessage({ ready: true }); return; }
  if (m.low !== undefined && m.key === undefined) { low = m.low; return; }
  try { const a = decode(await inflate(m.bytes), m.n), R = buildTile(net, a, m.x0, m.s0, head.tile, low); for (const k in R) for (const q of Array.isArray(R[k]) ? R[k] : [R[k]]) if (q && q.p && q.i) q.b = sphere(q.p); quarter(R, m.x0, m.s0, head.tile); lump(R, avg); if (R.lump) R.lump.b = sphere(R.lump.p); postMessage({ key: m.key, R }, buffers(R)); }
  catch (e) { postMessage({ key: m.key, err: String(e && e.stack || e) }); }
}
// the ball round a piece, so the game does not have to work it out
function sphere(p) { let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; } const x = (a + d) / 2, y = (b + e) / 2, z = (c + f) / 2; let r = 0; for (let i = 0; i < p.length; i += 3) { const q = (p[i] - x) ** 2 + (p[i + 1] - y) ** 2 + (p[i + 2] - z) ** 2; if (q > r) r = q; } return [x, y, z, Math.sqrt(r)]; }
