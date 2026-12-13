// Procedural WebAudio sound: no audio files, everything is synthesised.
// Every public function is safe to call before the first user gesture.

let ctx = null;
let master = null;
let muted = false;
let ambienceNodes = null;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  const c = ensureContext(); if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, filterFreq, gain = 0.25, delay = 0, type = 'lowpass') {
  const c = ensureContext(); if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buffer;
  const filter = c.createBiquadFilter(); filter.type = type; filter.frequency.value = filterFreq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t0);
}

export function playCastWhoosh() { noiseBurst(0.35, 1600, 0.12, 0, 'bandpass'); }
export function playSplash(big = false) {
  noiseBurst(big ? 0.5 : 0.28, big ? 700 : 1100, big ? 0.4 : 0.22);
  tone(big ? 180 : 320, 0.22, 'sine', 0.1, 90);
}
export function playNibble() { tone(880, 0.07, 'triangle', 0.08); }
export function playBiteAlarm() {
  tone(1180, 0.12, 'square', 0.07);
  tone(1560, 0.16, 'square', 0.07, null, 0.1);
}
export function playHookSet(perfect = false) {
  noiseBurst(0.15, 2200, 0.18, 0, 'highpass');
  tone(perfect ? 990 : 660, 0.18, 'triangle', 0.16, perfect ? 1480 : 880);
}
export function playReelClick() { tone(1900 + Math.random() * 500, 0.03, 'square', 0.025); }
export function playLineStrain() { tone(140, 0.2, 'sawtooth', 0.05, 210); }
export function playLineSnap() {
  noiseBurst(0.12, 3000, 0.3, 0, 'highpass');
  tone(720, 0.3, 'triangle', 0.14, 160);
}
export function playCatchJingle(rarity = 'common') {
  const base = { common: 523, uncommon: 587, rare: 659, epic: 784, legendary: 880 }[rarity] || 523;
  [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, 0.34, 'triangle', 0.16, null, i * 0.11));
  if (rarity === 'legendary' || rarity === 'epic') {
    [2.5, 3].forEach((m, i) => tone(base * m, 0.5, 'sine', 0.14, null, 0.46 + i * 0.14));
  }
}
export function playCoin() { tone(1568, 0.09, 'square', 0.06); tone(2093, 0.16, 'square', 0.06, null, 0.07); }
export function playLevelUp() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.13)); }
export function playUiClick() { tone(740, 0.05, 'triangle', 0.06); }
export function playQuestDone() { [784, 988, 1319].forEach((f, i) => tone(f, 0.3, 'sine', 0.14, null, i * 0.1)); }

export function startAmbience(rainy = false) {
  const c = ensureContext(); if (!c || ambienceNodes) return;
  const len = c.sampleRate * 3;
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; data[i] = last * 3.2; }
  const src = c.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = rainy ? 1400 : 520;
  const g = c.createGain(); g.gain.value = rainy ? 0.16 : 0.1;
  const lfo = c.createOscillator(); lfo.frequency.value = 0.14;
  const lfoGain = c.createGain(); lfoGain.gain.value = 0.045;
  lfo.connect(lfoGain); lfoGain.connect(g.gain);
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(); lfo.start();
  ambienceNodes = { src, lfo, g, filter };
}
export function setAmbienceRain(rainy) {
  if (!ambienceNodes) return;
  ambienceNodes.filter.frequency.value = rainy ? 1400 : 520;
  ambienceNodes.g.gain.value = rainy ? 0.16 : 0.1;
}
