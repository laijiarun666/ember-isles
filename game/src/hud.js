// The heads-up layer for the chase view: compass tape, speed and altitude
// tapes, throttle and fuel, the chart in the corner, and the amber marker
// that always knows where the next job is. Big type on purpose — a pilot
// glances, never reads.

import { G, plane, clamp, wrapAngle } from './state.js';
import { PLACES, RUNWAY, terrainHeight } from './world.js';
import { currentObjective, objectiveLabel } from './missions.js';
import { project, bearingTo } from './render3d.js';

const AMBER = '#ffb54d', CREAM = '#f6ead2', GLASS = 'rgba(14,16,28,0.62)', EDGE = 'rgba(255,214,160,0.35)';

export function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = GLASS;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.4; ctx.stroke();
}

export function drawHUD(ctx, W, H, cam) {
  const s = H / 720, p = plane;
  drawCompass(ctx, W, s);
  if (G.view === 'chase') {
    drawTape(ctx, 34 * s, H * 0.30, 92 * s, H * 0.40, p.speed * 1.944, 10, 'KT', s, p.stalled ? '#ff6a55' : CREAM);
    drawTape(ctx, W - 126 * s, H * 0.30, 92 * s, H * 0.40, p.y * 3.281, 200, 'FT', s, CREAM);
    drawAttitudeBug(ctx, W, H, s);
  }
  drawMissionCard(ctx, W, s);
  if (G.view === 'chase') { drawChart(ctx, H, s); drawEngineStrip(ctx, W, H, s); }
  drawObjectiveMarker(ctx, W, H, cam, s);
  if (G.message && G.time < G.messageUntil) {
    ctx.font = `600 ${21 * s}px Georgia, serif`;
    const w = ctx.measureText(G.message).width + 44 * s;
    panel(ctx, W / 2 - w / 2, H * 0.135, w, 42 * s, 21 * s);
    ctx.fillStyle = CREAM; ctx.textAlign = 'center';
    ctx.fillText(G.message, W / 2, H * 0.135 + 28 * s);
  }
  if (p.stalled) {
    const a = 0.55 + Math.sin(G.time * 9) * 0.4;
    ctx.fillStyle = `rgba(255,72,52,${a})`;
    ctx.font = `800 ${30 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('S T A L L', W / 2, H * 0.24);
    ctx.font = `600 ${15 * s}px system-ui, sans-serif`; ctx.fillStyle = CREAM;
    ctx.fillText('nose down · full throttle', W / 2, H * 0.24 + 24 * s);
  }
}

function drawCompass(ctx, W, s) {
  const w = 460 * s, x = W / 2 - w / 2, y = 18 * s, h = 46 * s;
  panel(ctx, x, y, w, h, 10 * s);
  const hdg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 3, w - 8, h - 6, 8 * s); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round((hdg + d) / 5) * 5) % 360 + 360) % 360;
    const off = ((deg - hdg + 540) % 360) - 180;
    if (Math.abs(off) > 68) continue;
    const px = W / 2 + off * (w / 140);
    const major = deg % 45 === 0, mid = deg % 30 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(246,234,210,0.7)';
    ctx.lineWidth = major ? 2.4 : 1.3;
    ctx.beginPath(); ctx.moveTo(px, y + h - (major ? 17 : mid ? 13 : 9) * s); ctx.lineTo(px, y + h - 4 * s); ctx.stroke();
    if (major) {
      ctx.fillStyle = deg === 0 ? '#ff8a5c' : CREAM;
      ctx.font = `800 ${19 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(names[deg], px, y + 22 * s);
    } else if (mid) {
      ctx.fillStyle = 'rgba(246,234,210,0.75)';
      ctx.font = `600 ${13 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(String(deg / 10), px, y + 20 * s);
    }
  }
  // The job, as an amber diamond on the tape.
  const o = currentObjective();
  if (o) {
    const off = bearingTo(o.x, o.z) * 180 / Math.PI;
    if (Math.abs(off) < 70) {
      const px = W / 2 + off * (w / 140);
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.moveTo(px, y + 6 * s); ctx.lineTo(px + 7 * s, y + 15 * s); ctx.lineTo(px, y + 24 * s); ctx.lineTo(px - 7 * s, y + 15 * s);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ff8a5c';
  ctx.beginPath(); ctx.moveTo(W / 2 - 8 * s, y + 2 * s); ctx.lineTo(W / 2 + 8 * s, y + 2 * s); ctx.lineTo(W / 2, y + 13 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(10,12,22,0.9)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 34 * s, y + h - 2 * s, 68 * s, 26 * s, 6 * s); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.stroke();
  ctx.fillStyle = CREAM; ctx.font = `800 ${17 * s}px ui-monospace, monospace`; ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(hdg)).padStart(3, '0') + '°', W / 2, y + h + 16 * s);
}

function drawTape(ctx, x, y, w, h, value, step, unit, s, col) {
  panel(ctx, x, y, w, h, 12 * s);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 10 * s); ctx.clip();
  const mid = y + h / 2, pxPer = (h / 2) / (step * 4.4);
  const first = Math.floor((value - step * 5) / step) * step;
  ctx.textAlign = 'right';
  for (let v = first; v < value + step * 5; v += step) {
    if (v < 0) continue;
    const py = mid - (v - value) * pxPer;
    const major = Math.round(v / step) % 2 === 0;
    ctx.strokeStyle = 'rgba(246,234,210,0.75)'; ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath(); ctx.moveTo(x + w - (major ? 20 : 13) * s, py); ctx.lineTo(x + w - 6 * s, py); ctx.stroke();
    if (major) {
      ctx.fillStyle = 'rgba(246,234,210,0.85)';
      ctx.font = `600 ${15 * s}px ui-monospace, monospace`;
      ctx.fillText(String(Math.round(v)), x + w - 26 * s, py + 5 * s);
    }
  }
  ctx.restore();
  // The readout box, with its pointer.
  ctx.fillStyle = 'rgba(8,10,20,0.94)';
  ctx.beginPath();
  ctx.roundRect(x + 6 * s, mid - 24 * s, w - 18 * s, 48 * s, 8 * s); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.moveTo(x + w - 12 * s, mid - 8 * s); ctx.lineTo(x + w - 1 * s, mid); ctx.lineTo(x + w - 12 * s, mid + 8 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = col; ctx.font = `800 ${27 * s}px ui-monospace, monospace`; ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x + w / 2 - 4 * s, mid + 3 * s);
  ctx.fillStyle = 'rgba(246,234,210,0.65)'; ctx.font = `700 ${11.5 * s}px system-ui, sans-serif`;
  ctx.fillText(unit, x + w / 2 - 4 * s, mid + 19 * s);
}

function drawAttitudeBug(ctx, W, H, s) {
  // Flight-path marker and bank arc, floating where the nose is going.
  const cx = W / 2, cy = H * 0.40;
  ctx.strokeStyle = 'rgba(246,234,210,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy + 40 * s, 108 * s, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
  for (const d of [-60, -30, 0, 30, 60]) {
    const a = Math.PI * 1.5 + d * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 100 * s, cy + 40 * s + Math.sin(a) * 100 * s);
    ctx.lineTo(cx + Math.cos(a) * 112 * s, cy + 40 * s + Math.sin(a) * 112 * s);
    ctx.stroke();
  }
  const a = Math.PI * 1.5 - plane.bank;
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  const bx = cx + Math.cos(a) * 108 * s, by = cy + 40 * s + Math.sin(a) * 108 * s;
  ctx.moveTo(bx, by + 11 * s); ctx.lineTo(bx - 8 * s, by - 3 * s); ctx.lineTo(bx + 8 * s, by - 3 * s);
  ctx.closePath(); ctx.fill();
  const fpmY = cy + clamp(-plane.vspeed * 4.4, -70, 70) * s;
  ctx.strokeStyle = '#7de3a8'; ctx.lineWidth = 2.6 * s;
  ctx.beginPath(); ctx.arc(cx, fpmY, 11 * s, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30 * s, fpmY); ctx.lineTo(cx - 11 * s, fpmY);
  ctx.moveTo(cx + 11 * s, fpmY); ctx.lineTo(cx + 30 * s, fpmY);
  ctx.moveTo(cx, fpmY - 11 * s); ctx.lineTo(cx, fpmY - 20 * s);
  ctx.stroke();
}

function drawMissionCard(ctx, W, s) {
  if (!G.mission) return;
  const o = currentObjective();
  const w = 322 * s, x = W - w - 22 * s, y = 18 * s;
  panel(ctx, x, y, w, 104 * s, 14 * s);
  ctx.fillStyle = AMBER; ctx.font = `800 ${12.5 * s}px system-ui, sans-serif`; ctx.textAlign = 'left';
  ctx.fillText(G.mission.tag, x + 18 * s, y + 26 * s);
  ctx.fillStyle = CREAM; ctx.font = `700 ${20 * s}px Georgia, serif`;
  ctx.fillText(o ? objectiveLabel(o) : 'Sortie complete', x + 18 * s, y + 54 * s);
  if (o) {
    const dist = Math.hypot(plane.x - o.x, plane.z - o.z);
    const eta = plane.speed > 8 ? dist / plane.speed : 0;
    ctx.fillStyle = 'rgba(246,234,210,0.8)'; ctx.font = `600 ${15.5 * s}px system-ui, sans-serif`;
    const alt = o.kind === 'ring' ? `  ·  gate ${Math.round(o.y * 3.281)} ft` : o.kind === 'drop' ? '  ·  SPACE = drop' : '';
    ctx.fillText(`${(dist / 1000).toFixed(2)} km  ·  ${Math.floor(eta / 60)}:${String(Math.floor(eta % 60)).padStart(2, '0')}${alt}`, x + 18 * s, y + 80 * s);
  }
  // Progress pips and the score.
  G.mission.objectives.forEach((ob, i) => {
    const px = x + 22 * s + i * 20 * s, py = y + 96 * s;
    ctx.beginPath(); ctx.arc(px, py, 5.5 * s, 0, 7);
    ctx.fillStyle = i < G.objective ? '#7de3a8' : i === G.objective ? AMBER : 'rgba(246,234,210,0.3)';
    ctx.fill();
  });
  ctx.fillStyle = CREAM; ctx.font = `800 ${20 * s}px ui-monospace, monospace`; ctx.textAlign = 'right';
  ctx.fillText(String(G.score), x + w - 18 * s, y + 100 * s);
  ctx.fillStyle = 'rgba(246,234,210,0.6)'; ctx.font = `700 ${10.5 * s}px system-ui`;
  ctx.fillText('SCORE', x + w - 18 * s, y + 84 * s);
}

const chartCache = document.createElement('canvas');
function buildChart(size) {
  chartCache.width = chartCache.height = size;
  const c = chartCache.getContext('2d');
  const n = 72, cell = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i / n - 0.5) * 7200, z = (0.5 - j / n) * 7200;
    const h = terrainHeight(x, z);
    c.fillStyle = h < 0 ? (h < -14 ? '#1d3350' : '#27466a')
      : h < 8 ? '#c8a878' : h < 70 ? '#5d7a4c' : h < 160 ? '#47624a' : h < 280 ? '#6e625e' : '#cbb8ac';
    c.fillRect(i * cell, j * cell, cell + 1, cell + 1);
  }
}
function drawChart(ctx, H, s) {
  const size = 196 * s, x = 22 * s, y = H - size - 22 * s;
  if (!chartCache.width || chartCache.width !== Math.round(size * 2)) buildChart(Math.round(size * 2));
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 14 * s); ctx.clip();
  ctx.drawImage(chartCache, x, y, size, size);
  ctx.fillStyle = 'rgba(20,18,40,0.18)'; ctx.fillRect(x, y, size, size);
  const toMap = (wx, wz) => [x + (wx / 7200 + 0.5) * size, y + (0.5 - wz / 7200) * size];
  // The strip, the route so far, and where the job is.
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.save(); ctx.translate(rx, ry); ctx.rotate(RUNWAY.heading);
  ctx.fillStyle = '#e8e2d4'; ctx.fillRect(-1.6 * s, -11 * s, 3.2 * s, 22 * s);
  ctx.restore();
  if (G.mission) {
    ctx.strokeStyle = 'rgba(255,181,77,0.65)'; ctx.lineWidth = 1.8 * s; ctx.setLineDash([5 * s, 5 * s]);
    ctx.beginPath();
    G.mission.objectives.forEach((o, i) => { const [px, py] = toMap(o.x, o.z); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke(); ctx.setLineDash([]);
    G.mission.objectives.forEach((o, i) => {
      const [px, py] = toMap(o.x, o.z);
      ctx.beginPath(); ctx.arc(px, py, (i === G.objective ? 6.5 : 4) * s, 0, 7);
      ctx.fillStyle = i < G.objective ? '#7de3a8' : i === G.objective ? AMBER : 'rgba(246,234,210,0.8)';
      ctx.fill();
      if (i === G.objective) {
        ctx.strokeStyle = `rgba(255,181,77,${0.8 - (G.time % 1) * 0.7})`; ctx.lineWidth = 2 * s;
        ctx.beginPath(); ctx.arc(px, py, (7 + (G.time % 1) * 13) * s, 0, 7); ctx.stroke();
      }
    });
  }
  ctx.fillStyle = 'rgba(246,234,210,0.85)'; ctx.font = `600 ${10 * s}px Georgia, serif`; ctx.textAlign = 'center';
  for (const pl of PLACES) { const [px, py] = toMap(pl.x, pl.z); ctx.fillText(pl.name, px, py - 7 * s); }
  const [px, py] = toMap(plane.x, plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading);
  ctx.fillStyle = '#fff3da';
  ctx.beginPath();
  ctx.moveTo(0, -11 * s); ctx.lineTo(3 * s, 2 * s); ctx.lineTo(11 * s, 6 * s); ctx.lineTo(11 * s, 9 * s);
  ctx.lineTo(3 * s, 7 * s); ctx.lineTo(2 * s, 11 * s); ctx.lineTo(-2 * s, 11 * s); ctx.lineTo(-3 * s, 7 * s);
  ctx.lineTo(-11 * s, 9 * s); ctx.lineTo(-11 * s, 6 * s); ctx.lineTo(-3 * s, 2 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,18,40,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 14 * s); ctx.stroke();
  ctx.fillStyle = CREAM; ctx.font = `800 ${13 * s}px system-ui`; ctx.textAlign = 'left';
  ctx.fillText('N ↑', x + 10 * s, y + 20 * s);
  ctx.font = `600 ${10.5 * s}px system-ui`; ctx.fillStyle = 'rgba(246,234,210,0.7)';
  ctx.fillText('EMBER ISLES · 1:72 000', x + 10 * s, y + size - 9 * s);
}

function drawEngineStrip(ctx, W, H, s) {
  const p = plane;
  const w = 252 * s, x = W - w - 22 * s, y = H - 118 * s;
  panel(ctx, x, y, w, 96 * s, 14 * s);
  const bar = (label, t, col, yy, note) => {
    ctx.fillStyle = 'rgba(246,234,210,0.75)'; ctx.font = `800 ${11.5 * s}px system-ui`; ctx.textAlign = 'left';
    ctx.fillText(label, x + 16 * s, yy + 4 * s);
    const bx = x + 82 * s, bw = w - 140 * s;
    ctx.fillStyle = 'rgba(246,234,210,0.14)';
    ctx.beginPath(); ctx.roundRect(bx, yy - 6 * s, bw, 11 * s, 5.5 * s); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(bx, yy - 6 * s, Math.max(8 * s, bw * clamp(t, 0, 1)), 11 * s, 5.5 * s); ctx.fill();
    ctx.fillStyle = CREAM; ctx.font = `700 ${13.5 * s}px ui-monospace, monospace`; ctx.textAlign = 'right';
    ctx.fillText(note, x + w - 14 * s, yy + 4 * s);
  };
  bar('THROTTLE', p.throttle, AMBER, y + 26 * s, Math.round(p.throttle * 100) + '%');
  bar('FUEL', p.fuel / 100, p.fuel < 14 ? '#ff6a55' : '#7de3a8', y + 52 * s, Math.round(p.fuel) + '%');
  ctx.fillStyle = 'rgba(246,234,210,0.8)'; ctx.font = `600 ${13 * s}px system-ui`; ctx.textAlign = 'left';
  const vs = Math.round(p.vspeed * 197);
  ctx.fillText(`V/S ${vs >= 0 ? '+' : ''}${vs} fpm`, x + 16 * s, y + 82 * s);
  ctx.fillText(`wind W ${Math.round(G.wind.speed * 1.944)} kt`, x + 122 * s, y + 82 * s);
  if (p.flaps) { ctx.fillStyle = '#7de3a8'; ctx.font = `800 ${12 * s}px system-ui`; ctx.textAlign = 'right'; ctx.fillText('FLAPS', x + w - 14 * s, y + 82 * s); }
  if (p.damage > 4) {
    ctx.fillStyle = '#ff8a6a'; ctx.font = `800 ${12 * s}px system-ui`; ctx.textAlign = 'right';
    ctx.fillText('HULL ' + Math.round(100 - p.damage) + '%', x + w - 14 * s, y + 26 * s - 14 * s);
  }
}

function drawObjectiveMarker(ctx, W, H, cam, s) {
  const o = currentObjective();
  if (!o) return;
  const y = o.kind === 'ring' ? o.y : o.kind === 'land' ? 30 : 60;
  const p = project(cam, o.x, y, o.z);
  const dist = Math.hypot(plane.x - o.x, plane.z - o.z);
  let mx, my, off = false;
  if (p && p[0] > 40 && p[0] < W - 40 && p[1] > 60 && p[1] < H - 40) { [mx, my] = p; }
  else {
    off = true;
    const b = bearingTo(o.x, o.z);
    mx = clamp(W / 2 + Math.sin(b) * W * 0.72, 56 * s, W - 56 * s);
    my = p ? clamp(p[1], 90 * s, H - 90 * s) : H * 0.42;
    if (Math.abs(b) > Math.PI / 2) my = H * 0.42;
  }
  if (!off && o.kind === 'ring' && dist < 700) return; // the ring speaks for itself up close
  const r = 17 * s;
  ctx.save(); ctx.translate(mx, my);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(14,16,28,0.72)';
  ctx.beginPath(); ctx.roundRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56, 5 * s); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = AMBER; ctx.font = `800 ${16 * s}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText(o.kind === 'ring' ? '◎' : o.kind === 'drop' ? '⬢' : '▼', mx, my + 6 * s);
  ctx.fillStyle = 'rgba(10,12,22,0.8)';
  const label = dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m';
  ctx.font = `700 ${14 * s}px ui-monospace, monospace`;
  const tw = ctx.measureText(label).width + 16 * s;
  ctx.beginPath(); ctx.roundRect(mx - tw / 2, my + 24 * s, tw, 22 * s, 7 * s); ctx.fill();
  ctx.fillStyle = CREAM; ctx.fillText(label, mx, my + 40 * s);
  if (off) {
    const b = bearingTo(o.x, o.z);
    ctx.fillStyle = AMBER; ctx.font = `800 ${20 * s}px system-ui`;
    ctx.fillText(b > 0 ? '›' : '‹', mx + (b > 0 ? 34 : -34) * s, my + 7 * s);
  }
}

export { wrapAngle };
