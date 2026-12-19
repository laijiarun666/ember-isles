// The Ember Isles themselves: a hand-placed archipelago of sunset islands,
// one grass strip, a harbour village, a lighthouse and the courier stops.
// Heights are analytic (gaussian peaks over a sea floor, plus ridged noise),
// so the whole world is a few numbers and never needs an asset file.

export const SEA = 0;
export const RUNWAY = { x: -420, z: -560, length: 460, width: 38, heading: 0.32, elev: 7 };

// x, z, radius, height, roughness — Aurelia, the volcano, the cays.
const PEAKS = [
  [0, 200, 760, 150, 1.0], [-520, 640, 420, 210, 1.2], [520, 760, 380, 130, 1.0],
  [180, -420, 560, 86, 0.8], [-700, -260, 380, 60, 0.7], [760, -140, 330, 96, 0.9],
  [-1900, 1500, 620, 330, 1.5], [-1900, 1500, 240, 120, 1.0], // Mount Cinder
  [1750, 1250, 520, 170, 1.1], [2150, 850, 300, 90, 0.9],   // Lantern Isle
  [1500, -1150, 430, 110, 1.0], [1900, -1500, 260, 60, 0.8], // Salt Cay
  [-1650, -950, 380, 80, 0.9], [-1250, -1450, 240, 46, 0.7], // the Twins
  [300, 2100, 460, 140, 1.1], [-350, 2500, 300, 70, 0.8],
  [2600, 200, 300, 70, 0.8], [-2700, 300, 340, 90, 0.9], [600, -2300, 380, 80, 0.9],
];

function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function valueNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(zf) + (a - b - c + d) * s(xf) * s(zf);
}
export function fbm(x, z) {
  return valueNoise(x, z) * 0.55 + valueNoise(x * 2.3, z * 2.3) * 0.28 + valueNoise(x * 5.1, z * 5.1) * 0.17;
}

export function terrainHeight(x, z) {
  let h = -26;
  for (const [px, pz, r, ph, rough] of PEAKS) {
    const dx = x - px, dz = z - pz, d2 = (dx * dx + dz * dz) / (r * r);
    if (d2 > 6) continue;
    const base = ph * Math.exp(-d2 * 1.35);
    const ridge = 1 + (fbm(x / 340 + px * 0.01, z / 340) - 0.5) * 0.85 * rough
      + (valueNoise(x / 90, z / 90) - 0.5) * 0.16 * rough;
    h += base * Math.max(0.35, ridge);
  }
  // Grade the grass strip flat, with a soft shoulder so it sits in the land.
  const rw = runwayLocal(x, z);
  const inside = Math.max(Math.abs(rw.along) - RUNWAY.length / 2, Math.abs(rw.across) - RUNWAY.width / 2);
  if (inside < 130) {
    const t = Math.min(1, Math.max(0, inside / 130));
    const s = t * t * (3 - 2 * t);
    h = RUNWAY.elev * (1 - s) + h * s;
  }
  return h;
}

// Coordinates in the runway's own frame: `along` runs down the strip.
export function runwayLocal(x, z) {
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  const s = Math.sin(RUNWAY.heading), c = Math.cos(RUNWAY.heading);
  return { along: dx * s + dz * c, across: dx * c - dz * s };
}
export function onRunway(x, z) {
  const r = runwayLocal(x, z);
  return Math.abs(r.along) <= RUNWAY.length / 2 && Math.abs(r.across) <= RUNWAY.width / 2;
}
export function runwayPoint(along, across, y = RUNWAY.elev) {
  const s = Math.sin(RUNWAY.heading), c = Math.cos(RUNWAY.heading);
  return [RUNWAY.x + along * s + across * c, y, RUNWAY.z + along * c - across * s];
}

export const PLACES = [
  { name: 'Port Aurelia', x: -260, z: -760 },
  { name: 'Mount Cinder', x: -1900, z: 1500 },
  { name: 'Lantern Isle', x: 1750, z: 1250 },
  { name: 'Salt Cay', x: 1500, z: -1150 },
  { name: 'the Twins', x: -1500, z: -1150 },
  { name: 'Gull Rock', x: 300, z: 2100 },
];

// Deterministic scatter: pines on the slopes, the village by the harbour,
// the lighthouse on its point. Built once, culled by distance each frame.
export const TREES = [];
export const HOUSES = [];
export const LIGHTHOUSE = { x: 880, z: -430 };
(function scatter() {
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 5200; i++) {
    const x = (rnd() - 0.5) * 6400, z = (rnd() - 0.5) * 6400;
    const h = terrainHeight(x, z);
    if (h < 6 || h > 190) continue;
    const rw = runwayLocal(x, z);
    if (Math.abs(rw.along) < 330 && Math.abs(rw.across) < 90) continue;
    if (fbm(x / 500 + 9, z / 500) < 0.42) continue; // forests in stands, meadows between
    TREES.push({ x, z, y: h, s: 0.75 + rnd() * 0.9, tone: rnd() });
  }
  const roof = ['#b5523c', '#c96a45', '#9c4636', '#d08154', '#7d5a6e'];
  const wall = ['#f0ddc0', '#e8cfa8', '#f4e7d2', '#dfc39a', '#e9d3b8'];
  const village = (cx, cz, n, spread) => {
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() - 0.5) * spread, z = cz + (rnd() - 0.5) * spread * 0.7;
      const y = terrainHeight(x, z);
      if (y < 3 || y > 60) continue;
      HOUSES.push({ x, z, y, w: 12 + rnd() * 10, d: 10 + rnd() * 8, h: 7 + rnd() * 6,
        rot: rnd() * Math.PI, roof: roof[(rnd() * roof.length) | 0], wall: wall[(rnd() * wall.length) | 0] });
    }
  };
  village(-260, -800, 46, 340);   // Port Aurelia
  village(1650, 980, 22, 240);    // Lantern Isle hamlet
  village(1420, -980, 16, 200);   // Salt Cay
  LIGHTHOUSE.y = Math.max(4, terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z));
})();
