import { describe, expect, it } from 'vitest';
import { getPhase } from './helpers';
import { act, fail, give, newGame, place, player, prop, setCash, types } from './test-utils';

// Board indexes used below.
const BECO = 1; // marrom, 600
const VIELA = 3; // marrom, 600
const VARAL = 6; // azul-claro
const METRO_NORTE = 5;
const METRO_LESTE = 15;
const LUZ = 12;
const AGUAS = 28;

describe('buying', () => {
  it('buys an unowned property at the list price', () => {
    let state = act(newGame(), 'ana', { type: 'roll' }, [[2, 4]]).state; // Rua do Varal, 1.000
    state = act(state, 'ana', { type: 'buy' }).state;
    expect(prop(state, VARAL).owner).toBe('ana');
    expect(player(state, 'ana').cash).toBe(14_000);
    expect(getPhase(state)).toBe('awaitingEndTurn');
  });

  it('cannot buy without enough cash', () => {
    let state = setCash(newGame(), 'ana', 500);
    state = act(state, 'ana', { type: 'roll' }, [[2, 4]]).state;
    expect(fail(state, 'ana', { type: 'buy' })).toBe('INSUFFICIENT_FUNDS');
  });

  it('must decide before ending the turn', () => {
    const state = act(newGame(), 'ana', { type: 'roll' }, [[2, 4]]).state;
    expect(fail(state, 'ana', { type: 'endTurn' })).toBe('WRONG_PHASE');
  });
});

describe('auction', () => {
  function declined() {
    let state = act(newGame(), 'ana', { type: 'roll' }, [[2, 4]]).state;
    state = act(state, 'ana', { type: 'declineBuy' }).state;
    return state;
  }

  it('declining starts an auction with everyone, starting after the current player', () => {
    const state = declined();
    expect(getPhase(state)).toBe('auction');
    expect(state.auction?.bidders).toEqual(['beto', 'caio', 'ana']);
  });

  it('the last bidder standing pays and takes the property', () => {
    let state = declined();
    state = act(state, 'beto', { type: 'bid', amount: 300 }).state;
    state = act(state, 'caio', { type: 'bid', amount: 500 }).state;
    state = act(state, 'ana', { type: 'passBid' }).state;
    state = act(state, 'beto', { type: 'passBid' }).state;
    expect(state.auction).toBeNull();
    expect(prop(state, VARAL).owner).toBe('caio');
    expect(player(state, 'caio').cash).toBe(14_500);
    expect(getPhase(state)).toBe('awaitingEndTurn');
  });

  it('if nobody bids the property stays unowned', () => {
    let state = declined();
    state = act(state, 'beto', { type: 'passBid' }).state;
    state = act(state, 'caio', { type: 'passBid' }).state;
    state = act(state, 'ana', { type: 'passBid' }).state;
    expect(prop(state, VARAL).owner).toBeNull();
  });

  it('bids must go up, fit in the cash, and follow the turn order', () => {
    let state = declined();
    expect(fail(state, 'caio', { type: 'bid', amount: 100 })).toBe('NOT_YOUR_TURN');
    state = act(state, 'beto', { type: 'bid', amount: 100 }).state;
    expect(fail(state, 'caio', { type: 'bid', amount: 100 })).toBe('BID_TOO_LOW');
    expect(fail(state, 'caio', { type: 'bid', amount: 99_999 })).toBe('INSUFFICIENT_FUNDS');
  });

  it('with the house rule off, declining leaves the property unowned', () => {
    let state = act(newGame({ houseRules: { auctionOnDecline: false } }), 'ana', { type: 'roll' }, [[2, 4]]).state;
    state = act(state, 'ana', { type: 'declineBuy' }).state;
    expect(state.auction).toBeNull();
    expect(prop(state, VARAL).owner).toBeNull();
    expect(getPhase(state)).toBe('awaitingEndTurn');
  });
});

describe('rent', () => {
  it('pays the base rent to the owner', () => {
    const state = place(give(newGame(), 'beto', [BECO]), 'ana', 38);
    const after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    // From 38 the move passes the start: +2.000.
    expect(player(after, 'ana').cash).toBe(15_000 + 2_000 - 20);
    expect(player(after, 'beto').cash).toBe(15_000 + 20);
  });

  it('doubles the base rent when the owner has the whole group without buildings', () => {
    const state = give(newGame(), 'beto', [BECO, VIELA]);
    place(state, 'ana', 0);
    const after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state; // Viela, 40 x2
    expect(player(after, 'beto').cash).toBe(15_000 + 80);
  });

  it('charges the rent for the number of houses or the hotel', () => {
    const state = give(newGame(), 'beto', [BECO, VIELA], 3);
    place(state, 'ana', 0);
    let after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(player(after, 'beto').cash).toBe(15_000 + 1_800);

    const hotel = give(newGame(), 'beto', [BECO, VIELA], 5);
    place(hotel, 'ana', 0);
    after = act(hotel, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(player(after, 'beto').cash).toBe(15_000 + 4_500);
  });

  it('charges no rent on a mortgaged property', () => {
    const state = give(newGame(), 'beto', [VIELA]);
    prop(state, VIELA).mortgaged = true;
    place(state, 'ana', 0);
    const after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(player(after, 'ana').cash).toBe(15_000);
  });

  it('metro rent grows with the number of stations owned', () => {
    const one = give(newGame(), 'beto', [METRO_NORTE]);
    place(one, 'ana', 0);
    expect(player(act(one, 'ana', { type: 'roll' }, [[1, 4]]).state, 'beto').cash).toBe(15_000 + 250);

    const two = give(newGame(), 'beto', [METRO_NORTE, METRO_LESTE]);
    place(two, 'ana', 0);
    expect(player(act(two, 'ana', { type: 'roll' }, [[1, 4]]).state, 'beto').cash).toBe(15_000 + 500);
  });

  it('utility rent is the dice total times 40, or 100 with both utilities', () => {
    const one = give(newGame(), 'beto', [LUZ]);
    place(one, 'ana', 7);
    expect(player(act(one, 'ana', { type: 'roll' }, [[2, 3]]).state, 'beto').cash).toBe(15_000 + 5 * 40);

    const both = give(newGame(), 'beto', [LUZ, AGUAS]);
    place(both, 'ana', 7);
    expect(player(act(both, 'ana', { type: 'roll' }, [[2, 3]]).state, 'beto').cash).toBe(15_000 + 5 * 100);
  });

  it('landing on your own property costs nothing', () => {
    const state = give(newGame(), 'ana', [VIELA]);
    const { state: after, events } = act(state, 'ana', { type: 'roll' }, [[1, 2]]);
    expect(player(after, 'ana').cash).toBe(15_000);
    expect(types(events)).not.toContain('paid');
  });
});

describe('buildings', () => {
  function withGroup() {
    return give(newGame(), 'ana', [BECO, VIELA]);
  }

  it('needs the whole color group', () => {
    const state = give(newGame(), 'ana', [BECO]);
    expect(fail(state, 'ana', { type: 'build', space: BECO })).toBe('GROUP_INCOMPLETE');
  });

  it('builds one level for the build cost', () => {
    const state = act(withGroup(), 'ana', { type: 'build', space: BECO }).state;
    expect(prop(state, BECO).level).toBe(1);
    expect(player(state, 'ana').cash).toBe(14_500);
  });

  it('must build evenly across the group', () => {
    const state = act(withGroup(), 'ana', { type: 'build', space: BECO }).state;
    expect(fail(state, 'ana', { type: 'build', space: BECO })).toBe('UNEVEN_BUILDING');
    const after = act(state, 'ana', { type: 'build', space: VIELA }).state;
    expect(prop(after, VIELA).level).toBe(1);
  });

  it('stops at the hotel (level 5) and has no bank limit', () => {
    const state = give(newGame(), 'ana', [BECO, VIELA], 5);
    expect(fail(state, 'ana', { type: 'build', space: BECO })).toBe('MAX_LEVEL');
  });

  it('cannot build while a property in the group is mortgaged', () => {
    const state = withGroup();
    prop(state, VIELA).mortgaged = true;
    expect(fail(state, 'ana', { type: 'build', space: BECO })).toBe('GROUP_MORTGAGED');
  });

  it('only on your own turn', () => {
    const state = give(newGame(), 'beto', [BECO, VIELA]);
    expect(fail(state, 'beto', { type: 'build', space: BECO })).toBe('NOT_YOUR_TURN');
  });

  it('sells buildings evenly for half the cost', () => {
    let state = give(newGame(), 'ana', [BECO, VIELA], 2);
    prop(state, VIELA).level = 1;
    expect(fail(state, 'ana', { type: 'sellBuilding', space: VIELA })).toBe('UNEVEN_BUILDING');
    state = act(state, 'ana', { type: 'sellBuilding', space: BECO }).state;
    expect(prop(state, BECO).level).toBe(1);
    expect(player(state, 'ana').cash).toBe(15_250);
  });
});

describe('mortgage', () => {
  it('pays half the price', () => {
    const state = act(give(newGame(), 'ana', [VARAL]), 'ana', { type: 'mortgage', space: VARAL }).state;
    expect(prop(state, VARAL).mortgaged).toBe(true);
    expect(player(state, 'ana').cash).toBe(15_500);
  });

  it('needs the buildings of the group sold first', () => {
    const state = give(newGame(), 'ana', [BECO, VIELA], 1);
    prop(state, VIELA).level = 0;
    expect(fail(state, 'ana', { type: 'mortgage', space: VIELA })).toBe('HAS_BUILDINGS');
  });

  it('unmortgaging costs the mortgage plus 10%', () => {
    const state = give(newGame(), 'ana', [VARAL]);
    prop(state, VARAL).mortgaged = true;
    const after = act(state, 'ana', { type: 'unmortgage', space: VARAL }).state;
    expect(prop(after, VARAL).mortgaged).toBe(false);
    expect(player(after, 'ana').cash).toBe(15_000 - 550);
  });

  it('only the owner can mortgage', () => {
    const state = give(newGame(), 'beto', [VARAL]);
    expect(fail(state, 'ana', { type: 'mortgage', space: VARAL })).toBe('NOT_OWNER');
  });
});
