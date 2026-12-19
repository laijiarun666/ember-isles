// The courier herself, drawn with paths and gradients: a cream-and-teal
// floatplane seen from the chase camera, and the cockpit you fly her from,
// with a full six-pack of steam gauges that read the real flight model.

import { G, plane, clamp } from './state.js';

const CREAM = '#f2e3c8', TEAL = '#17616b', TEAL_D = '#0e454e', EMBER = '#e0662f', INK = '#23232e';

function shape(ctx, pts, fill, stroke) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke(); }
}
function curve(ctx, fn, fill) { ctx.beginPath(); fn(); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }

export function drawAircraft(ctx, W, H) {
  const p = plane;
  const s = H / 720 * 0.76;
  // She sits low in the frame and leans into the turn; the camera lags behind.
  const cx = W / 2 + Math.sin(p.bank) * 26 * s;
  const cy = H * 0.705 + p.pitch * 90 * s + Math.sin(G.time * 2.1) * 3 * s;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.58);
  ctx.scale(s, s);
  // Soft shadow of the airframe on nothing at all — just contact shading.
  const propSpin = G.time * (14 + p.throttle * 40);

  // Floats first: long teal pontoons slung under the wings on struts.
  for (const side of [-1, 1]) {
    const fx = side * 92;
    ctx.strokeStyle = '#3a3a46'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const [x1, y1, x2, y2] of [[side * 26, -6, fx, 30], [side * 20, 44, fx, 62], [side * 120, -34, fx, 26]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    const g = ctx.createLinearGradient(fx - 17, 0, fx + 17, 0);
    g.addColorStop(0, TEAL_D); g.addColorStop(0.38, '#2a7d88'); g.addColorStop(0.62, TEAL); g.addColorStop(1, '#0a343c');
    curve(ctx, () => {
      ctx.moveTo(fx, -96);
      ctx.bezierCurveTo(fx + 17, -70, fx + 16, 10, fx + 11, 84);
      ctx.bezierCurveTo(fx + 7, 116, fx - 7, 116, fx - 11, 84);
      ctx.bezierCurveTo(fx - 16, 10, fx - 17, -70, fx, -96);
    }, g);
    ctx.fillStyle = EMBER; // step and stripe
    ctx.fillRect(fx - 13, 34, 26, 9);
    ctx.fillStyle = 'rgba(255,190,120,0.55)';
    ctx.fillRect(fx - 10, -78, 5, 150);
  }

  // Wings: broad, slightly swept, cream tops with teal tips and ember bands.
  for (const side of [-1, 1]) {
    const tipX = side * 322, rootLead = -64, rootTrail = 26, tipLead = -88, tipTrail = -30;
    const g = ctx.createLinearGradient(0, tipLead, 0, rootTrail);
    g.addColorStop(0, '#f8ecd4'); g.addColorStop(0.5, CREAM); g.addColorStop(1, '#cbb294');
    shape(ctx, [[side * 18, rootLead], [side * 300, tipLead + 4], [tipX, tipLead + 16],
      [tipX - side * 6, tipTrail], [side * 20, rootTrail]], g, 'rgba(70,58,60,0.55)');
    // Teal tip and ember band, clipped to the wing's own planform.
    ctx.save();
    ctx.beginPath();
    [[side * 18, rootLead], [side * 300, tipLead + 4], [tipX, tipLead + 16], [tipX - side * 6, tipTrail], [side * 20, rootTrail]]
      .forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = TEAL; ctx.fillRect(side > 0 ? 262 : -330, -110, 68, 160);
    ctx.fillStyle = EMBER; ctx.fillRect(side > 0 ? 244 : -262, -110, 18, 160);
    // Ribs and the aileron hinge line.
    ctx.strokeStyle = 'rgba(120,96,80,0.35)'; ctx.lineWidth = 1.4;
    for (let i = 1; i < 12; i++) {
      const x = side * (30 + i * 24);
      ctx.beginPath(); ctx.moveTo(x, -92); ctx.lineTo(x - side * 8, 34); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(70,58,60,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 120, 2); ctx.lineTo(side * 316, -42); ctx.stroke();
    // Registration on the right wing, courier roundel on the left.
    if (side > 0) {
      ctx.save(); ctx.translate(178, -26); ctx.rotate(-0.055);
      ctx.fillStyle = TEAL_D; ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('E M - 7', 0, 10); ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(-176, -38, 27, 0, 7); ctx.fillStyle = TEAL; ctx.fill();
      ctx.beginPath(); ctx.arc(-176, -38, 19, 0, 7); ctx.fillStyle = '#f4e6cc'; ctx.fill();
      ctx.beginPath(); ctx.arc(-176, -38, 10.5, 0, 7); ctx.fillStyle = EMBER; ctx.fill();
    }
    // Sunset washes the left wing; the right falls into plum shade.
    ctx.fillStyle = side < 0 ? 'rgba(255,168,96,0.30)' : 'rgba(70,60,110,0.20)';
    ctx.fillRect(side > 0 ? 0 : -330, -110, 330, 160);
    ctx.restore();
    // Navigation light at the tip.
    const nav = side < 0 ? '255,70,60' : '70,255,150';
    const blink = (G.time * 1.4) % 1 < 0.75 ? 1 : 0.25;
    const ng = ctx.createRadialGradient(tipX, tipLead + 24, 0, tipX, tipLead + 24, 22);
    ng.addColorStop(0, `rgba(${nav},${blink})`); ng.addColorStop(1, `rgba(${nav},0)`);
    ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(tipX, tipLead + 24, 22, 0, 7); ctx.fill();
  }

  // Tailplane in the foreground, then the fuselage running away to the nose.
  for (const side of [-1, 1]) {
    const g = ctx.createLinearGradient(0, 108, 0, 168);
    g.addColorStop(0, '#f4e6cc'); g.addColorStop(1, '#bfa586');
    shape(ctx, [[side * 10, 116], [side * 128, 100], [side * 138, 116], [side * 132, 140], [side * 12, 162]], g, 'rgba(70,58,60,0.55)');
    ctx.fillStyle = TEAL;
    shape(ctx, [[side * 104, 104], [side * 128, 100], [side * 138, 116], [side * 132, 140], [side * 106, 144]], TEAL);
  }
  const fg = ctx.createLinearGradient(-46, 0, 46, 0);
  fg.addColorStop(0, '#a98f72'); fg.addColorStop(0.22, '#e9d6b6'); fg.addColorStop(0.46, '#faf0da');
  fg.addColorStop(0.72, '#d9c2a0'); fg.addColorStop(1, '#8d7a86');
  curve(ctx, () => {
    ctx.moveTo(0, -196);
    ctx.bezierCurveTo(34, -190, 44, -140, 42, -70);
    ctx.bezierCurveTo(40, 10, 30, 90, 15, 158);
    ctx.bezierCurveTo(9, 182, -9, 182, -15, 158);
    ctx.bezierCurveTo(-30, 90, -40, 10, -42, -70);
    ctx.bezierCurveTo(-44, -140, -34, -190, 0, -196);
  }, fg);
  // Cheatline sweeping from cowling to tail.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = EMBER; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 36, -128);
    ctx.bezierCurveTo(side * 40, -40, side * 30, 60, side * 13, 150);
    ctx.stroke();
    ctx.strokeStyle = TEAL; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(side * 33, -124);
    ctx.bezierCurveTo(side * 37, -40, side * 27, 58, side * 11, 146);
    ctx.stroke();
  }
  // Vertical fin, tall and teal, with the ember sun of the courier line.
  const finG = ctx.createLinearGradient(-8, 60, 10, 190);
  finG.addColorStop(0, '#1d6a74'); finG.addColorStop(1, TEAL_D);
  curve(ctx, () => {
    ctx.moveTo(-4, 196);
    ctx.bezierCurveTo(-7, 140, -6, 96, -2, 66);
    ctx.bezierCurveTo(1, 52, 7, 52, 9, 70);
    ctx.bezierCurveTo(11, 120, 10, 164, 7, 196);
    ctx.closePath();
  }, finG);
  ctx.fillStyle = EMBER;
  ctx.beginPath(); ctx.ellipse(2, 128, 5.5, 17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.ellipse(2, 128, 2.6, 9, 0, 0, 7); ctx.fill();

  // Cabin glass: deep teal, holding the whole sunset in one highlight.
  const glass = ctx.createLinearGradient(-30, -120, 30, -10);
  glass.addColorStop(0, '#f2a56b'); glass.addColorStop(0.28, '#5d7d8c');
  glass.addColorStop(0.55, '#17323e'); glass.addColorStop(1, '#0d212c');
  curve(ctx, () => {
    ctx.moveTo(0, -128);
    ctx.bezierCurveTo(27, -124, 33, -92, 31, -48);
    ctx.bezierCurveTo(29, -12, 18, 6, 0, 8);
    ctx.bezierCurveTo(-18, 6, -29, -12, -31, -48);
    ctx.bezierCurveTo(-33, -92, -27, -124, 0, -128);
  }, glass);
  ctx.strokeStyle = 'rgba(240,228,204,0.85)'; ctx.lineWidth = 3;
  for (const y of [-96, -58, -20]) { ctx.beginPath(); ctx.moveTo(-31, y + 6); ctx.quadraticCurveTo(0, y - 6, 31, y + 6); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, -128); ctx.lineTo(0, 6); ctx.stroke();
  ctx.fillStyle = 'rgba(255,214,160,0.75)';
  ctx.beginPath(); ctx.ellipse(-13, -92, 6, 26, 0.22, 0, 7); ctx.fill();

  // Radial cowling and the propeller disc, blurred by throttle.
  const cg = ctx.createRadialGradient(-8, -186, 4, 0, -178, 46);
  cg.addColorStop(0, '#2a7d88'); cg.addColorStop(0.6, TEAL); cg.addColorStop(1, '#0a343c');
  ctx.beginPath(); ctx.ellipse(0, -176, 40, 30, 0, 0, 7); ctx.fillStyle = cg; ctx.fill();
  ctx.fillStyle = 'rgba(20,20,28,0.85)';
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * 27, -178 + Math.sin(a) * 18, 5.5, 4, a, 0, 7); ctx.fill();
  }
  const blur = clamp(p.throttle + p.speed / 120, 0.15, 1);
  ctx.save();
  ctx.translate(0, -202);
  ctx.scale(1, 0.30);
  const pg = ctx.createRadialGradient(0, 0, 8, 0, 0, 118);
  pg.addColorStop(0, 'rgba(40,36,44,0.12)'); pg.addColorStop(0.78, `rgba(46,42,52,${0.30 * blur})`);
  pg.addColorStop(0.96, `rgba(230,200,170,${0.5 * blur})`); pg.addColorStop(1, 'rgba(230,200,170,0)');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, 118, 0, 7); ctx.fill();
  ctx.rotate(propSpin);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI * 2 / 3);
    ctx.fillStyle = `rgba(36,32,42,${0.85 - blur * 0.55})`;
    curve(ctx, () => {
      ctx.moveTo(-6, -8); ctx.bezierCurveTo(-11, -50, -8, -92, -2, -114);
      ctx.bezierCurveTo(5, -92, 8, -50, 6, -8); ctx.closePath();
    }, ctx.fillStyle);
    ctx.fillStyle = '#e8b64d'; ctx.fillRect(-6, -114, 10, 12);
  }
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, -202, 13, 9, 0, 0, 7);
  ctx.fillStyle = EMBER; ctx.fill();
  ctx.beginPath(); ctx.ellipse(-3, -205, 5, 3.4, -0.4, 0, 7);
  ctx.fillStyle = 'rgba(255,214,170,0.9)'; ctx.fill();

  // Exhaust shimmer and wingtip ribbons when she's working hard in a turn.
  if (Math.abs(p.bank) > 0.35 && p.speed > 40) {
    ctx.strokeStyle = 'rgba(250,238,224,0.55)'; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(side * 318, -58);
      ctx.bezierCurveTo(side * 330, 10, side * 306, 90, side * 326, 190);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(250,238,224,0.28)'; ctx.lineWidth = 9;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(250,238,224,0.55)';
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- cockpit

function gauge(ctx, x, y, r, label, draw) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r * 1.12);
  g.addColorStop(0, '#4a4a58'); g.addColorStop(0.8, '#26262f'); g.addColorStop(1, '#14141b');
  ctx.beginPath(); ctx.arc(x, y, r * 1.10, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  const face = ctx.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r);
  face.addColorStop(0, '#232833'); face.addColorStop(1, '#0e1119');
  ctx.fillStyle = face; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  draw(x, y, r);
  // Glass: one diagonal sheen and the sunset sitting in every dial.
  const sheen = ctx.createLinearGradient(x - r, y - r, x + r * 0.4, y + r * 0.2);
  sheen.addColorStop(0, 'rgba(255,190,130,0.20)'); sheen.addColorStop(0.5, 'rgba(200,220,255,0.05)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.fillStyle = '#cbbfa8'; ctx.font = `600 ${r * 0.20}px system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 1.34);
  // Screws.
  ctx.fillStyle = '#6a6a78';
  for (const a of [0.7, 2.4, 3.9, 5.6]) {
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 1.10, y + Math.sin(a) * r * 1.10, r * 0.055, 0, 7); ctx.fill();
  }
}
function needle(ctx, x, y, r, a, col = '#ffb54d', len = 0.82) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-r * 0.045, r * 0.16); ctx.lineTo(r * 0.045, r * 0.16); ctx.lineTo(0, -r * len); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, 7); ctx.fillStyle = '#d8cbb2'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * 0.06, 0, 7); ctx.fillStyle = INK; ctx.fill();
}
function ticks(ctx, x, y, r, n, a0, a1, labels, arcs = []) {
  for (const [t0, t1, col] of arcs) {
    ctx.strokeStyle = col; ctx.lineWidth = r * 0.10;
    ctx.beginPath(); ctx.arc(x, y, r * 0.86, a0 + (a1 - a0) * t0 - Math.PI / 2, a0 + (a1 - a0) * t1 - Math.PI / 2); ctx.stroke();
  }
  ctx.fillStyle = '#e8dfca'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n;
    const major = i % (n > 12 ? 2 : 1) === 0;
    ctx.strokeStyle = '#e8dfca'; ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * r * (major ? 0.76 : 0.82), y - Math.cos(a) * r * (major ? 0.76 : 0.82));
    ctx.lineTo(x + Math.sin(a) * r * 0.92, y - Math.cos(a) * r * 0.92);
    ctx.stroke();
    if (labels && labels[i] !== undefined) {
      ctx.font = `700 ${r * 0.24}px system-ui, sans-serif`;
      ctx.fillText(labels[i], x + Math.sin(a) * r * 0.60, y - Math.cos(a) * r * 0.60);
    }
  }
  ctx.textBaseline = 'alphabetic';
}

export function drawCockpit(ctx, W, H) {
  const p = plane, s = H / 720;
  const panelY = H * 0.665;
  // Cowling hump and the propeller arc above the glareshield.
  const cg = ctx.createLinearGradient(0, H * 0.52, 0, panelY + 30 * s);
  cg.addColorStop(0, '#2a7d88'); cg.addColorStop(0.55, TEAL); cg.addColorStop(1, '#0c3a42');
  curve(ctx, () => {
    ctx.moveTo(W * 0.395, panelY + 26 * s);
    ctx.bezierCurveTo(W * 0.38, H * 0.585, W * 0.45, H * 0.562, W / 2, H * 0.560);
    ctx.bezierCurveTo(W * 0.55, H * 0.562, W * 0.585, H * 0.585, W * 0.605, panelY + 26 * s);
    ctx.closePath();
  }, cg);
  ctx.fillStyle = 'rgba(255,176,104,0.5)';
  ctx.beginPath(); ctx.ellipse(W * 0.47, H * 0.575, W * 0.055, 7 * s, -0.10, 0, 7); ctx.fill();
  const blur = clamp(p.throttle + p.speed / 130, 0.12, 1);
  ctx.save();
  ctx.translate(W / 2, H * 0.555);
  const pg = ctx.createRadialGradient(0, 0, H * 0.06, 0, 0, H * 0.47);
  pg.addColorStop(0, 'rgba(40,36,44,0)'); pg.addColorStop(0.82, `rgba(46,42,52,${0.16 * blur})`);
  pg.addColorStop(0.97, `rgba(235,205,175,${0.42 * blur})`); pg.addColorStop(1, 'rgba(235,205,175,0)');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, H * 0.47, 0, 7); ctx.fill();
  ctx.rotate(G.time * (10 + p.throttle * 34));
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI * 2 / 3);
    ctx.fillStyle = `rgba(36,32,42,${0.55 - blur * 0.48})`;
    ctx.beginPath();
    ctx.moveTo(-7 * s, 0); ctx.bezierCurveTo(-13 * s, -H * 0.2, -9 * s, -H * 0.4, 0, -H * 0.46);
    ctx.bezierCurveTo(9 * s, -H * 0.4, 12 * s, -H * 0.2, 7 * s, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Windshield pillars and the centre post, cream-painted and riveted.
  for (const side of [-1, 1]) {
    const g = ctx.createLinearGradient(side < 0 ? 0 : W, 0, W / 2, 0);
    g.addColorStop(0, '#191922'); g.addColorStop(1, '#33333f');
    shape(ctx, side < 0
      ? [[0, 0], [W * 0.085, 0], [W * 0.155, panelY + 40 * s], [0, panelY + 90 * s]]
      : [[W, 0], [W * 0.915, 0], [W * 0.845, panelY + 40 * s], [W, panelY + 90 * s]], g);
    ctx.strokeStyle = 'rgba(255,190,130,0.55)'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(side < 0 ? W * 0.085 : W * 0.915, 0);
    ctx.lineTo(side < 0 ? W * 0.155 : W * 0.845, panelY + 40 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#20202a';
  ctx.fillRect(0, 0, W, H * 0.045);
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7 * s, 0); ctx.lineTo(W / 2 + 7 * s, 0);
  ctx.lineTo(W / 2 + 4 * s, H * 0.13); ctx.lineTo(W / 2 - 4 * s, H * 0.13);
  ctx.closePath(); ctx.fill();
  // Magnetic compass on the centre post.
  const hdg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.085, 30 * s, 0, 7); ctx.fillStyle = '#14141b'; ctx.fill();
  ctx.beginPath(); ctx.arc(W / 2, H * 0.085, 25 * s, 0, 7); ctx.fillStyle = '#1d2431'; ctx.fill();
  ctx.fillStyle = '#ffe1a8'; ctx.font = `700 ${17 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(hdg)).padStart(3, '0') + '°', W / 2, H * 0.085 + 6 * s);
  ctx.fillStyle = EMBER;
  ctx.beginPath(); ctx.moveTo(W / 2 - 5 * s, H * 0.085 - 30 * s); ctx.lineTo(W / 2 + 5 * s, H * 0.085 - 30 * s); ctx.lineTo(W / 2, H * 0.085 - 20 * s); ctx.closePath(); ctx.fill();

  // Panel: wrinkle-black metal under a leather glareshield.
  const pg2 = ctx.createLinearGradient(0, panelY, 0, H);
  pg2.addColorStop(0, '#2e2e3a'); pg2.addColorStop(0.25, '#23232e'); pg2.addColorStop(1, '#13131a');
  ctx.fillStyle = pg2; ctx.fillRect(0, panelY + 16 * s, W, H - panelY);
  const leather = ctx.createLinearGradient(0, panelY - 14 * s, 0, panelY + 30 * s);
  leather.addColorStop(0, '#5a4038'); leather.addColorStop(0.35, '#3d2c2c'); leather.addColorStop(1, '#1e1719');
  curve(ctx, () => {
    ctx.moveTo(-20, panelY + 34 * s);
    ctx.bezierCurveTo(W * 0.22, panelY - 16 * s, W * 0.36, panelY - 6 * s, W / 2, panelY - 4 * s);
    ctx.bezierCurveTo(W * 0.64, panelY - 6 * s, W * 0.78, panelY - 16 * s, W + 20, panelY + 34 * s);
    ctx.lineTo(W + 20, panelY + 46 * s); ctx.lineTo(-20, panelY + 46 * s); ctx.closePath();
  }, leather);
  ctx.strokeStyle = 'rgba(255,190,130,0.6)'; ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(-20, panelY + 32 * s);
  ctx.bezierCurveTo(W * 0.22, panelY - 18 * s, W * 0.36, panelY - 8 * s, W / 2, panelY - 6 * s);
  ctx.bezierCurveTo(W * 0.64, panelY - 8 * s, W * 0.78, panelY - 18 * s, W + 20, panelY + 32 * s);
  ctx.stroke();

  const knots = p.speed * 1.944, feet = p.y * 3.281;
  const gy = panelY + 102 * s, r = 58 * s;
  const xs = [0.19, 0.32, 0.45, 0.58, 0.71].map((t) => W * t);
  gauge(ctx, xs[0], gy, r, 'AIRSPEED · KT', (x, y, rr) => {
    ticks(ctx, x, y, rr, 16, -2.35, 2.35, { 0: '0', 2: '40', 4: '60', 6: '80', 8: '100', 10: '120', 12: '140', 14: '160', 16: '180' },
      [[0.16, 0.30, '#e8e2d4'], [0.30, 0.78, '#4da86a'], [0.78, 0.92, '#e8b64d'], [0.92, 0.95, '#d94f3d']]);
    needle(ctx, x, y, rr, -2.35 + clamp(knots / 180, 0, 1) * 4.7);
  });
  gauge(ctx, xs[1], gy, r, 'ATTITUDE', (x, y, rr) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-p.bank);
    const off = clamp(p.pitch, -0.6, 0.6) * rr * 1.1;
    ctx.fillStyle = '#3d6d96'; ctx.fillRect(-rr, -rr * 1.6 + off, rr * 2, rr * 1.6);
    ctx.fillStyle = '#7a5a3c'; ctx.fillRect(-rr, off, rr * 2, rr * 1.6);
    ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-rr, off); ctx.lineTo(rr, off); ctx.stroke();
    ctx.lineWidth = 1.6;
    for (const d of [-0.42, -0.21, 0.21, 0.42]) {
      ctx.beginPath(); ctx.moveTo(-rr * 0.22, off + d * rr); ctx.lineTo(rr * 0.22, off + d * rr); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#ffb54d'; ctx.lineWidth = 4.5 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - rr * 0.62, y); ctx.lineTo(x - rr * 0.18, y); ctx.lineTo(x - rr * 0.18, y + rr * 0.10);
    ctx.moveTo(x + rr * 0.62, y); ctx.lineTo(x + rr * 0.18, y); ctx.lineTo(x + rr * 0.18, y + rr * 0.10); ctx.stroke();
    ctx.fillStyle = '#ffb54d'; ctx.beginPath(); ctx.arc(x, y, 4.5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.moveTo(x - 7 * s, y - rr * 0.98); ctx.lineTo(x + 7 * s, y - rr * 0.98); ctx.lineTo(x, y - rr * 0.82); ctx.closePath(); ctx.fill();
  });
  gauge(ctx, xs[2], gy, r, 'ALTIMETER · FT', (x, y, rr) => {
    ticks(ctx, x, y, rr, 10, 0, Math.PI * 2, { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9' });
    needle(ctx, x, y, rr, (feet / 10000) * Math.PI * 2, '#e8dfca', 0.5);
    needle(ctx, x, y, rr, ((feet % 1000) / 1000) * Math.PI * 2);
    ctx.fillStyle = '#0e1119'; ctx.fillRect(x - rr * 0.34, y + rr * 0.34, rr * 0.68, rr * 0.30);
    ctx.strokeStyle = '#5a5a68'; ctx.strokeRect(x - rr * 0.34, y + rr * 0.34, rr * 0.68, rr * 0.30);
    ctx.fillStyle = '#ffe1a8'; ctx.font = `700 ${rr * 0.24}px ui-monospace, monospace`; ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(feet)), x, y + rr * 0.58);
  });
  gauge(ctx, xs[3], gy, r, 'HEADING', (x, y, rr) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-p.heading);
    const names = { 0: 'N', 3: '3', 6: '6', 9: 'E', 12: '12', 15: '15', 18: 'S', 21: '21', 24: '24', 27: 'W', 30: '30', 33: '33' };
    ticks(ctx, 0, 0, rr, 36, 0, Math.PI * 2, names);
    ctx.restore();
    ctx.strokeStyle = '#ffb54d'; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - rr * 0.34); ctx.lineTo(x, y + rr * 0.38);
    ctx.moveTo(x - rr * 0.34, y - rr * 0.02); ctx.lineTo(x + rr * 0.34, y - rr * 0.02);
    ctx.moveTo(x - rr * 0.16, y + rr * 0.36); ctx.lineTo(x + rr * 0.16, y + rr * 0.36);
    ctx.stroke();
    ctx.fillStyle = EMBER;
    ctx.beginPath(); ctx.moveTo(x - 7 * s, y - rr * 0.99); ctx.lineTo(x + 7 * s, y - rr * 0.99); ctx.lineTo(x, y - rr * 0.80); ctx.closePath(); ctx.fill();
  });
  gauge(ctx, xs[4], gy, r, 'VERT SPEED', (x, y, rr) => {
    ticks(ctx, x, y, rr, 8, -Math.PI / 2 - 2.2, -Math.PI / 2 + 2.2, { 0: '20', 2: '10', 4: '0', 6: '10', 8: '20' });
    needle(ctx, x, y, rr, -Math.PI / 2 + clamp(p.vspeed * 3.281 * 0.6 / 2000, -1, 1) * 2.2);
    ctx.fillStyle = '#9a927f'; ctx.font = `600 ${rr * 0.16}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText('100 FT/MIN', x, y + rr * 0.52);
  });

  // Engine cluster, fuel, and the throttle quadrant on the right.
  const ex = W * 0.862;
  gauge(ctx, ex, gy - 34 * s, 40 * s, 'RPM', (x, y, rr) => {
    ticks(ctx, x, y, rr, 10, -2.2, 2.2, { 0: '0', 2: '10', 4: '15', 6: '20', 8: '25', 10: '30' }, [[0.55, 0.88, '#4da86a'], [0.9, 0.94, '#d94f3d']]);
    needle(ctx, x, y, rr, -2.2 + clamp(0.18 + p.throttle * 0.78 + Math.sin(G.time * 31) * 0.006, 0, 1) * 4.4);
  });
  gauge(ctx, ex, gy + 72 * s, 40 * s, 'FUEL', (x, y, rr) => {
    ticks(ctx, x, y, rr, 8, -2.0, 2.0, { 0: 'E', 4: '½', 8: 'F' }, [[0, 0.14, '#d94f3d']]);
    needle(ctx, x, y, rr, -2.0 + clamp(p.fuel / 100, 0, 1) * 4.0);
  });
  // Warning lamps that mean it.
  const lamps = [['STALL', p.stalled, '#ff5040'], ['FUEL', p.fuel < 14, '#ffb54d'], ['FLAPS', !!p.flaps, '#7dd88a'], ['HULL', p.damage > 35, '#ff5040']];
  lamps.forEach(([name, on, col], i) => {
    const x = W * 0.085, y = panelY + (66 + i * 40) * s;
    ctx.fillStyle = '#17171f';
    ctx.beginPath(); ctx.roundRect(x - 44 * s, y - 14 * s, 88 * s, 28 * s, 6 * s); ctx.fill();
    ctx.strokeStyle = '#3c3c4a'; ctx.stroke();
    if (on) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 52 * s);
      g.addColorStop(0, col + 'cc'); g.addColorStop(1, col + '00');
      ctx.fillStyle = g; ctx.fillRect(x - 52 * s, y - 30 * s, 104 * s, 60 * s);
    }
    ctx.fillStyle = on ? '#fff3da' : '#5c5c6a';
    ctx.font = `800 ${15 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(name, x, y + 5 * s);
  });
  // Yoke, turning with the bank, and the brass plaque every courier touches.
  ctx.save();
  ctx.translate(W * 0.465, H + 26 * s);
  ctx.rotate(p.bank * 0.7);
  ctx.strokeStyle = '#17171f'; ctx.lineWidth = 17 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -86 * s); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-86 * s, -140 * s);
  ctx.bezierCurveTo(-88 * s, -96 * s, -40 * s, -84 * s, 0, -86 * s);
  ctx.bezierCurveTo(40 * s, -84 * s, 88 * s, -96 * s, 86 * s, -140 * s);
  ctx.stroke();
  ctx.strokeStyle = '#33333f'; ctx.lineWidth = 11 * s;
  ctx.beginPath();
  ctx.moveTo(-86 * s, -140 * s);
  ctx.bezierCurveTo(-88 * s, -96 * s, -40 * s, -84 * s, 0, -86 * s);
  ctx.bezierCurveTo(40 * s, -84 * s, 88 * s, -96 * s, 86 * s, -140 * s);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -88 * s, 21 * s, 0, 7); ctx.fillStyle = TEAL; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -88 * s, 12 * s, 0, 7); ctx.fillStyle = EMBER; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#8a6f3f';
  ctx.beginPath(); ctx.roundRect(W * 0.775, H - 44 * s, 168 * s, 30 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#2e2415'; ctx.font = `700 ${13.5 * s}px Georgia, serif`; ctx.textAlign = 'center';
  ctx.fillText('EMBER ISLES COURIER · EM-7', W * 0.775 + 84 * s, H - 24 * s);
}
