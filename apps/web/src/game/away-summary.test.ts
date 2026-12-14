import { createGame, type GameEvent } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { AWAY_MIN_MS, summarize, takeSnapshot } from './away-summary';

const game = () =>
  createGame({
    players: [
      { id: 'a', name: 'Ana', isBot: false },
      { id: 'b', name: 'Beto', isBot: false },
    ],
    seed: 2,
    id: 'g',
  });

describe('away summary', () => {
  it('nothing for a short absence or when nothing changed', () => {
    const state = game();
    const snap = takeSnapshot(state, 'a', 0, 0)!;
    expect(summarize(snap, state, 'a', [], 0, AWAY_MIN_MS - 1)).toBeNull();
    expect(summarize(snap, state, 'a', [], 0, AWAY_MIN_MS)).toBeNull();
  });

  it('cash, properties and the events that matter to me', () => {
    const before = game();
    const snap = takeSnapshot(before, 'a', 5, 0)!;
    const after = structuredClone(before);
    after.players[0]!.cash -= 1_200;
    after.properties[1] = { owner: 'a', level: 0, mortgaged: false } as never;
    const log: GameEvent[] = [
      { type: 'diceRolled', playerId: 'b', dice: [1, 2] },
      { type: 'paid', from: 'a', to: 'b', amount: 1_200, reason: 'rent' },
      { type: 'paid', from: 'b', to: null, amount: 100, reason: 'tax' },
    ];
    const summary = summarize(snap, after, 'a', log, 8, AWAY_MIN_MS)!;
    expect(summary.cashDelta).toBe(-1_200);
    expect(summary.gained).toEqual([1]);
    expect(summary.events).toEqual([log[1]]);
  });

  it('only events received after leaving count', () => {
    const before = game();
    const snap = takeSnapshot(before, 'a', 1, 0)!;
    const log: GameEvent[] = [
      { type: 'paid', from: 'a', to: 'b', amount: 50, reason: 'rent' },
      { type: 'wentToJail', playerId: 'a' },
    ];
    expect(summarize(snap, before, 'a', log, 2, AWAY_MIN_MS)!.events).toEqual([log[1]]);
  });
});
