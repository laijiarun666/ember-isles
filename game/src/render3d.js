// A small software 3D renderer on a 2D canvas: painter's-algorithm low-poly
// terrain under a sunset sky, with the sea, the strip, villages, pines and
// courier rings all projected through one camera. No engine, no assets —
// the light does the work.

import { G, plane, clamp, lerp, wrapAngle } from './state.js';
import { terrainHeight, TREES, HOUSES, LIGHTHOUSE, RUNWAY, runwayPoint, fbm } from './world.js';
import { currentObjective } from './missions.js';

let W = 1280, H = 720;
export function setSize(w, h) { W = w; H = h; }

// Sun low in the west-northwest; everything is lit from here.
export const SUN = (() => { const v = [-0.62, 0.20, 0.76]; const l = Math.hypot(...v); return v.map((n) => n / l); })();

export function makeCamera() {
  const p = plane;
  let pos, heading = p.heading, pitch, roll;
  if (G.view === 'cockpit') {
    pos = [p.x + Math.sin(p.heading) * 2, p.y + 2.4, p.z + Math.cos(p.heading) * 2];
    pitch = p.pitch; roll = p.bank;
  } else {
    const back = 34, up = 10.5;
    pos = [p.x - Math.sin(p.heading) * Math.cos(p.pitch * 0.5) * back,
      p.y + up - Math.sin(p.pitch) * 12,
      p.z - Math.cos(p.heading) * Math.cos(p.pitch * 0.5) * back];
    pitch = p.pitch * 0.62 - 0.10; roll = p.bank * 0.52;
  }
  if (G.shake > 0) {
    pos[1] += Math.sin(G.time * 61) * G.shake * 0.35;
    roll += Math.sin(G.time * 53) * G.shake * 0.01;
  }
  const sh = Math.sin(heading), ch = Math.cos(heading), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const F = [sh * cp, sp, ch * cp];
  const R0 = [ch, 0, -sh];
  const U0 = [F[1] * R0[2] - F[2] * R0[1], F[2] * R0[0] - F[0] * R0[2], F[0] * R0[1] - F[1] * R0[0]];
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const R = R0.map((v, i) => v * cr - U0[i] * sr);
  const U = R0.map((v, i) => v * sr + U0[i] * cr);
  return { pos, F, R, U, heading, pitch, roll, f: H * 1.05 };
}

function toCam(cam, x, y, z) {
  const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
  return [
    dx * cam.R[0] + dy * cam.R[1] + dz * cam.R[2],
    dx * cam.U[0] + dy * cam.U[1] + dz * cam.U[2],
    dx * cam.F[0] + dy * cam.F[1] + dz * cam.F[2],
  ];
}
export function project(cam, x, y, z) {
  const c = toCam(cam, x, y, z);
  if (c[2] < 2) return null;
  return [W / 2 + cam.f * c[0] / c[2], H / 2 - cam.f * c[1] / c[2], c[2]];
}
// Sutherland–Hodgman against the near plane, then fill.
function poly(ctx, cam, pts, fill) {
  let cs = pts.map((p) => toCam(cam, p[0], p[1], p[2]));
  const out = [];
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i], b = cs[(i + 1) % cs.length];
    if (a[2] >= 6) out.push(a);
    if ((a[2] - 6) * (b[2] - 6) < 0) {
      const t = (6 - a[2]) / (b[2] - a[2]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 6]);
    }
  }
  cs = out;
  if (cs.length < 3) return;
  ctx.beginPath();
  cs.forEach((c, i) => {
    const sx = W / 2 + cam.f * c[0] / c[2], sy = H / 2 - cam.f * c[1] / c[2];
    i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// Sunset palette: indigo zenith, apricot horizon, plum shade, ember light.
const PAL = {
  deep: [34, 54, 92], sea: [46, 82, 118], seaLit: [86, 122, 148], foam: [226, 214, 196],
  sand: [222, 186, 138], grass: [96, 128, 74], meadow: [128, 150, 82], forest: [52, 84, 62],
  rock: [116, 98, 96], crag: [140, 118, 112], snow: [240, 226, 216], shade: [58, 52, 86],
  haze: [214, 150, 128],
};

function landColor(h, slope, nx, ny, nz, x, z) {
  let c;
  if (h < 2.5) c = PAL.sand;
  else if (h < 60) c = mix(PAL.meadow, PAL.grass, clamp(h / 60, 0, 1));
  else if (h < 150) c = mix(PAL.grass, PAL.forest, clamp((h - 60) / 90, 0, 1));
  else if (h < 260) c = mix(PAL.forest, PAL.rock, clamp((h - 150) / 110, 0, 1));
  else c = mix(PAL.crag, PAL.snow, clamp((h - 260) / 160, 0, 1));
  if (slope > 0.55 && h > 8) c = mix(c, PAL.rock, clamp((slope - 0.55) * 1.4, 0, 0.85));
  const n = fbm(x / 260 + 3, z / 260);
  c = c.map((v) => v * (0.90 + n * 0.20));
  const lit = clamp(nx * SUN[0] + ny * SUN[1] + nz * SUN[2], -1, 1);
  const warm = [255, 176, 116];
  if (lit > 0) c = c.map((v, i) => v + (warm[i] - v) * lit * 0.34 + lit * 26);
  else c = mix(c, PAL.shade, -lit * 0.55);
  return c;
}

// Cached height grid: the world never changes, only the camera does.
const gridCache = new Map();
function heightAt(gx, gz, step) {
  const key = gx + ',' + gz + ',' + step;
  let v = gridCache.get(key);
  if (v === undefined) { v = terrainHeight(gx * step, gz * step); if (gridCache.size > 60000) gridCache.clear(); gridCache.set(key, v); }
  return v;
}

export function drawSky(ctx, cam) {
  const horizon = H / 2 + Math.tan(cam.pitch) * cam.f;
  const g = ctx.createLinearGradient(0, horizon - H * 0.95, 0, horizon + H * 0.10);
  g.addColorStop(0, '#1c2450'); g.addColorStop(0.34, '#46356e'); g.addColorStop(0.58, '#8a4a72');
  g.addColorStop(0.78, '#cf6a5e'); g.addColorStop(0.92, '#f29a5c'); g.addColorStop(1, '#ffc478');
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-cam.roll); ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = g;
  ctx.fillRect(-W * 0.4, -H * 0.6, W * 1.8, horizon + H * 0.6 + 2);
  ctx.fillStyle = '#7d6a78';
  ctx.fillRect(-W * 0.4, horizon, W * 1.8, H * 1.4);
  // Early stars up where the blue is deepest.
  ctx.fillStyle = 'rgba(255,244,220,0.8)';
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 137.5 + cam.heading * -260) % (W * 1.6) + W * 1.6) % (W * 1.6) - W * 0.3;
    const sy = horizon - H * (0.42 + ((i * 89) % 60) / 100);
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 14;
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // The sun itself, wherever the camera says it is.
  const s = project(cam, cam.pos[0] + SUN[0] * 9000, cam.pos[1] + SUN[1] * 9000, cam.pos[2] + SUN[2] * 9000);
  if (s) {
    const glow = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], H * 0.62);
    glow.addColorStop(0, 'rgba(255,214,150,0.95)'); glow.addColorStop(0.12, 'rgba(255,170,100,0.55)');
    glow.addColorStop(0.45, 'rgba(240,120,90,0.18)'); glow.addColorStop(1, 'rgba(240,120,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(s[0], s[1], H * 0.052, 0, 7);
    ctx.fillStyle = '#ffe3ae'; ctx.fill();
    ctx.beginPath(); ctx.arc(s[0], s[1], H * 0.043, 0, 7);
    ctx.fillStyle = '#fff3d0'; ctx.fill();
  }
  drawClouds(ctx, cam);
}

const CLOUDS = Array.from({ length: 46 }, (_, i) => ({
  x: Math.sin(i * 12.9898) * 5200, z: Math.cos(i * 78.233) * 5200,
  y: 460 + ((i * 137) % 340), s: 300 + ((i * 91) % 380), seed: i * 7.3,
}));
function drawClouds(ctx, cam) {
  const sorted = CLOUDS.map((c) => ({ c, p: project(cam, c.x, c.y, c.z) }))
    .filter((o) => o.p && o.p[2] > 1100 && o.p[2] < 9000).sort((a, b) => b.p[2] - a.p[2]);
  for (const { c, p } of sorted) {
    const w = cam.f * c.s / p[2], h = w * 0.20;
    if (w < 8 || p[0] < -w || p[0] > W + w) continue;
    const drift = Math.sin(G.time * 0.01 + c.seed) * 6;
    for (let i = 0; i < 7; i++) {
      const t = i / 6 - 0.5;
      const cx = p[0] + t * w * 0.82 + drift, cy = p[1] + Math.sin(c.seed + i * 2.4) * h * 0.45 + Math.abs(t) * h * 0.7;
      const rx = w * (0.30 - Math.abs(t) * 0.22), ry = h * (1.15 - Math.abs(t) * 0.8);
      const g = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
      g.addColorStop(0, 'rgba(120,86,130,0.88)'); g.addColorStop(0.55, 'rgba(196,110,116,0.92)');
      g.addColorStop(0.85, 'rgba(248,166,110,0.95)'); g.addColorStop(1, 'rgba(255,196,130,0.9)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill();
    }
  }
}

export function drawWorld(ctx, cam) {
  const step = 64, extent = 4300;
  const cgx = Math.round(cam.pos[0] / step), cgz = Math.round(cam.pos[2] / step);
  const n = Math.ceil(extent / step);
  const tris = [];
  for (let gz = cgz - n; gz < cgz + n; gz++) {
    for (let gx = cgx - n; gx < cgx + n; gx++) {
      const x = gx * step, z = gz * step;
      const dx = x - cam.pos[0], dz = z - cam.pos[2];
      const d2 = dx * dx + dz * dz;
      if (d2 > extent * extent) continue;
      if (dx * cam.F[0] + dz * cam.F[2] < -260) continue; // behind us
      tris.push([d2, gx, gz]);
    }
  }
  tris.sort((a, b) => b[0] - a[0]);
  for (const [d2, gx, gz] of tris) {
    const x = gx * step, z = gz * step;
    const h00 = heightAt(gx, gz, step), h10 = heightAt(gx + 1, gz, step);
    const h01 = heightAt(gx, gz + 1, step), h11 = heightAt(gx + 1, gz + 1, step);
    const dist = Math.sqrt(d2);
    const hazeT = clamp((dist - 1100) / 3400, 0, 0.82);
    const tri = (a, b, c) => {
      const hAvg = (a[1] + b[1] + c[1]) / 3;
      let col;
      if (hAvg < 0.6 && a[1] < 2 && b[1] < 2 && c[1] < 2) {
        // Sea: low-poly facets catching the last light, glitter toward the sun.
        const wob = Math.sin(x * 0.011 + z * 0.017 + G.time * 0.7) * 0.5 + fbm(x / 300, z / 300) - 0.5;
        col = mix(PAL.deep, PAL.seaLit, clamp(0.35 + wob * 0.5, 0, 1));
        const toSun = clamp((-(x - cam.pos[0]) * 0.62 + (z - cam.pos[2]) * 0.76) / Math.max(1, dist), 0, 1);
        if (toSun > 0.86 && wob > 0.18) col = mix(col, [248, 170, 104], (toSun - 0.86) * 4.5 * clamp(wob, 0, 1));
        poly(ctx, cam, [[a[0], 0, a[2]], [b[0], 0, b[2]], [c[0], 0, c[2]]], css(mix(col, PAL.haze, hazeT * 0.9)));
        return;
      }
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      col = landColor(Math.max(hAvg, 0), 1 - ny, nx, ny, nz, x, z);
      poly(ctx, cam, [a, b, c], css(mix(col, PAL.haze, hazeT)));
    };
    const P = (px, h, pz) => [px, Math.max(h, -1.5), pz];
    tri(P(x, h00, z), P(x + step, h10, z), P(x, h01, z + step));
    tri(P(x + step, h10, z), P(x + step, h11, z + step), P(x, h01, z + step));
  }
  drawRunway(ctx, cam);
  drawScatter(ctx, cam);
  drawObjectives(ctx, cam);
  drawCargo(ctx, cam);
}

function drawRunway(ctx, cam) {
  const e = RUNWAY.elev + 0.4, L = RUNWAY.length / 2, Wd = RUNWAY.width / 2;
  poly(ctx, cam, [runwayPoint(-L - 14, -Wd - 9, e - 0.2), runwayPoint(L + 14, -Wd - 9, e - 0.2),
    runwayPoint(L + 14, Wd + 9, e - 0.2), runwayPoint(-L - 14, Wd + 9, e - 0.2)], '#5d5a63');
  poly(ctx, cam, [runwayPoint(-L, -Wd, e), runwayPoint(L, -Wd, e), runwayPoint(L, Wd, e), runwayPoint(-L, Wd, e)], '#3c3f4a');
  // Threshold bars, centreline dashes, and the numbers she lands by.
  for (const end of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      poly(ctx, cam, [runwayPoint(end * (L - 34), i * 4.6 - 1.1, e + 0.15), runwayPoint(end * (L - 6), i * 4.6 - 1.1, e + 0.15),
        runwayPoint(end * (L - 6), i * 4.6 + 1.1, e + 0.15), runwayPoint(end * (L - 34), i * 4.6 + 1.1, e + 0.15)], '#e8e2d4');
    }
  }
  for (let a = -L + 55; a < L - 60; a += 42) {
    poly(ctx, cam, [runwayPoint(a, -0.9, e + 0.15), runwayPoint(a + 22, -0.9, e + 0.15),
      runwayPoint(a + 22, 0.9, e + 0.15), runwayPoint(a, 0.9, e + 0.15)], '#ddd6c6');
  }
  // Edge lights coming on for the evening, amber down both sides.
  for (let a = -L; a <= L; a += 46) {
    for (const s of [-1, 1]) {
      const p = runwayPoint(a, s * (Wd + 4), e + 1.6);
      const s2 = project(cam, p[0], p[1], p[2]);
      if (!s2 || s2[2] > 2600) continue;
      const r = clamp(cam.f * 1.5 / s2[2], 1.2, 6);
      const g = ctx.createRadialGradient(s2[0], s2[1], 0, s2[0], s2[1], r * 3.4);
      g.addColorStop(0, 'rgba(255,206,120,1)'); g.addColorStop(0.35, 'rgba(255,170,80,0.55)'); g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s2[0], s2[1], r * 3.4, 0, 7); ctx.fill();
    }
  }
  // Windsocks and the little terminal with its lit windows.
  const t = runwayPoint(-60, Wd + 34, e);
  box(ctx, cam, t[0], t[1], t[2], 44, 16, 11, RUNWAY.heading, '#e6d2b2', '#a34a38', true);
  const hangar = runwayPoint(30, Wd + 38, e);
  box(ctx, cam, hangar[0], hangar[1], hangar[2], 34, 24, 13, RUNWAY.heading, '#7e8a96', '#54606e', false);
}

function box(ctx, cam, x, y, z, w, d, h, rot, wall, roof, litWindows) {
  const s = Math.sin(rot), c = Math.cos(rot);
  const corner = (a, b, yy) => [x + a * c + b * s, yy, z - a * s + b * c];
  const faces = [];
  for (let i = 0; i < 4; i++) {
    const [a1, b1] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]][i];
    const [a2, b2] = [[w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]][i];
    const shade = [0.72, 1.0, 0.86, 0.6][i];
    faces.push({ pts: [corner(a1, b1, y), corner(a2, b2, y), corner(a2, b2, y + h), corner(a1, b1, y + h)], col: shadeColor(wall, shade), d: 0 });
  }
  const ridge = h + Math.min(w, d) * 0.34;
  faces.push({ pts: [corner(-w / 2 - 1.5, -d / 2 - 1.5, y + h), corner(w / 2 + 1.5, -d / 2 - 1.5, y + h), corner(w / 2 + 1.5, 0, y + ridge), corner(-w / 2 - 1.5, 0, y + ridge)], col: shadeColor(roof, 1.08), d: 0 });
  faces.push({ pts: [corner(w / 2 + 1.5, d / 2 + 1.5, y + h), corner(-w / 2 - 1.5, d / 2 + 1.5, y + h), corner(-w / 2 - 1.5, 0, y + ridge), corner(w / 2 + 1.5, 0, y + ridge)], col: shadeColor(roof, 0.7), d: 0 });
  for (const f of faces) {
    const m = f.pts[0];
    f.d = (m[0] - cam.pos[0]) ** 2 + (m[2] - cam.pos[2]) ** 2;
  }
  faces.sort((a, b) => b.d - a.d).forEach((f) => poly(ctx, cam, f.pts, f.col));
  if (litWindows) {
    for (let i = -2; i <= 2; i++) {
      const p = corner(i * w / 5.4, -d / 2 - 0.3, y + h * 0.52);
      const s2 = project(cam, p[0], p[1], p[2]);
      if (!s2) continue;
      const r = clamp(cam.f * 1.7 / s2[2], 1, 7);
      ctx.fillStyle = 'rgba(255,204,120,0.95)';
      ctx.fillRect(s2[0] - r / 2, s2[1] - r * 0.7, r, r * 1.4);
    }
  }
}
function shadeColor(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => clamp(Math.round(v * t), 0, 255));
  return css(t < 0.85 ? mix(c, PAL.shade, 0.30) : c);
}

function drawScatter(ctx, cam) {
  const items = [];
  for (const t of TREES) {
    const dx = t.x - cam.pos[0], dz = t.z - cam.pos[2], d2 = dx * dx + dz * dz;
    if (d2 < 1700 * 1700 && dx * cam.F[0] + dz * cam.F[2] > -80) items.push([d2, 'tree', t]);
  }
  for (const h of HOUSES) {
    const dx = h.x - cam.pos[0], dz = h.z - cam.pos[2], d2 = dx * dx + dz * dz;
    if (d2 < 2400 * 2400 && dx * cam.F[0] + dz * cam.F[2] > -80) items.push([d2, 'house', h]);
  }
  items.sort((a, b) => b[0] - a[0]);
  for (const [, kind, o] of items) {
    if (kind === 'house') { box(ctx, cam, o.x, o.y - 1, o.z, o.w, o.d, o.h, o.rot, o.wall, o.roof, true); continue; }
    const base = project(cam, o.x, o.y, o.z);
    if (!base) continue;
    const hgt = cam.f * 15 * o.s / base[2], wid = hgt * 0.34;
    if (hgt < 2.5) continue;
    const tones = ['#2e4a3a', '#37563f', '#425f3c', '#4d6a42'];
    const col = tones[(o.tone * 4) | 0];
    ctx.strokeStyle = '#4a382c'; ctx.lineWidth = Math.max(1, wid * 0.10);
    ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(base[0], base[1] - hgt * 0.22); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const y0 = base[1] - hgt * (0.14 + i * 0.26), y1 = base[1] - hgt * (0.52 + i * 0.24);
      const w = wid * (1 - i * 0.26);
      ctx.fillStyle = i === 2 ? shadeColor(col, 1.18) : col;
      ctx.beginPath();
      ctx.moveTo(base[0] - w, y0); ctx.lineTo(base[0] + w, y0); ctx.lineTo(base[0], y1);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,170,100,0.20)'; // sunset catches the west side
      ctx.beginPath();
      ctx.moveTo(base[0] - w, y0); ctx.lineTo(base[0], y0); ctx.lineTo(base[0], y1);
      ctx.closePath(); ctx.fill();
    }
  }
  drawLighthouse(ctx, cam);
  drawBoats(ctx, cam);
}

function drawLighthouse(ctx, cam) {
  const { x, z, y } = LIGHTHOUSE;
  const base = project(cam, x, y, z);
  if (!base || base[2] > 3400) return;
  const hgt = cam.f * 42 / base[2], wid = cam.f * 5.2 / base[2];
  // Rotating beam first, so the tower stands in front of its own light.
  const ang = G.time * 0.55;
  const tip = project(cam, x + Math.sin(ang) * 620, y + 30, z + Math.cos(ang) * 620);
  const lamp = project(cam, x, y + 40, z);
  if (tip && lamp) {
    const g = ctx.createLinearGradient(lamp[0], lamp[1], tip[0], tip[1]);
    g.addColorStop(0, 'rgba(255,224,160,0.55)'); g.addColorStop(1, 'rgba(255,224,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lamp[0], lamp[1]);
    ctx.lineTo(tip[0], tip[1] - H * 0.05); ctx.lineTo(tip[0], tip[1] + H * 0.05);
    ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const y0 = base[1] - hgt * i / 5, y1 = base[1] - hgt * (i + 1) / 5;
    const w0 = wid * (1 - i * 0.09), w1 = wid * (1 - (i + 1) * 0.09);
    ctx.fillStyle = i % 2 ? '#c34a3a' : '#f0e4d0';
    ctx.beginPath();
    ctx.moveTo(base[0] - w0, y0); ctx.lineTo(base[0] + w0, y0); ctx.lineTo(base[0] + w1, y1); ctx.lineTo(base[0] - w1, y1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(58,52,86,0.35)';
    ctx.beginPath();
    ctx.moveTo(base[0] + w0 * 0.25, y0); ctx.lineTo(base[0] + w0, y0); ctx.lineTo(base[0] + w1, y1); ctx.lineTo(base[0] + w1 * 0.25, y1);
    ctx.closePath(); ctx.fill();
  }
  if (lamp) {
    ctx.fillStyle = '#2c2c38';
    ctx.fillRect(lamp[0] - wid * 0.85, lamp[1] - hgt * 0.10, wid * 1.7, hgt * 0.10);
    const r = clamp(wid * 1.6, 3, 26);
    const g = ctx.createRadialGradient(lamp[0], lamp[1] - hgt * 0.05, 0, lamp[0], lamp[1] - hgt * 0.05, r * 2.6);
    g.addColorStop(0, 'rgba(255,236,180,1)'); g.addColorStop(0.3, 'rgba(255,200,110,0.7)'); g.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lamp[0], lamp[1] - hgt * 0.05, r * 2.6, 0, 7); ctx.fill();
  }
}

const BOATS = [[-900, -1150, 0.6], [600, -900, 2.4], [1200, 300, 1.1], [-1300, 200, -0.7], [300, 1500, 2.9], [-600, -1900, 0.2]];
function drawBoats(ctx, cam) {
  for (const [bx, bz, rot] of BOATS) {
    const x = bx + Math.sin(rot) * Math.sin(G.time * 0.05 + bx) * 60;
    const z = bz + Math.cos(rot) * Math.sin(G.time * 0.05 + bx) * 60;
    const p = project(cam, x, 0, z);
    if (!p || p[2] > 2600) continue;
    const s = cam.f / p[2];
    if (s * 20 < 4) continue;
    ctx.fillStyle = 'rgba(240,228,210,0.5)'; // wake
    ctx.beginPath(); ctx.ellipse(p[0], p[1] + 2 * s, 26 * s, 4.5 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#38404e';
    ctx.beginPath();
    ctx.moveTo(p[0] - 15 * s, p[1]); ctx.lineTo(p[0] + 17 * s, p[1]);
    ctx.lineTo(p[0] + 11 * s, p[1] - 4.5 * s); ctx.lineTo(p[0] - 9 * s, p[1] - 4.5 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#efe3cc';
    ctx.fillRect(p[0] - 5 * s, p[1] - 10 * s, 9 * s, 6 * s);
    ctx.strokeStyle = '#2c2c38'; ctx.lineWidth = Math.max(1, s);
    ctx.beginPath(); ctx.moveTo(p[0] + 4 * s, p[1] - 4 * s); ctx.lineTo(p[0] + 4 * s, p[1] - 20 * s); ctx.stroke();
    ctx.fillStyle = 'rgba(250,240,222,0.95)';
    ctx.beginPath();
    ctx.moveTo(p[0] + 4 * s, p[1] - 20 * s); ctx.lineTo(p[0] + 4 * s, p[1] - 5 * s); ctx.lineTo(p[0] + 15 * s, p[1] - 5.5 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawObjectives(ctx, cam) {
  if (!G.mission) return;
  G.mission.objectives.forEach((o, i) => {
    if (i < G.objective || i > G.objective + 2) return;
    const active = i === G.objective;
    if (o.kind === 'ring') drawRing(ctx, cam, o, active);
    else if (o.kind === 'drop' && active) drawDropZone(ctx, cam, o);
    else if (o.kind === 'land' && active) drawApproach(ctx, cam);
  });
}

function drawRing(ctx, cam, o, active) {
  // Rings face the incoming courier: the circle lives in the camera's plane,
  // built from real 3D points so it foreshortens honestly as you pass.
  const centre = project(cam, o.x, o.y, o.z);
  if (!centre || centre[2] > 4200) return;
  const pulse = active ? 1 + Math.sin(G.time * 3.2) * 0.035 : 1;
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = i / 40 * Math.PI * 2;
    const px = o.x + (cam.R[0] * Math.cos(a) + cam.U[0] * Math.sin(a)) * o.r * pulse;
    const py = o.y + (cam.R[1] * Math.cos(a) + cam.U[1] * Math.sin(a)) * o.r * pulse;
    const pz = o.z + (cam.R[2] * Math.cos(a) + cam.U[2] * Math.sin(a)) * o.r * pulse;
    pts.push(project(cam, px, py, pz));
  }
  if (pts.some((p) => !p)) return;
  const tube = clamp(cam.f * 2.6 / centre[2], 2, 26);
  const path = () => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
  if (active) { // halo, then glass, then the lit tube
    ctx.strokeStyle = 'rgba(255,178,84,0.30)'; ctx.lineWidth = tube * 3.6; path(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,196,110,0.10)'; path(); ctx.fill();
  }
  ctx.strokeStyle = active ? '#8a4a20' : 'rgba(90,80,90,0.8)'; ctx.lineWidth = tube * 1.35; path(); ctx.stroke();
  ctx.strokeStyle = active ? '#ffb54d' : 'rgba(200,190,190,0.75)'; ctx.lineWidth = tube; path(); ctx.stroke();
  ctx.strokeStyle = active ? '#ffe1a8' : 'rgba(230,225,225,0.7)'; ctx.lineWidth = tube * 0.42; path(); ctx.stroke();
  // Lamp beads around the rim, and a chevron that points the way through.
  for (let i = 0; i < 16; i++) {
    const p = pts[(i * 2.5) | 0];
    const r = tube * (active && (i + (G.time * 6 | 0)) % 4 === 0 ? 1.15 : 0.72);
    ctx.fillStyle = active ? '#fff0c4' : '#cfc8cc';
    ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.4, r), 0, 7); ctx.fill();
  }
  if (active && centre[2] > 130) {
    const s = clamp(cam.f * 7 / centre[2], 5, 34);
    const bob = Math.sin(G.time * 3.2) * s * 0.18;
    ctx.fillStyle = 'rgba(255,214,140,0.95)';
    ctx.beginPath();
    ctx.moveTo(centre[0] - s, centre[1] - s * 0.4 + bob);
    ctx.lineTo(centre[0], centre[1] + s * 0.35 + bob);
    ctx.lineTo(centre[0] + s, centre[1] - s * 0.4 + bob);
    ctx.lineTo(centre[0] + s * 0.55, centre[1] - s * 0.4 + bob);
    ctx.lineTo(centre[0], centre[1] + s * 0.02 + bob);
    ctx.lineTo(centre[0] - s * 0.55, centre[1] - s * 0.4 + bob);
    ctx.closePath(); ctx.fill();
  }
}

function drawDropZone(ctx, cam, o) {
  const y = Math.max(2, terrainHeight(o.x, o.z)) + 1.5;
  for (const [r, col] of [[90, 'rgba(255,180,90,0.20)'], [58, 'rgba(255,196,110,0.26)'], [26, 'rgba(255,220,150,0.4)']]) {
    const pts = [];
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2;
      pts.push([o.x + Math.cos(a) * r, Math.max(2, terrainHeight(o.x + Math.cos(a) * r, o.z + Math.sin(a) * r)) + 1.5, o.z + Math.sin(a) * r]);
    }
    poly(ctx, cam, pts, col);
  }
  // A column of light and drifting smoke so the village can be found at dusk.
  const base = project(cam, o.x, y, o.z), top = project(cam, o.x, y + 330, o.z);
  if (base && top) {
    const g = ctx.createLinearGradient(base[0], base[1], top[0], top[1]);
    g.addColorStop(0, 'rgba(255,200,110,0.5)'); g.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.strokeStyle = g; ctx.lineWidth = clamp(cam.f * 3 / base[2], 2, 14);
    ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const t = ((G.time * 0.14 + i / 9) % 1);
      const p = project(cam, o.x + Math.sin(i * 4 + G.time) * 14 * t + t * 60, y + t * 200, o.z + t * 26);
      if (!p) continue;
      const r = cam.f * (7 + t * 22) / p[2];
      ctx.fillStyle = `rgba(240,150,90,${0.5 * (1 - t)})`;
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
    }
  }
}

function drawApproach(ctx, cam) {
  // PAPI-style approach lights marching in from the sea to the threshold.
  for (let i = 1; i <= 9; i++) {
    const p = runwayPoint(-RUNWAY.length / 2 - i * 62, 0, RUNWAY.elev + 2 + i * 3.4);
    const s = project(cam, p[0], p[1], p[2]);
    if (!s) continue;
    const flash = ((G.time * 2.4 - i * 0.35) % 1 + 1) % 1;
    const r = clamp(cam.f * 1.8 / s[2], 1.4, 7) * (flash < 0.18 ? 2.0 : 1);
    const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], r * 3);
    g.addColorStop(0, 'rgba(220,240,255,1)'); g.addColorStop(0.4, 'rgba(150,200,255,0.6)'); g.addColorStop(1, 'rgba(150,200,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1], r * 3, 0, 7); ctx.fill();
  }
}

function drawCargo(ctx, cam) {
  for (const c of G.cargo) {
    const p = project(cam, c.x, c.y, c.z);
    if (!p) continue;
    const s = cam.f / p[2];
    if (!c.landed) { // parachute canopy
      ctx.fillStyle = '#d96a44';
      ctx.beginPath(); ctx.ellipse(p[0], p[1] - 11 * s, 9 * s, 4.5 * s, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(40,36,44,0.8)'; ctx.lineWidth = Math.max(1, s * 0.4);
      for (const dx of [-8, -3, 3, 8]) { ctx.beginPath(); ctx.moveTo(p[0] + dx * s, p[1] - 11 * s); ctx.lineTo(p[0], p[1] - 2 * s); ctx.stroke(); }
    }
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(p[0] - 3.4 * s, p[1] - 3.4 * s, 6.8 * s, 6.8 * s);
    ctx.strokeStyle = '#5d4630'; ctx.strokeRect(p[0] - 3.4 * s, p[1] - 3.4 * s, 6.8 * s, 6.8 * s);
  }
}

export function bearingTo(x, z) {
  return wrapAngle(Math.atan2(x - plane.x, z - plane.z) - plane.heading);
}
