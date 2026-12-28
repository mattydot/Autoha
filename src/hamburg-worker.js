// builds Hamburg's tiles off the main thread (see hamburg-build.js)
import { Net, inflate, decode, buildTile, buffers } from './hamburg-build.js';
let net = null, head = null, low = false, line = Promise.resolve();
onmessage = (ev) => { line = line.then(() => work(ev)); };   // one after the other: the road network first
async function work(ev) {
  const m = ev.data;
  if (m.glob) { head = m.head; low = m.low; net = new Net(head, await inflate(m.glob)); postMessage({ ready: true }); return; }
  if (m.low !== undefined && m.key === undefined) { low = m.low; return; }
  try { const a = decode(await inflate(m.bytes), m.n), R = buildTile(net, a, m.x0, m.s0, head.tile, low); postMessage({ key: m.key, R }, buffers(R)); }
  catch (e) { postMessage({ key: m.key, err: String(e && e.stack || e) }); }
}
