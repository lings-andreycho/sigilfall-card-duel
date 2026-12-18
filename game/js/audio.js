// Tiny synthesized sound kit: no audio files, everything is WebAudio oscillators
// and filtered noise, so the game stays a handful of offline text files.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.16, gain = 0.12, slide = 0, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.12, gain = 0.1, delay = 0, lowpass = 1200 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

const SUIT_NOTES = { ember: 392, tide: 330, thorn: 262, star: 523 };

export const sfx = {
  unlock() { const ac = ensureContext(); if (ac && ac.state === 'suspended') ac.resume(); },
  pick() { tone(660, { type: 'triangle', dur: 0.07, gain: 0.05 }); },
  play(suit) {
    noise({ dur: 0.09, gain: 0.07, lowpass: 2400 });
    tone(SUIT_NOTES[suit] ?? 440, { type: 'triangle', dur: 0.22, gain: 0.11, delay: 0.03 });
    tone((SUIT_NOTES[suit] ?? 440) * 1.5, { type: 'sine', dur: 0.26, gain: 0.07, delay: 0.09 });
  },
  spell(suit) {
    tone(SUIT_NOTES[suit] ?? 440, { type: 'sawtooth', dur: 0.3, gain: 0.05, slide: 320 });
    noise({ dur: 0.22, gain: 0.06, lowpass: 3200 });
  },
  clash() { noise({ dur: 0.14, gain: 0.16, lowpass: 900 }); tone(98, { type: 'square', dur: 0.14, gain: 0.08, slide: -40 }); },
  heroHit() { tone(147, { type: 'square', dur: 0.22, gain: 0.12, slide: -70 }); noise({ dur: 0.18, gain: 0.1, lowpass: 700 }); },
  heal() { tone(523, { dur: 0.2, gain: 0.07 }); tone(784, { dur: 0.28, gain: 0.07, delay: 0.1 }); },
  death() { tone(220, { type: 'triangle', dur: 0.34, gain: 0.1, slide: -160 }); },
  turn() { tone(440, { type: 'triangle', dur: 0.12, gain: 0.06 }); tone(587, { type: 'triangle', dur: 0.16, gain: 0.06, delay: 0.08 }); },
  denied() { tone(185, { type: 'square', dur: 0.12, gain: 0.06 }); },
  win() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.42, gain: 0.1, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.46, gain: 0.1, delay: i * 0.17 })); },
};
