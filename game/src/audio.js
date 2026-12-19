// A radial engine, wind over the wires and a soft marimba of an evening —
// all synthesised in WebAudio, because the game ships no asset files at all.

import { G, plane, clamp } from './state.js';

let ac = null, engine, engineGain, windGain, master, nextNote = 0, step = 0;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; // D major pentatonic-ish, unhurried

export function startAudio() {
  if (ac) { ac.resume?.(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
  // Engine: two detuned saws through a lowpass that opens with the throttle.
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420; filter.Q.value = 2.2;
  engineGain = ac.createGain(); engineGain.gain.value = 0;
  engine = [0, 7].map((detune) => {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 58; o.detune.value = detune;
    o.connect(filter); o.start(); return o;
  });
  engine.filter = filter;
  filter.connect(engineGain); engineGain.connect(master);
  // Wind: filtered noise that rises with airspeed.
  const len = ac.sampleRate * 2;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = last * 0.94 + (Math.random() * 2 - 1) * 0.14; d[i] = last * 2.4; }
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 0.5;
  windGain = ac.createGain(); windGain.gain.value = 0;
  src.connect(bp); bp.connect(windGain); windGain.connect(master); src.start();
}

export function updateAudio() {
  if (!ac) return;
  const t = ac.currentTime;
  const flying = G.screen === 'flying' && !G.muted;
  const rpm = 46 + plane.throttle * 62 + plane.speed * 0.12;
  engine.forEach((o, i) => o.frequency.setTargetAtTime(rpm * (i ? 1.5 : 1), t, 0.08));
  engine.filter.frequency.setTargetAtTime(300 + plane.throttle * 760, t, 0.1);
  engineGain.gain.setTargetAtTime(flying ? 0.05 + plane.throttle * 0.10 : 0, t, 0.15);
  windGain.gain.setTargetAtTime(flying ? clamp((plane.speed - 18) / 300, 0, 0.20) : 0.015, t, 0.2);
  // The evening tune: sparse marimba notes, never in a hurry, quieter in a stall.
  if (!G.muted && t > nextNote) {
    nextNote = t + 0.62 + Math.random() * 0.5;
    if (Math.random() < 0.78) {
      const n = SCALE[(Math.sin(step * 1.7) * 3.4 + 3.6 + Math.random() * 1.6) | 0] ?? 0;
      pluck(293.66 * Math.pow(2, n / 12), plane.stalled ? 0.02 : 0.075);
      if (step % 8 === 0) pluck(146.83, 0.06, 2.6); // the bass walks home
    }
    step++;
  }
}

function pluck(freq, vol, decay = 1.4) {
  const t = ac.currentTime;
  const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
  const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 4.02;
  const g = ac.createGain(), g2 = ac.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + decay);
  g2.gain.setValueAtTime(vol * 0.35, t); g2.gain.exponentialRampToValueAtTime(0.0004, t + 0.18);
  o.connect(g); o2.connect(g2); g.connect(master); g2.connect(master);
  o.start(t); o2.start(t); o.stop(t + decay); o2.stop(t + 0.3);
}
export function chime(good = true) {
  if (!ac || G.muted) return;
  [0, 4, 7].forEach((n, i) => setTimeout(() => pluck(587.33 * Math.pow(2, (good ? n : -n) / 12), 0.09), i * 70));
}
