import { describe, expect, it } from 'vitest';
import { getPhase } from './helpers';
import { act, fail, give, newGame, PLAYERS, place, player, prop, setCash, stackCard, types } from './test-utils';

const VIELA = 3;
const VARAL = 6;

describe('debts', () => {
  function inDebt() {
    // Beto owns the brown group with 1 house each: Viela rent = 200.
    const state = give(newGame(), 'beto', [1, VIELA], 1);
    give(state, 'ana', [VARAL]);
    setCash(state, 'ana', 100);
    return act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
  }

  it('a payment larger than the cash becomes a debt and blocks the game', () => {
    const state = inDebt();
    expect(getPhase(state)).toBe('debt');
    expect(state.debts).toEqual([{ debtor: 'ana', creditor: 'beto', amount: 200, toPot: false }]);
    expect(fail(state, 'ana', { type: 'endTurn' })).toBe('WRONG_PHASE');
  });

  it('the debtor can sell a property to the bank to pay', () => {
    let state = inDebt();
    state = act(state, 'ana', { type: 'sellToBank', space: VARAL }).state;
    state = act(state, 'ana', { type: 'payDebt' }).state;
    expect(player(state, 'ana').cash).toBe(900);
    expect(prop(state, VARAL).owner).toBeNull();
  });

  it('selling to the bank counts before bankruptcy is allowed', () => {
    // Debt 600, cash 50: mortgaging Varal (+500) would not be enough, selling it (+1.000) is.
    const state = give(newGame(), 'beto', [1, VIELA], 2); // Viela rent with 2 houses = 600
    give(state, 'ana', [VARAL]);
    setCash(state, 'ana', 50);
    const after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(fail(after, 'ana', { type: 'declareBankruptcy' })).toBe('CAN_STILL_PAY');
  });

  it('the debtor raises money by mortgaging and then pays', () => {
    let state = inDebt();
    expect(fail(state, 'ana', { type: 'payDebt' })).toBe('INSUFFICIENT_FUNDS');
    state = act(state, 'ana', { type: 'mortgage', space: VARAL }).state;
    state = act(state, 'ana', { type: 'payDebt' }).state;
    expect(player(state, 'ana').cash).toBe(400);
    expect(player(state, 'beto').cash).toBe(15_200);
    expect(getPhase(state)).toBe('awaitingEndTurn');
  });

  it('cannot declare bankruptcy while selling or mortgaging would cover the debt', () => {
    expect(fail(inDebt(), 'ana', { type: 'declareBankruptcy' })).toBe('CAN_STILL_PAY');
  });

  it('players without debts cannot manage properties during the debt phase', () => {
    const state = give(inDebt(), 'caio', [9]);
    expect(fail(state, 'caio', { type: 'mortgage', space: 9 })).toBe('NOT_YOUR_TURN');
  });

  it('bankrupt to a player: the creditor takes cash, properties and cards', () => {
    const state = give(newGame(), 'beto', [1, VIELA], 5); // hotel: 4.500
    give(state, 'ana', [VARAL]);
    prop(state, VARAL).mortgaged = true;
    setCash(state, 'ana', 300);
    player(state, 'ana').jailFreeCards = ['luck-13'];
    let after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    const result = act(after, 'ana', { type: 'declareBankruptcy' });
    after = result.state;

    expect(player(after, 'ana').bankrupt).toBe(true);
    expect(prop(after, VARAL).owner).toBe('beto');
    expect(player(after, 'beto').jailFreeCards).toEqual(['luck-13']);
    // +300 cash from Ana, -100 interest (20%) on the mortgaged Rua do Varal.
    expect(player(after, 'beto').cash).toBe(15_200);
    expect(after.players[after.currentPlayer]?.id).toBe('beto');
    expect(types(result.events)).toContain('turnStarted');
  });

  it('bankrupt to the bank: properties go back to the bank unowned, buildings and cash are lost', () => {
    const state = give(newGame(), 'ana', [VARAL]);
    setCash(state, 'ana', 100);
    place(state, 'ana', 1); // +3 = Imposto de Renda (2.000)
    let after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    after = act(after, 'ana', { type: 'declareBankruptcy' }).state;

    expect(prop(after, VARAL).owner).toBeNull();
    expect(after.auction).toBeNull();
    expect(after.players[after.currentPlayer]?.id).toBe('beto');
    expect(getPhase(after)).toBe('awaitingRoll');
  });

  it('another player can go into debt during my turn (birthday card)', () => {
    let state = stackCard(newGame(), 'luck', 'luck-05');
    setCash(state, 'beto', 0);
    place(state, 'ana', 4);
    state = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(getPhase(state)).toBe('debt');
    expect(player(state, 'caio').cash).toBe(14_800);
    state = act(state, 'beto', { type: 'declareBankruptcy' }).state;
    expect(player(state, 'beto').bankrupt).toBe(true);
    expect(player(state, 'ana').cash).toBe(15_200);
    expect(state.players[state.currentPlayer]?.id).toBe('ana');
  });

  it('the last player standing wins', () => {
    const two = PLAYERS.slice(0, 2);
    const state = give(newGame({}, two), 'beto', [1, VIELA], 5);
    setCash(state, 'ana', 0);
    let after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    const result = act(after, 'ana', { type: 'declareBankruptcy' });
    after = result.state;
    expect(after.status).toBe('finished');
    expect(after.winners).toEqual(['beto']);
    expect(after.endReason).toBe('lastStanding');
    expect(fail(after, 'beto', { type: 'roll' })).toBe('GAME_OVER');
  });
});
