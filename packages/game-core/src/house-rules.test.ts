import { describe, expect, it } from 'vitest';
import { act, give, newGame, place, player } from './test-utils';

describe('house rules', () => {
  it('Free Parking jackpot: taxes and fines go to the pot and are collected there', () => {
    let state = place(newGame({ houseRules: { freeParkingJackpot: true } }), 'ana', 1);
    state = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state; // Imposto de Renda
    expect(state.freeParkingPot).toBe(2_000);
    state = act(state, 'ana', { type: 'endTurn' }).state;
    place(state, 'beto', 17);
    state = act(state, 'beto', { type: 'roll' }, [[1, 2]]).state; // Parada Livre
    expect(player(state, 'beto').cash).toBe(17_000);
    expect(state.freeParkingPot).toBe(0);
  });

  it('without the rule, taxes just go to the bank', () => {
    const state = act(place(newGame(), 'ana', 1), 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(state.freeParkingPot).toBe(0);
  });

  it('double bonus when landing exactly on the start (plus the exact-stop bonus)', () => {
    const state = place(newGame({ houseRules: { doubleOnExactStart: true } }), 'ana', 35);
    expect(player(act(state, 'ana', { type: 'roll' }, [[2, 3]]).state, 'ana').cash).toBe(20_000);
    const passing = place(newGame({ houseRules: { doubleOnExactStart: true } }), 'ana', 38);
    expect(player(act(passing, 'ana', { type: 'roll' }, [[2, 3]]).state, 'ana').cash).toBe(17_000);
  });

  it('no rent while the owner is in jail', () => {
    const state = give(newGame({ houseRules: { noRentWhileOwnerJailed: true } }), 'beto', [3]);
    player(state, 'beto').inJail = true;
    expect(player(act(state, 'ana', { type: 'roll' }, [[1, 2]]).state, 'ana').cash).toBe(15_000);
  });

  it('by default a jailed owner still collects rent', () => {
    const state = give(newGame(), 'beto', [3]);
    player(state, 'beto').inJail = true;
    expect(player(act(state, 'ana', { type: 'roll' }, [[1, 2]]).state, 'beto').cash).toBe(15_040);
  });
});
