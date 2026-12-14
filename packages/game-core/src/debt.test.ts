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

describe('raising money for a debt: auction or deal with the creditor (11.1)', () => {
  // Ana owes Beto 200 (Viela rent with houses), has 100 in cash and owns Rua do Varal.
  function inDebt() {
    const state = give(newGame(), 'beto', [1, VIELA], 1);
    give(state, 'ana', [VARAL]);
    setCash(state, 'ana', 100);
    return act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
  }
  const deal = (to: string, properties: number[], relief: number, jailFreeCards = 0) =>
    ({ type: 'proposeDebtDeal', to, properties, jailFreeCards, relief }) as const;

  it('the creditor accepts a property for the whole debt', () => {
    let state = act(inDebt(), 'ana', deal('beto', [VARAL], 200)).state;
    expect(getPhase(state)).toBe('trade');
    expect(fail(state, 'ana', { type: 'payDebt' })).toBe('WRONG_PHASE');
    const result = act(state, 'beto', { type: 'acceptTrade' });
    state = result.state;
    expect(types(result.events)).toContain('debtForgiven');
    expect(prop(state, VARAL).owner).toBe('beto');
    expect(state.debts).toEqual([]);
    expect(player(state, 'ana').cash).toBe(100);
    expect(player(state, 'beto').cash).toBe(15_000);
    expect(getPhase(state)).toBe('awaitingEndTurn');
  });

  it('a partial relief leaves the rest of the debt to pay', () => {
    let state = act(inDebt(), 'ana', deal('beto', [VARAL], 150)).state;
    state = act(state, 'beto', { type: 'acceptTrade' }).state;
    expect(state.debts).toEqual([{ debtor: 'ana', creditor: 'beto', amount: 50, toPot: false }]);
    expect(getPhase(state)).toBe('debt');
    state = act(state, 'ana', { type: 'payDebt' }).state;
    expect(player(state, 'ana').cash).toBe(50);
    expect(player(state, 'beto').cash).toBe(15_050);
  });

  it('a rejected or cancelled deal goes back to the debt', () => {
    const proposed = act(inDebt(), 'ana', deal('beto', [VARAL], 200)).state;
    for (const state of [act(proposed, 'beto', { type: 'rejectTrade' }).state, act(proposed, 'ana', { type: 'cancelTrade' }).state]) {
      expect(getPhase(state)).toBe('debt');
      expect(prop(state, VARAL).owner).toBe('ana');
      expect(state.debts).toHaveLength(1);
    }
  });

  it('only the creditor answers, and there is no counterproposal', () => {
    const proposed = act(inDebt(), 'ana', deal('beto', [VARAL], 200)).state;
    expect(fail(proposed, 'caio', { type: 'acceptTrade' })).toBe('NOT_YOUR_TRADE');
    expect(
      fail(proposed, 'beto', {
        type: 'counterTrade',
        ...{ give: { money: 0, properties: [], jailFreeCards: 0 }, receive: { money: 0, properties: [VARAL], jailFreeCards: 0 } },
      }),
    ).toBe('DEBT_DEAL');
  });

  it('checks the relief and what is offered', () => {
    const state = inDebt();
    expect(fail(state, 'ana', deal('beto', [VARAL], 201))).toBe('INVALID_AMOUNT');
    expect(fail(state, 'ana', deal('beto', [VARAL], 0))).toBe('INVALID_AMOUNT');
    expect(fail(state, 'ana', deal('beto', [], 100))).toBe('INVALID_TRADE');
    expect(fail(state, 'ana', deal('beto', [VIELA], 100))).toBe('NOT_OWNER');
    expect(fail(state, 'ana', deal('caio', [VARAL], 100))).toBe('NO_DEBT');
    expect(fail(state, 'caio', deal('beto', [], 100))).toBe('NO_DEBT');
    expect(fail(state, 'ana', deal('beto', [VARAL], 100, 1))).toBe('NO_JAIL_CARD');
  });

  it('cannot be proposed outside a debt', () => {
    expect(fail(give(newGame(), 'ana', [VARAL]), 'ana', deal('beto', [VARAL], 100))).toBe('WRONG_PHASE');
  });

  it('the debtor can auction a property; the money goes to them and the debt waits', () => {
    let state = act(inDebt(), 'ana', { type: 'startAuction', space: VARAL, minBid: 100 }).state;
    expect(getPhase(state)).toBe('auction');
    expect(state.auction?.bidders).toEqual(['beto', 'caio']);
    state = act(state, 'beto', { type: 'bid', amount: 500 }).state;
    state = act(state, 'caio', { type: 'passBid' }).state;
    state = act(state, 'ana', { type: 'decideAuction', accept: true }).state;
    expect(prop(state, VARAL).owner).toBe('beto');
    expect(player(state, 'ana').cash).toBe(600);
    expect(getPhase(state)).toBe('debt');
    state = act(state, 'ana', { type: 'payDebt' }).state;
    expect(player(state, 'ana').cash).toBe(400);
  });

  it('a debtor outside their turn can auction too; others cannot during the debt', () => {
    let state = stackCard(newGame(), 'luck', 'luck-05');
    give(state, 'beto', [VARAL]);
    setCash(state, 'beto', 0);
    place(state, 'ana', 4);
    state = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(getPhase(state)).toBe('debt');
    expect(fail(state, 'ana', { type: 'startAuction', space: 1, minBid: 100 })).toBe('NOT_YOUR_TURN');
    state = act(state, 'beto', { type: 'startAuction', space: VARAL, minBid: 100 }).state;
    // Bidding starts with the player after the seller.
    expect(state.auction?.bidders).toEqual(['caio', 'ana']);
  });
});
