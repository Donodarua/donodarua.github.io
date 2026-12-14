import { describe, expect, it } from 'vitest';
import { CITY_EVENT_EVERY } from './city';
import { rentFor } from './movement';
import { act, give, newGame, place, player } from './test-utils';
import type { GameState } from './types';

/** Caio (last player) ends the turn of round `round - 1`, so round `round` starts. */
function startRound(state: GameState, round: number) {
  state.round = round - 1;
  state.currentPlayer = 2;
  state.turn.hasRolled = true;
  return act(state, 'caio', { type: 'endTurn' });
}

describe('city events (REGRAS.md 18)', () => {
  it('off by default', () => {
    const { events, state } = startRound(newGame(), CITY_EVENT_EVERY);
    expect(events.some((e) => e.type === 'cityEventStarted')).toBe(false);
    expect(state.cityEvent ?? null).toBeNull();
  });

  it('with the house rule, an event starts every few rounds and ends at the next round', () => {
    const { events, state } = startRound(newGame({ houseRules: { cityEvents: true } }), CITY_EVENT_EVERY);
    const started = events.find((e) => e.type === 'cityEventStarted');
    expect(started).toBeDefined();
    expect(state.cityEvent?.untilRound).toBe(CITY_EVENT_EVERY + 1);
    const next = startRound(state, CITY_EVENT_EVERY + 1);
    expect(next.events.some((e) => e.type === 'cityEventEnded')).toBe(true);
    expect(next.state.cityEvent).toBeNull();
  });

  it('no event on other rounds', () => {
    const { events } = startRound(newGame({ houseRules: { cityEvents: true } }), CITY_EVENT_EVERY + 1);
    expect(events.some((e) => e.type === 'cityEventStarted')).toBe(false);
  });

  it('festival doubles the rent of a group; strike and blackout zero stations and companies', () => {
    const state = give(newGame({ houseRules: { cityEvents: true } }), 'beto', [1, 5, 12]);
    const brown = rentFor(state, 1, 7);
    state.cityEvent = { event: { id: 'festival', group: 'marrom' }, untilRound: 99 };
    expect(rentFor(state, 1, 7)).toBe(brown * 2);
    state.cityEvent = { event: { id: 'metroStrike' }, untilRound: 99 };
    expect(rentFor(state, 5, 7)).toBe(0);
    state.cityEvent = { event: { id: 'blackout' }, untilRound: 99 };
    expect(rentFor(state, 12, 7)).toBe(0);
  });

  it('tax holiday and double start money', () => {
    let state = newGame({ houseRules: { cityEvents: true } });
    state.cityEvent = { event: { id: 'taxHoliday' }, untilRound: 99 };
    state = act(state, 'ana', { type: 'roll' }, [[1, 3]]).state; // Imposto de Renda (4)
    expect(player(state, 'ana').cash).toBe(15_000);

    let lap = place(newGame({ houseRules: { cityEvents: true } }), 'ana', 38);
    lap.cityEvent = { event: { id: 'bonus' }, untilRound: 99 };
    lap = act(lap, 'ana', { type: 'roll' }, [[2, 3]]).state; // passes the start, lands on 3
    expect(player(lap, 'ana').cash).toBe(15_000 + 4_000);
  });
});
