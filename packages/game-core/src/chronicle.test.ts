import { describe, expect, it } from 'vitest';
import { decideBotAction, pendingVoters, waitingFor } from './bot';
import { highlights } from './chronicle';
import { applyAction } from './engine';
import { act, newGame } from './test-utils';
import type { Action, GameState } from './types';

describe('chronicle', () => {
  it('starts with everyone’s net worth in round 1', () => {
    const state = newGame();
    expect(state.chronicle?.worth).toEqual({ ana: [15_000], beto: [15_000], caio: [15_000] });
  });

  it('records rent and the biggest rent', () => {
    let state = newGame();
    state = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    state = act(state, 'ana', { type: 'buy' }).state;
    state = act(state, 'ana', { type: 'endTurn' }).state;
    state = act(state, 'beto', { type: 'roll' }, [[1, 2]]).state;
    const chronicle = state.chronicle!;
    expect(chronicle.rentPaid.beto).toBeGreaterThan(0);
    expect(chronicle.rentReceived.ana).toBe(chronicle.rentPaid.beto);
    expect(chronicle.biggestRent).toMatchObject({ from: 'beto', to: 'ana', round: 1 });
    expect(highlights(state).find((h) => h.id === 'landlord')?.playerId).toBe('ana');
  });

  it('a whole bot game ends with one worth point per round plus the end, and highlights', () => {
    let state: GameState = newGame({}, [
      { id: 'a', name: 'A', isBot: true },
      { id: 'b', name: 'B', isBot: true },
    ]);
    for (let i = 0; i < 3000 && state.status === 'playing'; i++) {
      const actor = [...waitingFor(state), ...pendingVoters(state)][0]!;
      const body = decideBotAction(state, actor, { level: 'hard' })!;
      const result = applyAction(state, { ...body, playerId: actor } as Action);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    }
    const chronicle = state.chronicle!;
    const rounds = state.status === 'finished' ? state.round + 1 : state.round;
    expect(chronicle.worth.a).toHaveLength(rounds);
    expect(chronicle.rentPaid.a! + chronicle.rentPaid.b!).toBe(chronicle.rentReceived.a! + chronicle.rentReceived.b!);
    expect(highlights(state).map((h) => h.id)).toContain('biggestRent');
  });

  it('games saved before the diary get one on the next action', () => {
    const state = newGame();
    delete state.chronicle;
    const next = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(next.chronicle?.worth.ana).toHaveLength(1);
  });
});

describe('chronicle losses', () => {
  it('buying is not a loss', () => {
    let state = newGame();
    state = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    state = act(state, 'ana', { type: 'buy' }).state;
    expect(state.chronicle!.lost.ana).toBe(0);
  });
});
