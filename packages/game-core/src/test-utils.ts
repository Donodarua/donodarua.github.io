// Helpers for tests only.
import { expect } from 'vitest';
import { createConfig, type ConfigOverrides } from './config';
import { applyAction } from './engine';
import { createGame, type NewPlayer } from './setup';
import type { Action, ActionBody, GameEvent, GameState, PlayerId } from './types';

export const PLAYERS: NewPlayer[] = [
  { id: 'ana', name: 'Ana', isBot: false },
  { id: 'beto', name: 'Beto', isBot: false },
  { id: 'caio', name: 'Caio', isBot: false },
];

export function newGame(config: ConfigOverrides = {}, players: NewPlayer[] = PLAYERS): GameState {
  return createGame({ players, seed: 42, config: createConfig(config) });
}

/** Runs an action that must succeed. `dice` fixes the next rolls, in order. */
export function act(
  state: GameState,
  playerId: PlayerId,
  body: ActionBody,
  dice: [number, number][] = [],
): { state: GameState; events: GameEvent[] } {
  const queue = [...dice];
  const result = applyAction(state, { ...body, playerId } as Action, {
    dice: () => {
      const next = queue.shift();
      if (!next) throw new Error('Test ran out of dice');
      return next;
    },
  });
  if (!result.ok) throw new Error(`Expected success, got ${result.error.code}: ${result.error.message}`);
  return { state: result.state, events: result.events };
}

/** Runs an action that must fail; returns the error code. */
export function fail(state: GameState, playerId: PlayerId, body: ActionBody, dice: [number, number][] = []): string {
  const result = applyAction(state, { ...body, playerId } as Action, { dice: () => dice.shift() ?? [1, 2] });
  expect(result.ok).toBe(false);
  return result.ok ? '' : result.error.code;
}

export function player(state: GameState, id: PlayerId) {
  const found = state.players.find((p) => p.id === id);
  if (!found) throw new Error(`No player ${id}`);
  return found;
}

export function prop(state: GameState, index: number) {
  const found = state.properties[index];
  if (!found) throw new Error(`Space ${index} is not ownable`);
  return found;
}

/** Gives properties directly to a player (test setup). */
export function give(state: GameState, owner: PlayerId, indexes: number[], level = 0): GameState {
  for (const index of indexes) {
    const p = prop(state, index);
    p.owner = owner;
    p.level = level;
  }
  return state;
}

export function place(state: GameState, id: PlayerId, position: number): GameState {
  player(state, id).position = position;
  return state;
}

export function setCash(state: GameState, id: PlayerId, cash: number): GameState {
  player(state, id).cash = cash;
  return state;
}

/** Puts a card on top of its deck. */
export function stackCard(state: GameState, deck: 'luck' | 'setback', cardId: string): GameState {
  state.decks[deck] = [cardId, ...state.decks[deck].filter((id) => id !== cardId)];
  return state;
}

export function types(events: GameEvent[]): string[] {
  return events.map((e) => e.type);
}
