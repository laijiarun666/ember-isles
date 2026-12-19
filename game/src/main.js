// Ember Isles — a sunset seaplane courier.
// You fly the last runs of the day over a low-poly archipelago: rings to
// thread, crates for the villages, and a grass strip to come home to before
// the light goes. This module is the loop and the controls; the world, the
// flight model, the renderer and the instruments each live in their own file.

import { G, plane, clamp, say } from './state.js';
import { terrainHeight, runwayPoint, RUNWAY } from './world.js';
import { MISSIONS, startMission, updateObjectives, dropCrate } from './missions.js';
import { updateFlight, toggleFlaps } from './flight.js';
import { makeCamera, drawSky, drawWorld, setSize } from './render3d.js';
import { drawAircraft, drawCockpit } from './aircraft.js';
import { drawHUD } from './hud.js';
import { drawTitle, drawDebrief, drawPaused, hotspots } from './screens.js';
import { startAudio, updateAudio, chime } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W; canvas.height = H;
  setSize(W, H);
}
window.addEventListener('resize', resize);
resize();

// The title screen flies itself: a lazy circuit of Aurelia at last light.
function titleAutopilot(dt) {
  const t = G.time * 0.045 + 0.6;
  plane.x = Math.sin(t) * 1350 + 200;
  plane.z = Math.cos(t) * 1350 - 100;
  plane.heading = t + Math.PI / 2 + 0.32;
  plane.y = 300 + Math.sin(G.time * 0.16) * 36;
  plane.bank = 0.10; plane.pitch = 0.02; plane.speed = 56; plane.throttle = 0.7;
  plane.vspeed = 0; plane.onGround = false; plane.stalled = false;
}

let lastObjective = 0;
function step(dt) {
  G.time += dt;
  if (G.screen === 'title') titleAutopilot(dt);
  else if (G.screen === 'flying') {
    G.sortieTime += dt;
    updateFlight(dt);
    updateObjectives(dt);
    if (G.objective !== lastObjective) { lastObjective = G.objective; chime(true); }
  }
  updateAudio();
}

function render() {
  const cam = makeCamera();
  drawSky(ctx, cam);
  drawWorld(ctx, cam);
  if (G.screen === 'title') { drawTitle(ctx, W, H); return; }
  if (G.view === 'cockpit' && G.screen !== 'debrief') drawCockpit(ctx, W, H);
  else drawAircraft(ctx, W, H);
  if (G.screen === 'flying' || G.screen === 'paused') drawHUD(ctx, W, H, cam);
  if (G.screen === 'paused') drawPaused(ctx, W, H);
  if (G.screen === 'debrief') drawDebrief(ctx, W, H);
  // A breath of vignette, so the sunset feels photographed rather than drawn.
  const v = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.42, W / 2, H * 0.52, H * 1.02);
  v.addColorStop(0, 'rgba(16,12,34,0)'); v.addColorStop(1, 'rgba(16,12,34,0.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!G.shot) step(dt);
  render();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- controls
window.addEventListener('keydown', (e) => {
  G.keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  startAudio();
  if (G.screen === 'flying') {
    if (e.code === 'KeyF') toggleFlaps();
    if (e.code === 'Space') dropCrate(terrainHeight);
    if (e.code === 'KeyC') { G.view = G.view === 'chase' ? 'cockpit' : 'chase'; say(G.view === 'cockpit' ? 'In the office.' : 'Out on the wing.', 1.2); }
    if (e.code === 'Escape' || e.code === 'KeyP') G.screen = 'paused';
    if (e.code === 'KeyM') G.muted = !G.muted;
  } else if (G.screen === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) G.screen = 'flying';
  else if (G.screen === 'title' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) startMission(MISSIONS[+e.code.slice(-1) - 1]);
  else if (G.screen === 'debrief') {
    if (e.code === 'Enter') { G.screen = 'title'; G.mission = null; }
    if (e.code === 'KeyR' && G.mission) startMission(G.mission);
  }
});
window.addEventListener('keyup', (e) => { G.keys[e.code] = false; });
canvas.addEventListener('mousemove', (e) => {
  G.mouse.px = e.clientX; G.mouse.py = e.clientY;
  G.mouse.x = clamp((e.clientX / W - 0.5) * 2, -1, 1);
  G.mouse.y = clamp((e.clientY / H - 0.46) * 2, -1, 1);
});
canvas.addEventListener('mousedown', (e) => {
  startAudio();
  G.mouse.px = e.clientX; G.mouse.py = e.clientY;
  if (G.screen === 'flying') { G.mouse.steer = true; return; }
  for (const h of hotspots) {
    if (e.clientX >= h.x && e.clientX <= h.x + h.w && e.clientY >= h.y && e.clientY <= h.y + h.h) {
      if (h.mission) { startMission(h.mission); lastObjective = 0; }
      else if (h.action === 'title') { G.screen = 'title'; G.mission = null; }
      break;
    }
  }
});
window.addEventListener('mouseup', () => { G.mouse.steer = false; });
canvas.addEventListener('wheel', (e) => {
  if (G.screen === 'flying') plane.throttle = clamp(plane.throttle - Math.sign(e.deltaY) * 0.07, 0, 1);
}, { passive: true });

// ------------------------------------------------------- screenshot states
// ?shot=cover|cockpit|cargo|title|debrief puts the real game in a real moment
// of a real sortie and holds it still, so screenshots are renders, not art.
function setupShot(name) {
  G.shot = name; G.time = 41.7;
  const put = (o) => Object.assign(plane, { flaps: 0, damage: 0, stalled: false, onGround: false, ...o });
  if (name === 'title') { G.screen = 'title'; G.time = 8.2; titleAutopilot(0); return; }
  if (name === 'cockpit') {
    startMission(MISSIONS[2]);
    G.objective = 5; G.score = 1840; G.sortieTime = 386; G.view = 'cockpit';
    const [x, , z] = runwayPoint(-820, 14);
    put({ x, z, y: 58, heading: RUNWAY.heading + 0.045, pitch: -0.045, bank: 0.07, speed: 35, throttle: 0.34, vspeed: -3.4, fuel: 61, flaps: 1 });
    say('Final for Aurelia. Flaps down, watch the crosswind.', 99);
    return;
  }
  if (name === 'cargo') {
    startMission(MISSIONS[1]);
    G.objective = 2; G.score = 1260; G.sortieTime = 244;
    put({ x: 1020, z: 400, y: 205, heading: 0.80, pitch: 0.0, bank: 0.30, speed: 50, throttle: 0.66, vspeed: 1.2, fuel: 78 });
    G.cargo = [{ x: 1240, y: 150, z: 610, vx: 0, vz: 0, vy: -8, landed: false, ground: 10 }];
    say('Crate away for Lantern Isle.', 99);
    return;
  }
  if (name === 'debrief') {
    startMission(MISSIONS[0]);
    G.objective = 9; G.score = 2875; G.sortieTime = 402; G.result = 'complete'; G.screen = 'debrief';
    G.log = [
      { text: 'Ring dead centre', points: 398 }, { text: 'Ring, clean', points: 312 },
      { text: 'Ring dead centre', points: 386 }, { text: 'Ring, wingtip and all', points: 176 },
      { text: 'Ring dead centre', points: 402 }, { text: 'Ring, clean', points: 298 },
      { text: 'Landing greased on', points: 350 }, { text: 'On the centreline', points: 120 },
      { text: 'Fuel brought home', points: 183 }, { text: 'Airframe intact', points: 200 },
    ];
    const [x, , z] = runwayPoint(-40, 0);
    put({ x, z, y: RUNWAY.elev + 2.2, heading: RUNWAY.heading, pitch: 0, bank: 0, speed: 0, throttle: 0, vspeed: 0, fuel: 61, onGround: true });
    return;
  }
  // cover: banking toward the fourth ring with Aurelia and the sun ahead
  startMission(MISSIONS[0]);
  G.objective = 3; G.score = 1096; G.sortieTime = 158;
  put({ x: 962, z: -52, y: 246, heading: -0.88, pitch: 0.03, bank: 0.26, speed: 59, throttle: 0.80, vspeed: 2.6, fuel: 86 });
  say('Ring dead centre  +386', 99);
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(shot);
requestAnimationFrame(frame);
