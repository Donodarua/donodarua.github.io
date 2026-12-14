import { applyAction, createGame, type Action, type GameState } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { autoDecision } from './auto-decisions';

function start(): GameState {
  return createGame({
    players: [
      { id: 'a', name: 'Ana', isBot: false },
      { id: 'b', name: 'Beto', isBot: false },
      { id: 'c', name: 'Caio', isBot: false },
    ],
    seed: 1,
    id: 'g',
  });
}

function run(state: GameState, action: Action, dice?: [number, number]): GameState {
  const result = applyAction(state, action, dice ? { dice: () => dice } : {});
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

const off = { autoBuy: false, auctionLimit: null };

describe('autoDecision', () => {
  it('buys by itself only when enabled, on your own turn', () => {
    // Ana rolls 1+2 and lands on space 3 (a free property).
    const state = run(start(), { type: 'roll', playerId: 'a' }, [1, 2]);
    expect(autoDecision(state, 'a', off)).toBeNull();
    expect(autoDecision(state, 'a', { ...off, autoBuy: true })).toEqual({ type: 'buy' });
    expect(autoDecision(state, 'b', { ...off, autoBuy: true })).toBeNull();
  });

  it('passes in an auction when the next bid goes over the limit', () => {
    let state = run(start(), { type: 'roll', playerId: 'a' }, [1, 2]);
    state = run(state, { type: 'buy', playerId: 'a' });
    state = run(state, { type: 'startAuction', playerId: 'a', space: 3, minBid: 500 });
    // Beto bids first.
    expect(autoDecision(state, 'b', { ...off, auctionLimit: 1_000 })).toBeNull();
    expect(autoDecision(state, 'b', { ...off, auctionLimit: 400 })).toEqual({ type: 'passBid' });
    expect(autoDecision(state, 'b', { ...off, auctionLimit: 0 })).toEqual({ type: 'passBid' });
    // Not Caio's turn to bid yet.
    expect(autoDecision(state, 'c', { ...off, auctionLimit: 0 })).toBeNull();
  });
});
