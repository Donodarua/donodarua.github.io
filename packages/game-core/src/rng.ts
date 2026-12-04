// Seeded pseudo-random generator (mulberry32). The generator state lives inside the
// GameState, so the same seed and the same actions always give the same game.

export interface RngHolder {
  rngState: number;
}

/** Returns a float in [0, 1) and advances the holder's generator state. */
export function nextRandom(holder: RngHolder): number {
  holder.rngState = (holder.rngState + 0x6d2b79f5) | 0;
  let t = holder.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [1, sides]. */
export function rollDie(holder: RngHolder, sides = 6): number {
  return Math.floor(nextRandom(holder) * sides) + 1;
}

/** Fisher-Yates shuffle, in place. */
export function shuffle<T>(holder: RngHolder, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    const a = items[i] as T;
    items[i] = items[j] as T;
    items[j] = a;
  }
  return items;
}
