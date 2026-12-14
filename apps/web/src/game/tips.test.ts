import { applyAction, createGame, type Action, type GameState } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { nextTip } from './tips';

const start = (): GameState =>
  createGame({
    players: [
      { id: 'a', name: 'Ana', isBot: false },
      { id: 'b', name: 'Beto', isBot: false },
    ],
    seed: 1,
    id: 'g',
  });

function run(state: GameState, action: Action, dice?: [number, number]): GameState {
  const result = applyAction(state, action, dice ? { dice: () => dice } : {});
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

describe('nextTip', () => {
  it('welcome on the first turn, once', () => {
    const state = start();
    expect(nextTip(state, 'a', [])?.id).toBe('welcome');
    expect(nextTip(state, 'a', ['welcome'])).toBeNull();
    expect(nextTip(state, 'b', [])).toBeNull();
  });

  it('the buy tip when landing on a free property', () => {
    const state = run(start(), { type: 'roll', playerId: 'a' }, [1, 2]);
    expect(nextTip(state, 'a', ['welcome'])?.id).toBe('buy');
  });

  it('the group tip when owning a whole color group', () => {
    const state = start();
    state.properties[1] = { owner: 'b', level: 0, mortgaged: false };
    state.properties[3] = { owner: 'b', level: 0, mortgaged: false };
    expect(nextTip(state, 'b', [])?.id).toBe('group');
  });
});
