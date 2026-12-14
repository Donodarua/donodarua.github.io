// Small per-device preferences saved in localStorage, readable from React with useSyncExternalStore.
import { useSyncExternalStore } from 'react';

export interface Pref<T> {
  get: () => T;
  set: (value: T) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createPref<T>(key: string, fallback: T): Pref<T> {
  const storageKey = `dono-da-rua:${key}`;
  let value = fallback;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw !== null) value = JSON.parse(raw) as T;
  } catch {
    // No storage (private mode) or bad data: use the default.
  }
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      value = next;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Not remembered, but still applied for this visit.
      }
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function usePref<T>(pref: Pref<T>): T {
  return useSyncExternalStore(pref.subscribe, pref.get);
}

/** End the turn by itself a few seconds after there is nothing left to do. */
export const autoEndTurn = createPref('auto-end-turn', true);
export const AUTO_END_SECONDS = 3;

/** Vibrate the phone (and blink the tab title) when the game waits for this player. */
export const turnAlert = createPref('turn-alert', true);

/** Buy a free property by itself when this player lands on it and has the money. */
export const autoBuy = createPref('auto-buy', false);
/** Pass by itself in auctions once the next bid would go over this (0 = pass in all; null = off). */
export const auctionLimit = createPref<number | null>('auction-limit', null);
export const AUCTION_LIMIT_CHOICES: readonly (number | null)[] = [null, 0, 2_000, 5_000, 10_000, 20_000];

/** First-game tips already seen on this device (game/tips.ts). */
export const tipsSeen = createPref<string[]>('tips-seen', []);
/** Show first-game tips at all. */
export const tipsOn = createPref('tips-on', true);
