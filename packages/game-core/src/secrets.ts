// What only the host may know: the dice generator and the order of the card decks.
// Guests get a public copy of the state, so nobody can predict dice or cards.
import type { Action, GameState } from './types';

/** An action as stored in a recording: `reseed` is the fresh dice seed the host used for it. */
export type RecordedAction = Action & { reseed?: number };

/** The state without secrets: no generator state, and the decks in a fixed order (card ids sorted). */
export function publicState(state: GameState): GameState {
  return {
    ...state,
    rngState: 0,
    decks: { luck: [...state.decks.luck].sort(), setback: [...state.decks.setback].sort() },
  };
}

/** A copy of the state with a new dice seed (the host draws one before every action). */
export function reseed(state: GameState, seed: number): GameState {
  return { ...state, rngState: seed | 0 };
}
