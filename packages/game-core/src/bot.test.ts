import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, botValueOf, decideBotAction, pendingVoters, tradeKey, waitingFor, type BotLevel } from './bot';
import { createConfig } from './config';
import { applyAction } from './engine';
import { getPhase } from './helpers';
import { nextRandom } from './rng';
import { createGame } from './setup';
import { act, give, newGame, place, player, prop, setCash } from './test-utils';
import type { Action, ActionBody, GameState } from './types';

const BECO = 1; // marrom, 600
const VIELA = 3; // marrom, 600
const VARAL = 6; // azul-claro, 1.000
const FOFOCA = 8; // azul-claro, 1.000
const TROPECO = 9; // azul-claro, 1.200
const DIAMANTE = 37; // azul-escuro, 3.500
const MAGNATAS = 39; // azul-escuro, 4.000

const decide = (state: GameState, id: string, level: BotLevel = 'medium', extra = {}) => decideBotAction(state, id, { level, ...extra });

/** Ana lands on Rua do Varal (unowned, 1.000). */
function landOnVaral(state = newGame()): GameState {
  return act(state, 'ana', { type: 'roll' }, [[2, 4]]).state;
}

describe('waitingFor', () => {
  it('is the current player at the start of a turn', () => {
    expect(waitingFor(newGame())).toEqual(['ana']);
  });

  it('is the bidder whose turn it is, then the seller once bidding ends', () => {
    let state = give(newGame(), 'ana', [VARAL]);
    state = act(state, 'ana', { type: 'startAuction', space: VARAL, minBid: 100 }).state;
    expect(waitingFor(state)).toEqual(['beto']);
    state = act(state, 'beto', { type: 'bid', amount: 200 }).state;
    state = act(state, 'caio', { type: 'passBid' }).state;
    expect(waitingFor(state)).toEqual(['ana']);
  });

  it('is the target of a trade', () => {
    let state = give(newGame(), 'ana', [VARAL]);
    state = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'caio',
      give: { money: 0, properties: [VARAL], jailFreeCards: 0 },
      receive: { money: 500, properties: [], jailFreeCards: 0 },
    }).state;
    expect(waitingFor(state)).toEqual(['caio']);
  });

  it('lists the people still to vote on Hora Extra', () => {
    const state = act(newGame(), 'beto', { type: 'proposeOvertime' }).state;
    expect(pendingVoters(state)).toEqual(['ana', 'caio']);
  });
});

describe('every decision is a valid action', () => {
  it('returns null when the game is not waiting for that bot', () => {
    expect(decide(newGame(), 'beto')).toBeNull();
  });

  it('rolls at the start of the turn', () => {
    expect(decide(newGame(), 'ana')).toEqual({ type: 'roll' });
  });

  it('ends the turn when there is nothing else to do', () => {
    const state = act(newGame(), 'ana', { type: 'roll' }, [[1, 3]]).state; // Imposto de Renda
    expect(decide(state, 'ana')).toEqual({ type: 'endTurn' });
  });

  it('votes yes on Hora Extra, even as a stand-in for a person', () => {
    const state = act(newGame(), 'beto', { type: 'proposeOvertime' }).state;
    expect(decide(state, 'caio')).toEqual({ type: 'voteOvertime', accept: true });
  });
});

describe('buying', () => {
  it('easy bots buy whatever they can afford', () => {
    const state = setCash(landOnVaral(), 'ana', 1_000);
    expect(decide(state, 'ana', 'easy')).toEqual({ type: 'buy' });
  });

  it('medium bots keep a cash reserve', () => {
    const state = landOnVaral(setCash(newGame(), 'ana', 1_800));
    expect(decide(state, 'ana', 'medium')).toEqual({ type: 'declineBuy' });
    expect(decide(landOnVaral(), 'ana', 'medium')).toEqual({ type: 'buy' });
  });

  it('medium bots break the reserve to complete a color group', () => {
    let state = give(setCash(newGame(), 'ana', 1_800), 'ana', [FOFOCA, TROPECO]);
    state = landOnVaral(state);
    expect(decide(state, 'ana', 'medium')).toEqual({ type: 'buy' });
  });

  it('hard bots buy to block an opponent from completing a group', () => {
    let state = give(setCash(newGame(), 'ana', 1_500), 'beto', [FOFOCA, TROPECO]);
    state = landOnVaral(state);
    expect(decide(state, 'ana', 'medium')).toEqual({ type: 'declineBuy' });
    expect(decide(state, 'ana', 'hard')).toEqual({ type: 'buy' });
  });

  it('declines when it cannot pay', () => {
    const state = landOnVaral(setCash(newGame(), 'ana', 900));
    expect(decide(state, 'ana', 'easy')).toEqual({ type: 'declineBuy' });
  });
});

describe('building and mortgages', () => {
  it('builds evenly on a complete group', () => {
    let state = give(newGame(), 'ana', [VARAL, FOFOCA, TROPECO]);
    state = act(state, 'ana', { type: 'roll' }, [[1, 3]]).state; // tax, cash 13.000
    const first = decide(state, 'ana');
    expect(first?.type).toBe('build');
    state = act(state, 'ana', first as ActionBody).state;
    const second = decide(state, 'ana') as { type: string; space: number };
    expect(second.type).toBe('build');
    expect(prop(state, second.space).level).toBe(0);
  });

  it('does not build below the reserve', () => {
    let state = give(newGame(), 'ana', [VARAL, FOFOCA, TROPECO]);
    state = act(state, 'ana', { type: 'roll' }, [[1, 3]]).state;
    state = setCash(state, 'ana', 1_600);
    expect(decide(state, 'ana', 'medium')).toEqual({ type: 'endTurn' });
  });

  it('pays off a mortgage when cash is plenty', () => {
    let state = give(newGame(), 'ana', [DIAMANTE]);
    prop(state, DIAMANTE).mortgaged = true;
    state = act(state, 'ana', { type: 'roll' }, [[1, 3]]).state;
    expect(decide(state, 'ana', 'medium')).toEqual({ type: 'unmortgage', space: DIAMANTE });
  });
});

describe('jail', () => {
  function jailed(cash: number): GameState {
    const state = setCash(newGame(), 'ana', cash);
    player(state, 'ana').inJail = true;
    player(state, 'ana').position = 10;
    return state;
  }

  it('uses a free card first', () => {
    const state = jailed(10_000);
    player(state, 'ana').jailFreeCards = ['luck-13'];
    expect(decide(state, 'ana')).toEqual({ type: 'useJailCard' });
  });

  it('pays the fine when it can keep its reserve, otherwise tries the dice', () => {
    const afterTwoRounds = (cash: number) => {
      const state = jailed(cash);
      player(state, 'ana').jailAttempts = 2;
      return state;
    };
    expect(decide(afterTwoRounds(10_000), 'ana')).toEqual({ type: 'payJailFine' });
    expect(decide(afterTwoRounds(1_000), 'ana')).toEqual({ type: 'roll' });
  });

  it('only tries the dice before the fine is allowed', () => {
    expect(decide(jailed(10_000), 'ana')).toEqual({ type: 'roll' });
  });

  it('hard bots stay in jail late in the game', () => {
    const state = jailed(10_000);
    state.properties.forEach((p) => {
      if (p) p.owner = 'beto';
    });
    expect(decide(state, 'ana', 'hard')).toEqual({ type: 'roll' });
  });
});

describe('debts', () => {
  function inDebt(cash: number, owned: number[]): GameState {
    let state = give(newGame(), 'beto', [VARAL, FOFOCA, TROPECO], 5); // hotels: rent 5.500
    state = give(state, 'ana', owned);
    state = setCash(state, 'ana', cash);
    return act(state, 'ana', { type: 'roll' }, [[2, 4]]).state;
  }

  it('mortgages the least useful property first and then pays', () => {
    let state = inDebt(5_300, [BECO, DIAMANTE]);
    expect(getPhase(state)).toBe('debt');
    expect(decide(state, 'ana')).toEqual({ type: 'mortgage', space: BECO });
    state = act(state, 'ana', { type: 'mortgage', space: BECO }).state;
    expect(decide(state, 'ana')).toEqual({ type: 'payDebt' });
  });

  it('sells to the bank when mortgaging would not be enough', () => {
    const state = inDebt(1_000, [MAGNATAS, BECO]);
    // Mortgaging both gives 2.300: not enough for 5.500. Selling gives full price.
    expect(decide(state, 'ana')).toEqual({ type: 'sellToBank', space: BECO });
  });

  it('declares bankruptcy only when nothing can cover the debt', () => {
    const state = inDebt(100, [BECO]);
    expect(decide(state, 'ana')).toEqual({ type: 'declareBankruptcy' });
  });

  it('a bot that does not owe waits', () => {
    expect(decide(inDebt(100, []), 'caio')).toBeNull();
  });
});

describe('auctions', () => {
  function auctionOf(space: number, minBid: number): GameState {
    let state = give(newGame(), 'ana', [space]);
    state = act(state, 'ana', { type: 'startAuction', space, minBid }).state;
    return state;
  }

  it('bids the minimum first, then raises', () => {
    let state = auctionOf(VARAL, 300);
    expect(decide(state, 'beto')).toEqual({ type: 'bid', amount: 300 });
    state = act(state, 'beto', { type: 'bid', amount: 300 }).state;
    expect(decide(state, 'caio')).toEqual({ type: 'bid', amount: 350 }); // steps of 5% of the price;
  });

  it('drops out above what the property is worth to it', () => {
    let state = auctionOf(VARAL, 300);
    state = act(state, 'beto', { type: 'bid', amount: 5_000 }).state;
    expect(decide(state, 'caio', 'medium')).toEqual({ type: 'passBid' });
  });

  it('values a property that completes its group much higher', () => {
    const state = give(newGame(), 'beto', [FOFOCA, TROPECO]);
    expect(botValueOf(state, 'beto', VARAL)).toBeGreaterThan(botValueOf(state, 'caio', VARAL) * 2);
  });

  it('a stand-in seller accepts the best bid', () => {
    let state = auctionOf(VARAL, 300);
    state = act(state, 'beto', { type: 'bid', amount: 400 }).state;
    state = act(state, 'caio', { type: 'passBid' }).state;
    expect(decide(state, 'ana')).toEqual({ type: 'decideAuction', accept: true });
  });
});

describe('trades', () => {
  function offerToCaio(give: number[], receive: number[], money: number, ask = 0): GameState {
    let state = newGame();
    state = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'caio',
      give: { money, properties: give, jailFreeCards: 0 },
      receive: { money: ask, properties: receive, jailFreeCards: 0 },
    }).state;
    return state;
  }

  it('easy bots never trade', () => {
    const state = offerToCaio([], [], 1_000);
    expect(decide(state, 'caio', 'easy')).toEqual({ type: 'rejectTrade' });
  });

  it('medium bots accept a clearly good deal and refuse a bad one', () => {
    let state = give(newGame(), 'caio', [BECO]);
    state = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'caio',
      give: { money: 1_500, properties: [], jailFreeCards: 0 },
      receive: { money: 0, properties: [BECO], jailFreeCards: 0 },
    }).state;
    expect(decide(state, 'caio', 'medium')).toEqual({ type: 'acceptTrade' });

    let cheap = give(newGame(), 'caio', [BECO]);
    cheap = act(cheap, 'ana', {
      type: 'proposeTrade',
      to: 'caio',
      give: { money: 500, properties: [], jailFreeCards: 0 },
      receive: { money: 0, properties: [BECO], jailFreeCards: 0 },
    }).state;
    // Too cheap: the bot asks for more money instead.
    const counter = decide(cheap, 'caio', 'medium');
    expect(counter).toMatchObject({ type: 'counterTrade', give: { properties: [BECO] } });
    expect(counter?.type === 'counterTrade' && counter.receive.money).toBeGreaterThan(600);
    // Without the haggling roll, it just says no.
    expect(decide(cheap, 'caio', 'medium', { random: () => 0.99 })).toEqual({ type: 'rejectTrade' });
  });

  it('the same borderline offer is sometimes taken, sometimes not', () => {
    let state = give(newGame(), 'caio', [BECO]);
    state = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'caio',
      give: { money: 800, properties: [], jailFreeCards: 0 },
      receive: { money: 0, properties: [BECO], jailFreeCards: 0 },
    }).state;
    expect(decide(state, 'caio', 'medium', { random: () => 0 })).toEqual({ type: 'acceptTrade' });
    expect(decide(state, 'caio', 'medium', { random: () => 0.99 })).toEqual({ type: 'rejectTrade' });
  });

  it('sells the last piece of a group for well under double the price', () => {
    let state = give(newGame(), 'ana', [VARAL, FOFOCA]);
    state = give(state, 'caio', [TROPECO]); // 1.200
    state = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'caio',
      give: { money: 2_000, properties: [], jailFreeCards: 0 },
      receive: { money: 0, properties: [TROPECO], jailFreeCards: 0 },
    }).state;
    expect(decide(state, 'caio', 'medium')).toEqual({ type: 'acceptTrade' });
    expect(decide(state, 'caio', 'hard', { random: () => 0 })).toEqual({ type: 'acceptTrade' });
  });

  it('bots haggle only with people, so two bots never counter forever', () => {
    const players = [
      { id: 'ana', name: 'Ana', isBot: true },
      { id: 'beto', name: 'Beto', isBot: true },
    ];
    let state = give(newGame({}, players), 'beto', [BECO]);
    state = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'beto',
      give: { money: 500, properties: [], jailFreeCards: 0 },
      receive: { money: 0, properties: [BECO], jailFreeCards: 0 },
    }).state;
    expect(decide(state, 'beto', 'medium')).toEqual({ type: 'rejectTrade' });
  });

  it('refuses to hand an opponent a complete group for a little money', () => {
    let state = give(newGame(), 'ana', [VARAL, FOFOCA]);
    state = give(state, 'caio', [TROPECO]);
    state = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'caio',
      give: { money: 1_300, properties: [], jailFreeCards: 0 },
      receive: { money: 0, properties: [TROPECO], jailFreeCards: 0 },
    }).state;
    expect(decide(state, 'caio', 'medium')).not.toEqual({ type: 'acceptTrade' });
    expect(decide(state, 'caio', 'hard', { random: () => 0 })).not.toEqual({ type: 'acceptTrade' });
  });

  it('hard bots offer money for the one property missing from a group, once', () => {
    let state = give(newGame(), 'ana', [VARAL, FOFOCA]);
    state = give(state, 'beto', [TROPECO]);
    state = place(state, 'ana', 0);
    const offer = decide(state, 'ana', 'hard');
    expect(offer).toMatchObject({ type: 'proposeTrade', to: 'beto', receive: { properties: [TROPECO] } });
    expect(decide(state, 'ana', 'medium', { random: () => 0.95 })).toEqual({ type: 'roll' }); // not every turn
    expect(decide(state, 'ana', 'hard', { mayProposeTrade: false })).toEqual({ type: 'roll' });
    expect(decide(state, 'ana', 'hard', { skipTrades: [tradeKey('beto', TROPECO)] })).toEqual({ type: 'roll' });
  });

  it('a rich bot offers to buy into a group it has started', () => {
    let state = give(newGame(), 'ana', [VARAL]);
    state = give(state, 'beto', [FOFOCA]);
    const offer = decide(state, 'ana', 'medium');
    expect(offer).toMatchObject({ type: 'proposeTrade', to: 'beto', receive: { properties: [FOFOCA] } });
    const money = offer?.type === 'proposeTrade' ? offer.give.money : 0;
    expect(money).toBeGreaterThanOrEqual(1_000);
    expect(money).toBeLessThanOrEqual(1_500);
    // A poor bot does not.
    expect(decide(setCash(state, 'ana', 2_000), 'ana', 'medium')).toEqual({ type: 'roll' });
  });

  it('offers vary with the random source', () => {
    let state = give(newGame(), 'ana', [VARAL, FOFOCA]);
    state = give(state, 'beto', [TROPECO]);
    const money = (r: number) => {
      const body = decide(state, 'ana', 'hard', { random: () => r });
      return body?.type === 'proposeTrade' ? body.give.money : 0;
    };
    expect(money(0)).toBeLessThan(money(0.5));
    expect(money(0)).toBeGreaterThanOrEqual(1_200 * 1.3);
  });

  it('proposes a swap that completes a group for each side', () => {
    let state = give(newGame(), 'ana', [VARAL, FOFOCA, BECO]);
    state = give(state, 'beto', [TROPECO, VIELA]);
    setCash(state, 'ana', 3_000);
    const bodies = [0, 0.1, 0.2, 0.3, 0.4].map((r) => decide(state, 'ana', 'hard', { random: () => r }));
    expect(bodies).toContainEqual(
      expect.objectContaining({ type: 'proposeTrade', to: 'beto', give: expect.objectContaining({ properties: [BECO] }) }),
    );
  });

  it('a bot standing in for an idle person neither accepts nor proposes trades', () => {
    let state = give(newGame(), 'caio', [BECO]);
    state = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'caio',
      give: { money: 5_000, properties: [], jailFreeCards: 0 },
      receive: { money: 0, properties: [BECO], jailFreeCards: 0 },
    }).state;
    expect(decide(state, 'caio', 'medium')).toEqual({ type: 'acceptTrade' });
    expect(decide(state, 'caio', 'medium', { mayTrade: false })).toEqual({ type: 'rejectTrade' });

    let shopping = give(newGame(), 'ana', [VARAL, FOFOCA]);
    shopping = give(shopping, 'beto', [TROPECO]);
    expect(decide(shopping, 'ana', 'hard')).toMatchObject({ type: 'proposeTrade' });
    expect(decide(shopping, 'ana', 'hard', { mayTrade: false })).toEqual({ type: 'roll' });
  });

  it('a bot that proposed waits for the answer', () => {
    const state = offerToCaio([], [], 100);
    expect(decide(state, 'ana', 'hard')).toBeNull();
  });
});

describe('bot-only games', () => {
  /** Plays a whole game with bots only; every action must be accepted by the engine. */
  function playOut(seed: number, levels: BotLevel[], maxActions = 6_000) {
    let state = createGame({
      players: levels.map((level, i) => ({ id: `${level}-${i}`, name: `Bot ${i}`, isBot: true })),
      seed,
      config: createConfig({ houseRules: { shortModeRounds: 80 } }),
    });
    const levelOf = new Map(state.players.map((p, i) => [p.id, levels[i] as BotLevel]));
    let proposedIn = '';
    let actions = 0;
    const random = { rngState: seed * 7919 };
    while (state.status === 'playing' && actions < maxActions) {
      const id = waitingFor(state)[0] ?? pendingVoters(state)[0];
      if (!id) throw new Error('Nobody to act');
      const turnKey = `${state.round}:${state.currentPlayer}`;
      const body = decideBotAction(state, id, {
        level: levelOf.get(id) as BotLevel,
        mayProposeTrade: proposedIn !== turnKey,
        random: () => nextRandom(random),
      });
      if (!body) throw new Error(`Bot ${id} had no action in phase ${getPhase(state)}`);
      if (body.type === 'proposeTrade') proposedIn = turnKey;
      const result = applyAction(state, { ...body, playerId: id } as Action);
      if (!result.ok) throw new Error(`${body.type}: ${result.error.message}`);
      state = result.state;
      actions += 1;
    }
    return { state, actions };
  }

  it.each([1, 2, 3, 4, 5, 6])('seed %i: finishes without a stuck or invalid move', (seed) => {
    const levels = [...BOT_LEVELS, ...BOT_LEVELS].slice(0, 2 + (seed % 4));
    const { state } = playOut(seed, levels);
    expect(state.status).toBe('finished');
    expect(state.winners.length).toBeGreaterThan(0);
  });
});

describe('bots as creditors in a debt deal', () => {
  // Ana lands on Viela with a hotel (Beto, the bot) and offers Rua do Varal (1.000).
  function owing(relief: (debt: number) => number) {
    const state = give(newGame(), 'beto', [BECO, VIELA], 5);
    give(state, 'ana', [VARAL]);
    setCash(state, 'ana', 100);
    const inDebt = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    const debt = inDebt.debts[0]?.amount ?? 0;
    expect(debt).toBeGreaterThan(2_000);
    return act(inDebt, 'ana', { type: 'proposeDebtDeal', to: 'beto', properties: [VARAL], jailFreeCards: 0, relief: relief(debt) }).state;
  }

  it('waits for the creditor and accepts a property worth more than the relief', () => {
    const state = owing(() => 200);
    expect(waitingFor(state)).toEqual(['beto']);
    expect(decide(state, 'beto', 'medium')).toEqual({ type: 'acceptTrade' });
  });

  it('refuses to forgive much more than the property is worth', () => {
    expect(
      decide(
        owing((debt) => debt),
        'beto',
        'medium',
      ),
    ).toEqual({ type: 'rejectTrade' });
  });

  it('easy bots always refuse', () => {
    expect(
      decide(
        owing(() => 200),
        'beto',
        'easy',
      ),
    ).toEqual({ type: 'rejectTrade' });
  });
});

describe('bots value companies by their rent', () => {
  it('a company is worth clearly more than its table price (rent of D$ 500 per dice point)', () => {
    const state = newGame();
    expect(botValueOf(state, 'ana', 12)).toBeGreaterThan(1_500 * 1.5);
  });
});
