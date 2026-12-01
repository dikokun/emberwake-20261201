// Emberwake — sound, synthesized in code. No audio assets exist in this
// game: every effect is an oscillator or a shaped noise burst through one
// master gain, created lazily on the first user gesture (the click or key
// that leaves the title screen), because browsers refuse sound before
// one. M toggles the whole bog silent or back.

let ctx = null;
let master = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  window.__audioCtxState = ctx.state;
  ctx.onstatechange = () => { window.__audioCtxState = ctx.state; };
  master = ctx.createGain();
  master.gain.value = 0.16;
  master.connect(ctx.destination);
}

// A browser only lets sound start inside a real input handler — a
// context created or resumed from the animation loop stays suspended
// forever. So the context is armed here, on the window's own key and
// pointer events, where the gesture actually lives.
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', initAudio);
  window.addEventListener('keydown', initAudio);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 1, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 1, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export const sfx = {
  gather() { tone(660, 0.09, 'triangle', 0.5); tone(990, 0.12, 'triangle', 0.4, null, 0.07); },
  craft() { noise(0.08, 0.5, 500); tone(196, 0.16, 'triangle', 0.7); tone(392, 0.2, 'sine', 0.5, null, 0.09); },
  place() { tone(146, 0.22, 'triangle', 0.8, 98); noise(0.15, 0.4, 300, 0.02); },
  swing() { noise(0.11, 0.55, 2400); },
  hit() { noise(0.07, 0.7, 900); tone(220, 0.08, 'square', 0.35, 160); },
  hurt() { tone(130, 0.2, 'sawtooth', 0.55, 82); noise(0.12, 0.4, 400); },
  eat() { tone(300, 0.07, 'triangle', 0.5, 380); tone(340, 0.09, 'triangle', 0.5, 430, 0.08); },
  lantern() { tone(1180, 0.06, 'sine', 0.3); noise(0.05, 0.25, 3000); },
  dawn() { tone(523, 0.35, 'sine', 0.45); tone(659, 0.35, 'sine', 0.4, null, 0.14); tone(784, 0.5, 'sine', 0.4, null, 0.28); },
  nightfall() { tone(220, 0.7, 'sine', 0.5, 146); tone(110, 0.9, 'triangle', 0.4, 98, 0.1); },
  won() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.5, null, i * 0.16)); },
  crack() { noise(0.28, 0.9, 500); tone(90, 0.3, 'triangle', 0.7, 55); noise(0.18, 0.6, 900, 0.06); },
  over() { tone(196, 1.1, 'sawtooth', 0.4, 49); tone(98, 1.3, 'sine', 0.5, 41, 0.1); },
};
