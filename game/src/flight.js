// The flight model: throttle and drag set the speed, bank turns the aircraft,
// pitch trades speed for height, and the wing stalls if you ask too much of it.
// Forgiving on purpose — this is a courier at sunset, not a checkride — but
// throttle and turn discipline still decide whether the landing is greased.

import { G, plane, say, clamp, wrapAngle } from './state.js';
import { terrainHeight, onRunway, RUNWAY, runwayLocal } from './world.js';
import { finishSortie, currentObjective } from './missions.js';

export const STALL = 24; // m/s, clean

export function updateFlight(dt) {
  const k = G.keys;
  const p = plane;
  // Throttle: W/S nudge it, Shift/Ctrl slam it, the mouse wheel trims it.
  if (k.KeyW) p.throttle += dt * 0.55;
  if (k.KeyS) p.throttle -= dt * 0.55;
  if (k.ShiftLeft) p.throttle = 1;
  if (k.ControlLeft) p.throttle = 0;
  p.throttle = clamp(p.throttle, 0, 1);
  if (p.fuel <= 0) { p.throttle = 0; }

  // Controls: arrows or A/D + ↑/↓, or hold the mouse and point where to go.
  let rollIn = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0);
  let pitchIn = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0); // stick back = nose up
  if (G.mouse.steer) {
    rollIn += clamp(G.mouse.x * 2.2, -1, 1);
    pitchIn += clamp(G.mouse.y * 1.8, -1, 1);
  }
  const authority = clamp(p.speed / 40, 0.25, 1.15); // controls go soft when slow
  if (!p.onGround) {
    p.bank += rollIn * 1.9 * authority * dt;
    p.bank -= p.bank * dt * (rollIn ? 0.25 : 1.1);   // she wants to sit level
    p.bank = clamp(p.bank, -1.15, 1.15);
    p.pitch += pitchIn * 0.85 * authority * dt;
    p.pitch -= (p.pitch - (p.stalled ? -0.22 : 0.02)) * dt * (pitchIn ? 0.15 : 0.8);
    p.pitch = clamp(p.pitch, -0.62, 0.55);
  } else {
    p.bank *= (1 - dt * 6);
    p.heading += rollIn * dt * clamp(p.speed / 22, 0, 1) * 0.5; // nosewheel steering
    p.pitch = clamp(p.pitch + pitchIn * dt * 0.7, -0.04, 0.24);
  }

  // Energy: engine pushes, drag and climb take it back, flaps add drag and lift.
  const thrust = p.throttle * 13.5 * (p.fuel > 0 ? 1 : 0);
  const drag = 0.0038 * p.speed * p.speed + p.flaps * 2.6 + Math.abs(p.bank) * 1.4;
  const gravity = p.onGround ? 0 : 9.8 * Math.sin(p.pitch);
  p.speed += (thrust - drag - gravity) * dt;
  if (p.onGround) p.speed -= p.speed * dt * (k.KeyB ? 1.6 : 0.12); // B for brakes
  p.speed = clamp(p.speed, 0, 92);
  p.fuel = Math.max(0, p.fuel - dt * (0.10 + p.throttle * 0.30));
  if (p.fuel < 12 && p.fuel > 0 && (G.time * 2 | 0) % 20 === 0) say('Fuel is getting personal. Head home.', 1.6);

  const stallSpeed = STALL - p.flaps * 4 + Math.abs(p.bank) * 7;
  p.stalled = !p.onGround && p.speed < stallSpeed;
  p.g = p.onGround ? 1 : 1 / Math.max(0.35, Math.cos(p.bank)) + (pitchIn > 0 ? 0.4 : 0);

  if (p.onGround) {
    const liftOff = p.speed > STALL + 4 - p.flaps * 4 && p.pitch > 0.07;
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    p.y = Math.max(terrainHeight(p.x, p.z), 0) + 2.2;
    p.vspeed = 0;
    if (liftOff) { p.onGround = false; p.y += 1.5; say('She flies. Gear\'s fixed, worries aren\'t.', 2); }
    if (!onRunway(p.x, p.z) && p.speed > 26) { p.damage += dt * 9; G.shake = Math.max(G.shake, 0.5); }
  } else {
    // Coordinated turn, wind drift, and a sink rate when the wing gives up.
    p.heading = wrapAngle(p.heading + (9.8 * Math.tan(p.bank) / Math.max(18, p.speed)) * dt);
    const windX = Math.sin(G.wind.from + Math.PI) * G.wind.speed;
    const windZ = Math.cos(G.wind.from + Math.PI) * G.wind.speed;
    const sink = p.stalled ? (stallSpeed - p.speed) * 0.9 + 4 : 0;
    p.vspeed = p.speed * Math.sin(p.pitch) - sink + p.flaps * 1.2;
    const groundSpeed = p.speed * Math.cos(p.pitch);
    p.x += (Math.sin(p.heading) * groundSpeed + windX) * dt;
    p.z += (Math.cos(p.heading) * groundSpeed + windZ) * dt;
    p.y += p.vspeed * dt;
    if (p.stalled) G.shake = Math.max(G.shake, 0.35);
    touchGround();
  }
  p.x = clamp(p.x, -4200, 4200); p.z = clamp(p.z, -4200, 4200); p.y = Math.min(p.y, 1400);
  G.shake = Math.max(0, G.shake - dt * 2.2);
}

function touchGround() {
  const p = plane;
  const ground = terrainHeight(p.x, p.z);
  const surface = Math.max(ground, 0);
  if (p.y > surface + 2.2) return;
  const sink = -p.vspeed;
  const aligned = Math.abs(wrapAngle(p.heading - RUNWAY.heading)) < 0.35
    || Math.abs(wrapAngle(p.heading - RUNWAY.heading - Math.PI)) < 0.35;
  if (ground <= 0.5 && !onRunway(p.x, p.z)) {
    // Floats earn their keep: a gentle ditching is a story, a steep one isn't.
    if (sink < 4.5 && Math.abs(p.bank) < 0.3) {
      p.y = 2.2; p.onGround = true; p.speed *= 0.55;
      say('Down on the floats. Throttle up and take off again, or call it a day.');
    } else crash('The sea objected to that arrival.');
    return;
  }
  if (onRunway(p.x, p.z) && aligned && Math.abs(p.bank) < 0.32) {
    p.y = RUNWAY.elev + 2.2; p.onGround = true; p.pitch = Math.min(p.pitch, 0.05);
    if (sink < 2.2) { G.score += 350; G.log.push({ text: 'Landing greased on', points: 350 }); say('Greased it. The gulls applaud.  +350'); }
    else if (sink < 5) { G.score += 160; G.log.push({ text: 'Landing, firm but honest', points: 160 }); say('Firm arrival, everything still attached.  +160'); G.shake = 0.8; }
    else if (sink < 8) { p.damage += 34; G.shake = 1.4; say('That was an arrival, technically. Check the floats.'); }
    else crash('The strip was right there; the descent rate was not.');
    const r = runwayLocal(p.x, p.z);
    if (currentObjective()?.kind === 'land' && Math.abs(r.across) < 7 && sink < 5) {
      G.score += 120; G.log.push({ text: 'On the centreline', points: 120 });
    }
    return;
  }
  if (sink < 3.5 && ground < 40 && Math.abs(p.bank) < 0.25) {
    p.y = surface + 2.2; p.onGround = true; p.damage += 12; G.shake = 1;
    say('A meadow is not a runway, but tonight it will do.');
  } else crash('The island rose up to meet you.');
}

function crash(why) {
  plane.damage = 100; plane.speed = 0; G.shake = 2;
  G.log.push({ text: why, points: 0 });
  finishSortie('crashed');
}

export function toggleFlaps() {
  plane.flaps = plane.flaps ? 0 : 1;
  say(plane.flaps ? 'Flaps down — slower, draggier, kinder.' : 'Flaps up.', 1.6);
}
