// LANTERN LINE sound: tiny WebAudio bells and thuds, generated live.
// No audio files, no network — the canal bell is two sine partials.

let ctx = null;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, gain, type) {
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  const t = ac.currentTime + start;
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playCue(name) {
  try {
    if (name === 'select') tone(660, 0, 0.08, 0.05, 'triangle');
    else if (name === 'move') { tone(330, 0, 0.07, 0.04, 'triangle'); tone(392, 0.06, 0.07, 0.04, 'triangle'); }
    else if (name === 'hit') { tone(140, 0, 0.16, 0.14, 'square'); tone(90, 0.02, 0.2, 0.1, 'sine'); }
    else if (name === 'miss') tone(880, 0, 0.12, 0.04, 'sawtooth');
    else if (name === 'heal') { tone(523, 0, 0.14, 0.06); tone(784, 0.1, 0.2, 0.06); }
    else if (name === 'bell') { tone(392, 0, 0.7, 0.1); tone(587, 0, 0.5, 0.05); tone(392, 0.35, 0.7, 0.08); }
    else if (name === 'flood') { tone(196, 0, 0.5, 0.09); tone(147, 0.15, 0.6, 0.09); }
    else if (name === 'win') { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.35, 0.08)); }
    else if (name === 'lose') { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.4, 0.08)); }
  } catch (err) {
    // Sound is garnish; a silent browser still plays the whole game.
  }
}
