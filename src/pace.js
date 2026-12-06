// Pace: the world goes by this much faster than the speedometer says. Everything moves PACE x vs metres
// along the road per second, and sideways too (player, traffic, police, debris), so the world is in
// effect drawn at 1/PACE scale around the cars. Speed numbers, top speeds and grip numbers stay as they are.
// (No imports here, so the vehicle model can still be tested in Node.)
export let PACE = 1.5;
// the race tracks and the Landstraße run at true scale (1), so real circuits give real lap times
export function setPace(p) { PACE = p; }
