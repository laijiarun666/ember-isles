// Title, briefing and debrief — drawn over the living sunset, never over a
// blank page. The archipelago is the menu art; the cards just have to be
// worthy of it.

import { G, plane, clamp } from './state.js';
import { MISSIONS, grade } from './missions.js';
import { panel } from './hud.js';

const AMBER = '#ffb54d', CREAM = '#f6ead2', DIM = 'rgba(246,234,210,0.72)';
export let hotspots = [];

function wrap(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); line = ''; yy += lh; }
    line += w + ' ';
  }
  ctx.fillText(line.trim(), x, yy);
  return yy;
}
function scrim(ctx, W, H, a = 0.34) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(12,12,30,${a + 0.18})`); g.addColorStop(0.5, `rgba(12,12,30,${a * 0.55})`);
  g.addColorStop(1, `rgba(10,10,24,${a + 0.30})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

export function drawTitle(ctx, W, H) {
  const s = H / 720;
  scrim(ctx, W, H, 0.22);
  hotspots = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER; ctx.font = `800 ${15 * s}px system-ui, sans-serif`;
  ctx.fillText('E M B E R   I S L E S   C O U R I E R   C O .', W / 2, H * 0.145);
  ctx.save();
  ctx.shadowColor = 'rgba(20,10,30,0.65)'; ctx.shadowBlur = 26 * s; ctx.shadowOffsetY = 5 * s;
  ctx.fillStyle = '#fdf3dc';
  ctx.font = `italic 700 ${104 * s}px Georgia, 'Times New Roman', serif`;
  ctx.fillText('Ember Isles', W / 2, H * 0.285);
  ctx.restore();
  // A rule with a little floatplane flying along it.
  const ry = H * 0.325;
  ctx.strokeStyle = 'rgba(255,214,160,0.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(W / 2 - 300 * s, ry); ctx.lineTo(W / 2 - 34 * s, ry);
  ctx.moveTo(W / 2 + 34 * s, ry); ctx.lineTo(W / 2 + 300 * s, ry); ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.save(); ctx.translate(W / 2, ry); ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(6, -3); ctx.lineTo(-2, -16); ctx.lineTo(-7, -16); ctx.lineTo(-6, -3);
  ctx.lineTo(-18, -3); ctx.lineTo(-24, -10); ctx.lineTo(-27, -10); ctx.lineTo(-24, 0); ctx.lineTo(-27, 6);
  ctx.lineTo(-20, 5); ctx.lineTo(-4, 5); ctx.lineTo(-2, 14); ctx.lineTo(3, 14); ctx.lineTo(7, 4);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = CREAM; ctx.font = `italic 500 ${22 * s}px Georgia, serif`;
  ctx.fillText('The last courier run of the day, flown into the sunset.', W / 2, H * 0.378);
  // Mission cards.
  const cw = 348 * s, ch = 262 * s, gap = 26 * s;
  const x0 = W / 2 - (cw * 3 + gap * 2) / 2, y0 = H * 0.435;
  MISSIONS.forEach((m, i) => {
    const x = x0 + i * (cw + gap);
    const hover = G.mouse.px > x && G.mouse.px < x + cw && G.mouse.py > y0 && G.mouse.py < y0 + ch;
    ctx.save();
    if (hover) { ctx.translate(0, -7 * s); ctx.shadowColor = 'rgba(255,170,90,0.45)'; ctx.shadowBlur = 34 * s; }
    panel(ctx, x, y0, cw, ch, 18 * s);
    ctx.restore();
    if (hover) { ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.roundRect(x, y0 - 7 * s, cw, ch, 18 * s); ctx.stroke(); }
    const yy = y0 - (hover ? 7 * s : 0);
    // Route sketch: the sortie drawn as a little chart.
    const mx = x + 24 * s, my = yy + 22 * s, mw = cw - 48 * s, mh = 74 * s;
    ctx.fillStyle = 'rgba(24,44,74,0.9)';
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10 * s); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10 * s); ctx.clip();
    ctx.fillStyle = '#4c6a4e';
    for (const [ix, iz, r] of [[0, 200, 800], [-1900, 1500, 600], [1750, 1250, 520], [1500, -1150, 430], [-1500, -1150, 380], [300, 2100, 400]]) {
      ctx.beginPath();
      ctx.ellipse(mx + (ix / 7200 + 0.5) * mw, my + (0.5 - iz / 7200) * mh, r / 7200 * mw, r / 7200 * mh * 1.6, 0, 0, 7);
      ctx.fill();
    }
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.2 * s; ctx.setLineDash([6 * s, 5 * s]);
    ctx.beginPath();
    m.objectives.forEach((o, j) => {
      const px = mx + (o.x / 7200 + 0.5) * mw, py = my + (0.5 - o.z / 7200) * mh;
      j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
    m.objectives.forEach((o) => {
      ctx.beginPath(); ctx.arc(mx + (o.x / 7200 + 0.5) * mw, my + (0.5 - o.z / 7200) * mh, 4.4 * s, 0, 7);
      ctx.fillStyle = '#ffe1a8'; ctx.fill();
    });
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.fillStyle = AMBER; ctx.font = `800 ${12 * s}px system-ui`;
    ctx.fillText(m.tag, x + 24 * s, yy + 126 * s);
    ctx.fillStyle = CREAM; ctx.font = `700 ${25 * s}px Georgia, serif`;
    ctx.fillText(m.title, x + 24 * s, yy + 156 * s);
    ctx.fillStyle = DIM; ctx.font = `500 ${14.5 * s}px system-ui, sans-serif`;
    wrap(ctx, m.brief, x + 24 * s, yy + 182 * s, cw - 48 * s, 19.5 * s);
    hotspots.push({ x, y: y0, w: cw, h: ch, mission: m });
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(246,234,210,0.88)'; ctx.font = `600 ${15.5 * s}px system-ui`;
  ctx.fillText('Pick a sortie  ·  W/S throttle  ·  arrows or mouse to fly  ·  F flaps  ·  SPACE crate  ·  C cockpit  ·  B brakes', W / 2, H * 0.945);
}

export function drawDebrief(ctx, W, H) {
  const s = H / 720;
  scrim(ctx, W, H, 0.5);
  hotspots = [];
  const w = 560 * s, x = W / 2 - w / 2, y = H * 0.115, h = H * 0.775;
  panel(ctx, x, y, w, h, 20 * s);
  const ok = G.result === 'complete';
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER; ctx.font = `800 ${13.5 * s}px system-ui`;
  ctx.fillText((G.mission?.tag ?? '') + '  ·  DEBRIEF', W / 2, y + 44 * s);
  ctx.fillStyle = CREAM; ctx.font = `italic 700 ${44 * s}px Georgia, serif`;
  ctx.fillText(ok ? 'Home before dark' : 'The isles keep this one', W / 2, y + 94 * s);
  ctx.strokeStyle = 'rgba(255,214,160,0.4)';
  ctx.beginPath(); ctx.moveTo(x + 60 * s, y + 118 * s); ctx.lineTo(x + w - 60 * s, y + 118 * s); ctx.stroke();
  // The log, line by line, the way the harbourmaster writes it.
  let yy = y + 156 * s;
  ctx.font = `500 ${17.5 * s}px Georgia, serif`;
  for (const line of G.log.slice(0, 11)) {
    ctx.textAlign = 'left'; ctx.fillStyle = CREAM;
    ctx.fillText(line.text, x + 56 * s, yy);
    ctx.strokeStyle = 'rgba(246,234,210,0.22)'; ctx.setLineDash([2, 5]);
    ctx.beginPath(); ctx.moveTo(x + 62 * s + ctx.measureText(line.text).width, yy - 4 * s); ctx.lineTo(x + w - 130 * s, yy - 4 * s); ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'right'; ctx.fillStyle = line.points ? AMBER : DIM;
    ctx.font = `700 ${17.5 * s}px ui-monospace, monospace`;
    ctx.fillText(line.points ? '+' + line.points : '—', x + w - 56 * s, yy);
    ctx.font = `500 ${17.5 * s}px Georgia, serif`;
    yy += 31 * s;
  }
  const mins = Math.floor(G.sortieTime / 60), secs = Math.floor(G.sortieTime % 60);
  ctx.textAlign = 'left'; ctx.fillStyle = DIM; ctx.font = `600 ${15 * s}px system-ui`;
  ctx.fillText(`Sortie ${mins}:${String(secs).padStart(2, '0')}   ·   fuel ${Math.round(plane.fuel)}%   ·   hull ${Math.round(100 - plane.damage)}%`, x + 56 * s, y + h - 128 * s);
  ctx.fillStyle = CREAM; ctx.font = `800 ${15 * s}px system-ui`;
  ctx.fillText('SCORE', x + 56 * s, y + h - 86 * s);
  ctx.font = `800 ${52 * s}px ui-monospace, monospace`;
  ctx.fillText(String(G.score), x + 56 * s, y + h - 38 * s);
  // The grade, stamped.
  ctx.save();
  ctx.translate(x + w - 118 * s, y + h - 82 * s); ctx.rotate(-0.13);
  ctx.strokeStyle = ok ? '#7de3a8' : '#ff8a6a'; ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.arc(0, 0, 52 * s, 0, 7); ctx.stroke();
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath(); ctx.arc(0, 0, 45 * s, 0, 7); ctx.stroke();
  ctx.fillStyle = ok ? '#7de3a8' : '#ff8a6a';
  ctx.font = `800 ${58 * s}px Georgia, serif`; ctx.textAlign = 'center';
  ctx.fillText(ok ? grade(G.score) : '✕', 0, 20 * s);
  ctx.restore();
  ctx.textAlign = 'center'; ctx.fillStyle = DIM; ctx.font = `600 ${15.5 * s}px system-ui`;
  ctx.fillText('ENTER — back to the board      R — fly it again', W / 2, H * 0.95);
  hotspots.push({ x: 0, y: 0, w: W, h: H, action: 'title' });
}

export function drawPaused(ctx, W, H) {
  const s = H / 720;
  scrim(ctx, W, H, 0.55);
  const w = 520 * s, x = W / 2 - w / 2, y = H * 0.20;
  panel(ctx, x, y, w, 400 * s, 18 * s);
  ctx.textAlign = 'center';
  ctx.fillStyle = CREAM; ctx.font = `italic 700 ${38 * s}px Georgia, serif`;
  ctx.fillText('Holding pattern', W / 2, y + 64 * s);
  const rows = [
    ['W / S', 'throttle up / down'], ['← → ↑ ↓ or mouse', 'bank and pitch (hold mouse to steer)'],
    ['F', 'flaps — slower, kinder landings'], ['SPACE', 'drop the crate'], ['C', 'chase ⇄ cockpit'],
    ['B', 'brakes on the ground'], ['M', 'mute the radial'], ['ESC', 'back to the sky'],
  ];
  let yy = y + 116 * s;
  for (const [k, v] of rows) {
    ctx.textAlign = 'right'; ctx.fillStyle = AMBER; ctx.font = `800 ${16 * s}px ui-monospace, monospace`;
    ctx.fillText(k, x + 190 * s, yy);
    ctx.textAlign = 'left'; ctx.fillStyle = CREAM; ctx.font = `500 ${16 * s}px system-ui`;
    ctx.fillText(v, x + 212 * s, yy);
    yy += 34 * s;
  }
  ctx.textAlign = 'center'; ctx.fillStyle = DIM; ctx.font = `italic 500 ${15 * s}px Georgia, serif`;
  ctx.fillText('Land into the wind when you can. The strip forgives a lot, the sea a little less.', W / 2, y + 372 * s);
}
export { clamp };
