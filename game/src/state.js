// One mutable game state, shared by every module. Screens: title, briefing,
// flying, paused, debrief. The aircraft state is plain numbers in metres,
// radians and metres per second; the HUD converts to knots and feet.

export const G = {
  screen: 'title',
  time: 0,            // seconds since boot, drives water and propellers
  sortieTime: 0,
  view: 'chase',      // chase | cockpit
  mission: null,
  objective: 0,
  score: 0,
  log: [],            // debrief lines, {text, points}
  message: '', messageUntil: 0,
  wind: { from: 4.2, speed: 6 }, // radians, m/s — a westerly sea breeze
  shake: 0,
  cargo: [],          // falling crates
  ringsHit: [],
  result: null,       // 'complete' | 'crashed' | 'ditched'
  keys: {},
  mouse: { x: 0, y: 0, down: false, steer: false },
  muted: false,
  shot: null,         // ?shot= states for screenshots
};

export const plane = {
  x: 0, y: 220, z: -1200,
  heading: 0, pitch: 0, bank: 0,
  speed: 52, throttle: 0.72,
  vspeed: 0, fuel: 100, damage: 0,
  flaps: 0, onGround: false, stalled: false, g: 1,
};

export function say(text, seconds = 3.2) {
  G.message = text;
  G.messageUntil = G.time + seconds;
}
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
