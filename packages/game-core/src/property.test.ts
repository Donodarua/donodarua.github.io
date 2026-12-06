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

describe('declining to buy', () => {
  it('pays the base rent (5% of the price) to the bank and the space stays unowned', () => {
    let state = act(newGame(), 'ana', { type: 'roll' }, [[2, 4]]).state; // Rua do Varal, 1.000
    const result = act(state, 'ana', { type: 'declineBuy' });
    state = result.state;
    expect(player(state, 'ana').cash).toBe(15_000 - 50);
    expect(prop(state, VARAL).owner).toBeNull();
    expect(state.auction).toBeNull();
    expect(getPhase(state)).toBe('awaitingEndTurn');
    expect(result.events).toContainEqual({ type: 'paid', from: 'ana', to: null, amount: 50, reason: 'rent' });
  });

  it('works for metro lines and utilities too', () => {
    const metro = place(newGame(), 'ana', 0);
    let state = act(metro, 'ana', { type: 'roll' }, [[1, 4]]).state; // Metrô Linha Norte, 2.000
    expect(player(act(state, 'ana', { type: 'declineBuy' }).state, 'ana').cash).toBe(15_000 - 100);
    state = act(place(newGame(), 'ana', 7), 'ana', { type: 'roll' }, [[2, 3]]).state; // Força e Luz, 1.500
    expect(player(act(state, 'ana', { type: 'declineBuy' }).state, 'ana').cash).toBe(15_000 - 75);
  });

  it('doubles during Hora Extra and becomes a debt without cash', () => {
    let state = newGame();
    state.overtime = { status: 'active', endsAtRound: 20 };
    state = act(state, 'ana', { type: 'roll' }, [[2, 4]]).state;
    expect(player(act(state, 'ana', { type: 'declineBuy' }).state, 'ana').cash).toBe(15_000 - 100);

    state = act(setCash(newGame(), 'ana', 20), 'ana', { type: 'roll' }, [[2, 4]]).state;
    state = act(state, 'ana', { type: 'declineBuy' }).state;
    expect(getPhase(state)).toBe('debt');
    expect(state.debts).toEqual([{ debtor: 'ana', creditor: null, amount: 50, toPot: false }]);
  });
});

describe('selling to the bank', () => {
  it('the bank pays the list price and the space becomes unowned', () => {
    const state = give(newGame(), 'ana', [VARAL]);
    const result = act(state, 'ana', { type: 'sellToBank', space: VARAL });
    expect(prop(result.state, VARAL).owner).toBeNull();
    expect(player(result.state, 'ana').cash).toBe(16_000);
    expect(types(result.events)).toContain('soldToBank');
  });

  it('a mortgaged property sells for 25% of the price', () => {
    let state = give(newGame(), 'ana', [VARAL]);
    state = act(state, 'ana', { type: 'mortgage', space: VARAL }).state; // +500
    state = act(state, 'ana', { type: 'sellToBank', space: VARAL }).state; // +250
    expect(player(state, 'ana').cash).toBe(15_750);
    expect(prop(state, VARAL)).toEqual({ owner: null, level: 0, mortgaged: false });
  });

  it('needs the buildings of the group sold first, and only your own property', () => {
    const state = give(newGame(), 'ana', [BECO, VIELA], 1);
    expect(fail(state, 'ana', { type: 'sellToBank', space: BECO })).toBe('HAS_BUILDINGS');
    expect(fail(give(newGame(), 'beto', [VARAL]), 'ana', { type: 'sellToBank', space: VARAL })).toBe('NOT_OWNER');
  });

  it('only on your own turn, unless you are in debt', () => {
    const state = give(newGame(), 'beto', [VARAL]);
    expect(fail(state, 'beto', { type: 'sellToBank', space: VARAL })).toBe('NOT_YOUR_TURN');
  });
});

describe('auction', () => {
  // Ana auctions her Rua do Varal (list price 1.000) with a minimum bid of 800.
  function opened(minBid = 800) {
    return act(give(newGame(), 'ana', [VARAL]), 'ana', { type: 'startAuction', space: VARAL, minBid }).state;
  }

  it('only the other players bid, starting after the owner', () => {
    const state = opened();
    expect(getPhase(state)).toBe('auction');
    expect(state.auction).toMatchObject({ seller: 'ana', minBid: 800, bidders: ['beto', 'caio'], closed: false });
  });

  it('the first bid must reach the minimum, then each bid must go up and fit in the cash', () => {
    let state = opened();
    expect(fail(state, 'caio', { type: 'bid', amount: 900 })).toBe('NOT_YOUR_TURN');
    expect(fail(state, 'beto', { type: 'bid', amount: 700 })).toBe('BID_TOO_LOW');
    state = act(state, 'beto', { type: 'bid', amount: 800 }).state;
    expect(fail(state, 'caio', { type: 'bid', amount: 800 })).toBe('BID_TOO_LOW');
    expect(fail(state, 'caio', { type: 'bid', amount: 99_999 })).toBe('INSUFFICIENT_FUNDS');
  });

  it('when only the top bidder is left, the owner accepts: the buyer pays the owner', () => {
    let state = opened();
    state = act(state, 'beto', { type: 'bid', amount: 800 }).state;
    state = act(state, 'caio', { type: 'bid', amount: 1_200 }).state;
    const ended = act(state, 'beto', { type: 'passBid' });
    state = ended.state;
    expect(state.auction?.closed).toBe(true);
    expect(types(ended.events)).toContain('biddingEnded');
    expect(fail(state, 'caio', { type: 'bid', amount: 1_300 })).toBe('NOT_YOUR_TURN');
    expect(fail(state, 'caio', { type: 'decideAuction', accept: true })).toBe('NOT_SELLER');

    state = act(state, 'ana', { type: 'decideAuction', accept: true }).state;
    expect(state.auction).toBeNull();
    expect(prop(state, VARAL).owner).toBe('caio');
    expect(player(state, 'caio').cash).toBe(13_800);
    expect(player(state, 'ana').cash).toBe(16_200);
    expect(getPhase(state)).toBe('awaitingRoll');
  });

  it('the owner can reject the highest bid and keep the property', () => {
    let state = opened();
    state = act(state, 'beto', { type: 'bid', amount: 800 }).state;
    expect(fail(state, 'ana', { type: 'decideAuction', accept: false })).toBe('AUCTION_RUNNING');
    state = act(state, 'caio', { type: 'passBid' }).state;
    state = act(state, 'ana', { type: 'decideAuction', accept: false }).state;
    expect(prop(state, VARAL).owner).toBe('ana');
    expect(player(state, 'beto').cash).toBe(15_000);
    expect(player(state, 'ana').cash).toBe(15_000);
  });

  it('if nobody bids, the property stays with the owner', () => {
    let state = opened();
    state = act(state, 'beto', { type: 'passBid' }).state;
    const result = act(state, 'caio', { type: 'passBid' });
    expect(result.state.auction).toBeNull();
    expect(prop(result.state, VARAL).owner).toBe('ana');
    expect(result.events).toContainEqual({ type: 'auctionEnded', space: VARAL, seller: 'ana', winner: null, amount: 0 });
  });

  it('only your own property, on your turn, not mortgaged, no buildings in the group, minimum of at least 1', () => {
    const state = give(newGame(), 'ana', [VARAL]);
    expect(fail(state, 'beto', { type: 'startAuction', space: VARAL, minBid: 100 })).toBe('NOT_YOUR_TURN');
    expect(fail(give(newGame(), 'beto', [VARAL]), 'ana', { type: 'startAuction', space: VARAL, minBid: 100 })).toBe('NOT_OWNER');
    expect(fail(state, 'ana', { type: 'startAuction', space: VARAL, minBid: 0 })).toBe('INVALID_AMOUNT');
    const mortgaged = give(newGame(), 'ana', [VARAL]);
    prop(mortgaged, VARAL).mortgaged = true;
    expect(fail(mortgaged, 'ana', { type: 'startAuction', space: VARAL, minBid: 100 })).toBe('MORTGAGED');
    expect(fail(give(newGame(), 'ana', [BECO, VIELA], 1), 'ana', { type: 'startAuction', space: BECO, minBid: 100 })).toBe('HAS_BUILDINGS');
  });

  it('each auction gets a new id', () => {
    let state = opened();
    expect(state.auction?.id).toBe(1);
    state = act(state, 'beto', { type: 'passBid' }).state;
    state = act(state, 'caio', { type: 'passBid' }).state;
    state = act(state, 'ana', { type: 'startAuction', space: VARAL, minBid: 500 }).state;
    expect(state.auction?.id).toBe(2);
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

  it('utility rent is D$ 500 per point on the dice, with one or both utilities', () => {
    const one = give(newGame(), 'beto', [LUZ]);
    place(one, 'ana', 7);
    expect(player(act(one, 'ana', { type: 'roll' }, [[2, 3]]).state, 'beto').cash).toBe(15_000 + 5 * 500);

    const both = give(newGame(), 'beto', [LUZ, AGUAS]);
    place(both, 'ana', 7);
    expect(player(act(both, 'ana', { type: 'roll' }, [[2, 3]]).state, 'beto').cash).toBe(15_000 + 5 * 500);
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

  it('unmortgaging costs the mortgage plus 20%', () => {
    const state = give(newGame(), 'ana', [VARAL]);
    prop(state, VARAL).mortgaged = true;
    const after = act(state, 'ana', { type: 'unmortgage', space: VARAL }).state;
    expect(prop(after, VARAL).mortgaged).toBe(false);
    expect(player(after, 'ana').cash).toBe(15_000 - 600);
  });

  it('only the owner can mortgage', () => {
    const state = give(newGame(), 'beto', [VARAL]);
    expect(fail(state, 'ana', { type: 'mortgage', space: VARAL })).toBe('NOT_OWNER');
  });
});
