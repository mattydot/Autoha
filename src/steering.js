// Steering input shaping. Phone buttons and keys are all-or-nothing, which at speed means a tap is a
// full yank of the wheel. This turns them into a wheel being wound in: a press starts with a small
// angle and builds up while held, more slowly the faster the car goes, and the wheel comes back to
// centre quickly when let go. A short tap is a small correction, holding it is a full turn.
// Tilt is analogue already and is only smoothed (sensor noise), so the phone stays a direct wheel.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * @param {{v:number}} st previous state ({ v: 0 } to start); a new object is returned
 * @param {number} raw input -1..1
 * @param {number} speed m/s
 * @param {number} dt s
 * @param {boolean} digital true for buttons / keys, false for tilt or a gamepad stick
 */
export function shapeSteer(st, raw, speed, dt, digital, k = 1) {   // k < 1: the button winds the wheel in more slowly
  let v = st.v;
  const kmh = speed * 3.6;
  if (!digital) {
    const k = 14 + 8 * clamp(1 - speed / 36, 0, 1);
    v += (raw - v) * Math.min(1, dt * k);
    return { v };
  }
  // how fast the wheel winds in while a button is held (full lock per second): quick in town,
  // calm at Autobahn speed so the car can be placed within a lane
  const up = clamp(4.4 - kmh * 0.012, 1.5, 4.4) * k;
  // a press starts with a little angle at once, so the car answers immediately
  const kick = clamp(0.24 - kmh * 0.0006, 0.08, 0.24);
  const back = 9;                       // and it comes back to centre quickly
  if (raw === 0 || Math.sign(raw) !== Math.sign(v) && v !== 0) {
    // released, or pressed the other way: return through centre first
    const d = back * dt; v = Math.abs(v) <= d ? (raw === 0 ? 0 : 0) : v - Math.sign(v) * d;
    if (raw !== 0 && v === 0) v = Math.sign(raw) * kick;
  } else {
    if (v === 0) v = Math.sign(raw) * kick;
    v = clamp(v + Math.sign(raw) * up * dt, -Math.abs(raw), Math.abs(raw));
  }
  return { v };
}
