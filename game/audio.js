// Synthesised sound for Lentera Labirin: every effect is a small WebAudio
// oscillator figure made at run time — no audio files, no network. Sound
// starts on the first input (browser rule) and M or the button mutes it.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gainPeak, when, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (when ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playStep() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.05); }
export function playBump() { tone(90, 0.09, 'square', 0.06, 0, 60); }
export function playLocked() { tone(140, 0.1, 'square', 0.07); tone(110, 0.12, 'square', 0.07, 0.09); }
export function playKey() { tone(880, 0.09, 'sine', 0.09); tone(1318, 0.14, 'sine', 0.09, 0.07); }
export function playUnlock() { tone(523, 0.09, 'triangle', 0.09); tone(784, 0.16, 'triangle', 0.1, 0.08); }
export function playDeadEnd() { tone(220, 0.16, 'sawtooth', 0.05, 0, 150); }
export function playWin() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, i * 0.11));
  tone(1318, 0.4, 'sine', 0.08, 0.46);
}
