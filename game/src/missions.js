// Three courier sorties over the Ember Isles. Each is a chain of objectives
// — rings to thread, crates to drop, a strip to land on — scored on accuracy,
// smoothness and the fuel you bring home.

import { G, plane, say, clamp } from './state.js';
import { RUNWAY, runwayPoint } from './world.js';

const ring = (x, y, z, r = 34) => ({ kind: 'ring', x, y, z, r });
const drop = (x, z, name) => ({ kind: 'drop', x, y: 0, z, r: 90, name });
const land = (name = 'Port Aurelia strip') => ({ kind: 'land', x: RUNWAY.x, y: RUNWAY.elev, z: RUNWAY.z, r: 60, name });

export const MISSIONS = [
  {
    id: 'rings', title: 'The Lantern Run', tag: 'RING COURSE · 8 GATES',
    brief: 'Thread eight courier rings from Port Aurelia to Lantern Isle before the light goes. Clean centres pay double; a wingtip through the edge still counts, barely.',
    start: { x: -500, y: 190, z: -1500, heading: 0.25, speed: 56 },
    objectives: [
      ring(-330, 185, -950), ring(-60, 230, -520), ring(320, 200, -140), ring(700, 260, 160),
      ring(1080, 215, 470), ring(1420, 290, 760), ring(1700, 240, 1080), ring(1900, 300, 1420, 40),
      land(),
    ],
    par: 420,
  },
  {
    id: 'cargo', title: 'Supplies for the Cays', tag: 'CARGO DROPS · 3 VILLAGES',
    brief: 'Three villages are waiting on tonight\'s crates — medicine, lamp oil, and somebody\'s birthday cake. Line up into the wind, mind your height, and let go with SPACE.',
    start: { x: -420, y: 230, z: -1400, heading: 0.9, speed: 54 },
    objectives: [
      drop(1420, -980, 'Salt Cay'), ring(900, 260, -200), drop(1650, 980, 'Lantern Isle'),
      ring(200, 320, 1700), drop(-1500, -1150, 'the Twins'), land(),
    ],
    par: 600,
  },
  {
    id: 'storm', title: 'Last Light to Cinder', tag: 'TAKEOFF · VOLCANO · DUSK LANDING',
    brief: 'Roll from the grass strip, climb over Mount Cinder\'s crater while the sun is still on it, then bring her home and grease the landing in the crosswind.',
    start: 'runway',
    objectives: [
      { kind: 'takeoff', x: RUNWAY.x, y: 60, z: RUNWAY.z + 500, r: 200, name: 'climb out' },
      ring(-900, 340, 300, 42), ring(-1500, 480, 1000, 42), ring(-1900, 560, 1500, 48),
      ring(-1200, 380, 600, 42), land(),
    ],
    par: 540,
  },
];

export function startMission(m) {
  G.mission = m; G.objective = 0; G.score = 0; G.log = []; G.cargo = [];
  G.ringsHit = m.objectives.map(() => false);
  G.sortieTime = 0; G.result = null; G.screen = 'flying'; G.view = 'chase';
  Object.assign(plane, { pitch: 0, bank: 0, fuel: 100, damage: 0, flaps: 0, stalled: false, vspeed: 0 });
  if (m.start === 'runway') {
    const [x, , z] = runwayPoint(-190, 0);
    Object.assign(plane, { x, z, y: RUNWAY.elev + 2.2, heading: RUNWAY.heading, speed: 0, throttle: 0, onGround: true });
    say('Brakes off. Full throttle with W, rotate at 55 knots.');
  } else {
    Object.assign(plane, { ...m.start, throttle: 0.72, onGround: false });
    say(m.title + ' — follow the amber marker.');
  }
}

export const currentObjective = () => G.mission?.objectives[G.objective] ?? null;

export function objectiveLabel(o) {
  if (!o) return '';
  const n = G.objective + 1, total = G.mission.objectives.length;
  const what = o.kind === 'ring' ? 'Thread the ring' : o.kind === 'drop' ? 'Crate for ' + o.name
    : o.kind === 'takeoff' ? 'Take off and climb out' : 'Land · ' + o.name;
  return `${what}  ·  ${n}/${total}`;
}

function award(text, points) {
  G.score += points;
  G.log.push({ text, points });
  say(`${text}  +${points}`);
}

export function updateObjectives(dt) {
  const o = currentObjective();
  if (!o) return;
  const dx = plane.x - o.x, dz = plane.z - o.z, dy = plane.y - o.y;
  const dist = Math.hypot(dx, dz);
  if (o.kind === 'ring') {
    const d3 = Math.hypot(dx, dy, dz);
    if (d3 < o.r) {
      const centred = 1 - d3 / o.r;
      G.ringsHit[G.objective] = true;
      award(centred > 0.65 ? 'Ring dead centre' : centred > 0.3 ? 'Ring, clean' : 'Ring, wingtip and all',
        Math.round(120 + centred * 280));
      G.objective++;
    }
  } else if (o.kind === 'takeoff') {
    if (!plane.onGround && plane.y > 90) { award('Airborne off the grass', 200); G.objective++; }
  } else if (o.kind === 'land') {
    if (plane.onGround && plane.speed < 4 && dist < 320) {
      const fuelBonus = Math.round(plane.fuel * 3);
      const hullBonus = Math.round((100 - plane.damage) * 2);
      const timeBonus = Math.max(0, Math.round((G.mission.par - G.sortieTime) * 1.2));
      if (fuelBonus) G.log.push({ text: 'Fuel brought home', points: fuelBonus });
      if (hullBonus) G.log.push({ text: 'Airframe intact', points: hullBonus });
      if (timeBonus) G.log.push({ text: 'Beat the fading light', points: timeBonus });
      G.score += fuelBonus + hullBonus + timeBonus;
      G.objective++; finishSortie('complete');
    }
  }
  // Crates fall with the aircraft's momentum and the wind, then judge themselves.
  for (const c of G.cargo) {
    if (c.landed) continue;
    c.vy -= 9.8 * dt * (c.vy < -14 ? 0.12 : 1); // parachute opens
    c.x += (c.vx + Math.sin(G.wind.from + Math.PI) * G.wind.speed * 0.6) * dt;
    c.z += (c.vz + Math.cos(G.wind.from + Math.PI) * G.wind.speed * 0.6) * dt;
    c.y += c.vy * dt; c.vx *= (1 - dt * 0.55); c.vz *= (1 - dt * 0.55);
    if (c.y <= c.ground + 1) {
      c.landed = true; c.y = c.ground + 1;
      const t = currentObjective();
      if (t?.kind === 'drop') {
        const miss = Math.hypot(c.x - t.x, c.z - t.z);
        if (miss < 240) {
          award(miss < 45 ? 'Crate on the village green' : miss < 120 ? 'Crate delivered' : 'Crate in the shallows, retrievable',
            Math.round(clamp(520 - miss * 1.7, 90, 520)));
          G.objective++;
        } else say('That crate is fish food. You carry a spare — go around.');
      }
    }
  }
}

export function dropCrate(groundAt) {
  const o = currentObjective();
  if (o?.kind !== 'drop' || plane.onGround) return;
  G.cargo.push({
    x: plane.x, y: plane.y - 3, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed, vz: Math.cos(plane.heading) * plane.speed,
    vy: plane.vspeed, landed: false, ground: 0, groundAt,
  });
  const c = G.cargo[G.cargo.length - 1];
  c.ground = Math.max(0, groundAt(c.x, c.z));
  say('Crate away.', 1.4);
}

export function finishSortie(result) {
  G.result = result;
  G.screen = 'debrief';
}
export function grade(score) {
  return score > 2600 ? 'S' : score > 2000 ? 'A' : score > 1400 ? 'B' : score > 800 ? 'C' : 'D';
}
