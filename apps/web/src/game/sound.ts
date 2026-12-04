// Game sounds and background music.
// Effects: if a file named after the sound is in src/assets/sounds (dice.mp3, coin-2.ogg, ...)
// it is used; otherwise the sound is synthesized with Web Audio. Files named music*.mp3 are the
// background music. Browsers only allow audio after a user gesture, so everything starts lazily.
import { createPref } from './prefs';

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
  | 'fanfare'
  | 'pop'
  | 'achievement';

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

// ---- Sound files -------------------------------------------------------------------------

const FILES = import.meta.glob('../assets/sounds/*.{mp3,ogg,wav,m4a}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** "../assets/sounds/dice-2.mp3" -> "dice". */
function baseName(path: string): string {
  const file = path.split('/').pop() ?? '';
  return file.replace(/\.[a-z0-9]+$/i, '').replace(/[-_ ]?\d+$/, '').toLowerCase();
}

const effectUrls = new Map<string, string[]>();
const musicUrls: string[] = [];
for (const [path, url] of Object.entries(FILES).sort(([a], [b]) => a.localeCompare(b))) {
  const name = baseName(path);
  if (name.startsWith('music') || name.startsWith('musica') || name.startsWith('trilha')) musicUrls.push(url);
  else effectUrls.set(name, [...(effectUrls.get(name) ?? []), url]);
}

const buffers = new Map<string, AudioBuffer[]>();
let loading = false;

function loadEffects(ac: AudioContext): void {
  if (loading) return;
  loading = true;
  for (const [name, urls] of effectUrls) {
    for (const url of urls) {
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((data) => ac.decodeAudioData(data))
        .then((buffer) => buffers.set(name, [...(buffers.get(name) ?? []), buffer]))
        .catch(() => undefined);
    }
  }
}

function playFile(name: SoundName): boolean {
  const list = buffers.get(name);
  const ac = ctx;
  if (!list || list.length === 0 || !ac) return false;
  const src = ac.createBufferSource();
  src.buffer = list[Math.floor(Math.random() * list.length)] ?? null;
  const amp = ac.createGain();
  amp.gain.value = 0.8;
  src.connect(amp).connect(ac.destination);
  src.start();
  return true;
}

// ---- Background music ----------------------------------------------------------------------

export const hasMusic = musicUrls.length > 0;
/** Music on/off, separate from the effects. */
export const musicOn = createPref('music', true);
const MUSIC_VOLUME = 0.22;

let player: HTMLAudioElement | null = null;
let track = 0;
let wanted = false;

function syncMusic(): void {
  if (!hasMusic || typeof Audio === 'undefined') return;
  const play = wanted && musicOn.get();
  if (!play) {
    player?.pause();
    return;
  }
  if (!player) {
    player = new Audio();
    player.volume = MUSIC_VOLUME;
    player.loop = musicUrls.length === 1;
    player.addEventListener('ended', () => {
      track = (track + 1) % musicUrls.length;
      if (player) {
        player.src = musicUrls[track] ?? '';
        void player.play().catch(() => undefined);
      }
    });
    track = Math.floor(Math.random() * musicUrls.length);
    player.src = musicUrls[track] ?? '';
  }
  // Fails until the first tap; unlockAudio() calls this again.
  void player.play().catch(() => undefined);
}
musicOn.subscribe(syncMusic);

/** Background music plays while a game screen is open. */
export function setMusicWanted(value: boolean): void {
  wanted = value;
  syncMusic();
}

/** Call from a click/tap handler so later sounds are allowed to play. */
export function unlockAudio(): void {
  if (!muted) {
    const ac = audio();
    if (ac) loadEffects(ac);
  }
  if (wanted && musicOn.get() && player?.paused !== false) syncMusic();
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

function noise(at: number, dur: number, gain = 0.12, band?: { freq: number; q: number }): void {
  const ac = audio();
  if (!ac) return;
  const length = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  // Sharp attack, fast exponential decay: sounds like a hit rather than a hiss.
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
  const src = ac.createBufferSource();
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.buffer = buffer;
  if (band) {
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = band.freq;
    filter.Q.value = band.q;
    src.connect(filter).connect(amp).connect(ac.destination);
  } else {
    src.connect(amp).connect(ac.destination);
  }
  src.start(ac.currentTime + at);
}

/** Two dice shaken and thrown: clicks between the dice, then bounces that get closer and softer. */
function diceSound(): void {
  const hits = [0, 0.05, 0.09, 0.16, 0.3, 0.42, 0.51, 0.58, 0.63, 0.67, 0.7];
  hits.forEach((t, i) => {
    const fade = 1 - i / (hits.length + 2);
    for (const offset of [0, 0.018 + Math.random() * 0.02]) {
      const at = t + offset + Math.random() * 0.01;
      noise(at, 0.035, 0.5 * fade, { freq: 2400 + Math.random() * 2200, q: 4 });
      if (i >= 4) play([{ freq: 180 + Math.random() * 60, at, dur: 0.05, type: 'sine', gain: 0.12 * fade }]);
    }
  });
}

const SOUNDS: Record<SoundName, () => void> = {
  dice: diceSound,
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
  pop: () => play([{ freq: 400, at: 0, dur: 0.09, type: 'sine', gain: 0.12, to: 1200 }]),
  achievement: () =>
    play(
      [784, 988, 1175, 1568].map((freq, i) => ({ freq, at: i * 0.09, dur: i === 3 ? 0.4 : 0.1, type: 'triangle' as const, gain: 0.09 })),
    ),
};

export function playSound(name: SoundName): void {
  if (muted) return;
  try {
    if (playFile(name)) return;
    SOUNDS[name]();
  } catch {
    // Audio is a nice-to-have: never let it break the game.
  }
}
