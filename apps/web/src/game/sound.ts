// Short game sounds synthesized with Web Audio: no audio files, nothing to download.
// Browsers only allow audio after a user gesture, so the context is created lazily.

export type SoundName =
  | 'dice'
  | 'step'
  | 'coin'
  | 'pay'
  | 'card'
  | 'bid'
  | 'hammer'
  | 'build'
  | 'jail'
  | 'notify'
  | 'fanfare';

const MUTE_KEY = 'dono-da-rua:muted';

let ctx: AudioContext | null = null;
let muted = readMuted();
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Private mode: the choice just isn't remembered.
  }
  listeners.forEach((l) => l());
}

export function subscribeMuted(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Call from a click/tap handler so later sounds are allowed to play. */
export function unlockAudio(): void {
  if (!muted) audio();
}

interface Tone {
  freq: number;
  /** Seconds from now. */
  at: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  /** Frequency at the end of the tone (slide). */
  to?: number;
}

function play(tones: Tone[]): void {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  for (const t of tones) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = t.type ?? 'sine';
    osc.frequency.setValueAtTime(t.freq, now + t.at);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, now + t.at + t.dur);
    const peak = t.gain ?? 0.15;
    amp.gain.setValueAtTime(0.0001, now + t.at);
    amp.gain.exponentialRampToValueAtTime(peak, now + t.at + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + t.at + t.dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(now + t.at);
    osc.stop(now + t.at + t.dur + 0.02);
  }
}

function noise(at: number, dur: number, gain = 0.12): void {
  const ac = audio();
  if (!ac) return;
  const length = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ac.createBufferSource();
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.buffer = buffer;
  src.connect(amp).connect(ac.destination);
  src.start(ac.currentTime + at);
}

const SOUNDS: Record<SoundName, () => void> = {
  dice: () => {
    for (let i = 0; i < 6; i++) noise(i * 0.09, 0.04, 0.18);
  },
  step: () => play([{ freq: 520, at: 0, dur: 0.05, type: 'triangle', gain: 0.06 }]),
  coin: () =>
    play([
      { freq: 988, at: 0, dur: 0.08, type: 'square', gain: 0.05 },
      { freq: 1319, at: 0.07, dur: 0.18, type: 'square', gain: 0.05 },
    ]),
  pay: () =>
    play([
      { freq: 440, at: 0, dur: 0.1, type: 'triangle', gain: 0.1 },
      { freq: 330, at: 0.09, dur: 0.16, type: 'triangle', gain: 0.1 },
    ]),
  card: () => play([{ freq: 300, at: 0, dur: 0.2, type: 'sine', gain: 0.1, to: 900 }]),
  bid: () => play([{ freq: 660, at: 0, dur: 0.07, type: 'square', gain: 0.05 }]),
  hammer: () => {
    noise(0, 0.08, 0.3);
    play([{ freq: 150, at: 0, dur: 0.2, type: 'sine', gain: 0.25, to: 60 }]);
  },
  build: () =>
    play([
      { freq: 523, at: 0, dur: 0.08, type: 'triangle' },
      { freq: 659, at: 0.08, dur: 0.08, type: 'triangle' },
      { freq: 784, at: 0.16, dur: 0.14, type: 'triangle' },
    ]),
  jail: () =>
    play([
      { freq: 700, at: 0, dur: 0.25, type: 'sawtooth', gain: 0.05, to: 500 },
      { freq: 700, at: 0.25, dur: 0.25, type: 'sawtooth', gain: 0.05, to: 500 },
    ]),
  notify: () =>
    play([
      { freq: 880, at: 0, dur: 0.1 },
      { freq: 1175, at: 0.1, dur: 0.15 },
    ]),
  fanfare: () =>
    play(
      [523, 659, 784, 1047, 784, 1047].map((freq, i) => ({
        freq,
        at: i * 0.13,
        dur: i === 5 ? 0.5 : 0.14,
        type: 'square' as const,
        gain: 0.06,
      })),
    ),
};

export function playSound(name: SoundName): void {
  if (muted) return;
  try {
    SOUNDS[name]();
  } catch {
    // Audio is a nice-to-have: never let it break the game.
  }
}
