import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, emptyCareer, normalizeCareer, observeGame, type CareerRecord } from './career';
import type { GameEvent, GameState } from './types';
import { deepClone as clone } from './helpers';
import { act, give, newGame, player, setCash } from './test-utils';

const BECO = 1;
const VIELA = 3;
const METROS = [5, 15, 25, 35];

function feed(record: CareerRecord, state: GameState, events: GameEvent[], me = 'ana') {
  return observeGame(record, state, events, me);
}

function finish(state: GameState, winners: string[], reason: GameState['endReason'] = 'lastStanding'): GameState {
  return { ...state, status: 'finished', winners, endReason: reason };
}

describe('career stats', () => {
  it('counts the events of this player only', () => {
    const events: GameEvent[] = [
      { type: 'diceRolled', playerId: 'ana', dice: [3, 3] },
      { type: 'diceRolled', playerId: 'beto', dice: [2, 2] },
      { type: 'propertyBought', playerId: 'ana', space: BECO, price: 600 },
      { type: 'paid', from: 'beto', to: 'ana', amount: 1_200, reason: 'rent' },
      { type: 'paid', from: 'ana', to: 'caio', amount: 300, reason: 'rent' },
      { type: 'paid', from: 'ana', to: null, amount: 2_000, reason: 'tax' },
      { type: 'built', playerId: 'ana', space: BECO, level: 1 },
      { type: 'built', playerId: 'ana', space: BECO, level: 5 },
      { type: 'wentToJail', playerId: 'ana' },
      {
        type: 'tradeAccepted',
        from: 'beto',
        to: 'ana',
        give: { money: 100, properties: [], jailFreeCards: 0 },
        receive: { money: 0, properties: [], jailFreeCards: 0 },
      },
      { type: 'auctionEnded', space: VIELA, seller: 'beto', winner: 'ana', amount: 400 },
      { type: 'bankrupt', playerId: 'caio', creditor: 'ana' },
    ];
    const { record } = feed(emptyCareer(), newGame(), events);
    expect(record.stats).toMatchObject({
      doubles: 1,
      propertiesBought: 1,
      rentReceived: 1_200,
      rentPaid: 300,
      biggestRent: 1_200,
      housesBuilt: 1,
      hotelsBuilt: 1,
      jailVisits: 1,
      tradesDone: 1,
      auctionsWon: 1,
      playersBankrupted: 1,
      gamesPlayed: 0,
    });
  });

  it('counts a finished game once, with wins and streaks', () => {
    const state = newGame();
    let record = feed(emptyCareer(), state, []).record;
    record = feed(record, finish(state, ['ana']), []).record;
    record = feed(record, finish(state, ['ana']), []).record; // same game again (reconnect)
    expect(record.stats).toMatchObject({ gamesPlayed: 1, wins: 1, winStreak: 1, bestWinStreak: 1 });

    const next = { ...newGame(), gameId: 'other' };
    record = feed(record, finish(next, ['beto']), []).record;
    expect(record.stats).toMatchObject({ gamesPlayed: 2, wins: 1, winStreak: 0, bestWinStreak: 1 });
  });

  it('ignores games the player is not in', () => {
    const { record } = feed(emptyCareer(), finish(newGame(), ['ana']), [], 'zeca');
    expect(record.stats.gamesPlayed).toBe(0);
  });

  it('remembers the lowest cash of the game', () => {
    let state = newGame();
    let record = feed(emptyCareer(), state, []).record;
    state = setCash(clone(state), 'ana', 300);
    record = feed(record, state, []).record;
    state = setCash(clone(state), 'ana', 9_000);
    record = feed(record, state, []).record;
    expect(record.game?.minCash).toBe(300);
  });
});

describe('achievements', () => {
  it('has about twenty, with unique ids and every rarity', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(18);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const rarity of ['common', 'rare', 'epic', 'legendary']) {
      expect(ACHIEVEMENTS.some((a) => a.rarity === rarity)).toBe(true);
    }
  });

  it('unlocks the first purchase from a real action, only once', () => {
    let state = newGame();
    let result = act(state, 'ana', { type: 'roll' }, [[2, 4]]);
    result = act(result.state, 'ana', { type: 'buy' });
    const first = feed(emptyCareer(), result.state, result.events);
    expect(first.unlocked).toEqual(['first-purchase']);
    state = result.state;
    const again = feed(first.record, state, [{ type: 'propertyBought', playerId: 'ana', space: 9, price: 1 }]);
    expect(again.unlocked).toEqual([]);
  });

  it('unlocks the board snapshot ones: group, metro line, hotels, three groups', () => {
    const state = give(newGame(), 'ana', [BECO, VIELA, ...METROS]);
    expect(feed(emptyCareer(), state, []).unlocked).toEqual(['full-group', 'metro-line']);

    give(state, 'ana', [6, 8, 9, 11, 13, 14]); // light blue and pink groups
    give(state, 'ana', [BECO, VIELA, 6], 5);
    expect(feed(emptyCareer(), state, []).unlocked).toEqual(['full-group', 'metro-line', 'hotel-chain', 'monopolist']);
  });

  it('unlocks the comeback win only for a winner who got below the line', () => {
    const state = setCash(newGame(), 'ana', 200);
    let record = feed(emptyCareer(), state, []).record;
    const end = feed(record, finish(setCash(clone(state), 'ana', 20_000), ['ana']), []);
    expect(end.unlocked).toContain('comeback-win');
    expect(end.unlocked).toContain('first-win');

    record = feed(emptyCareer(), newGame(), []).record;
    expect(feed(record, finish(newGame(), ['ana']), []).unlocked).not.toContain('comeback-win');
  });

  it('unlocks the overtime survivor for anyone still standing when overtime ends', () => {
    let record = feed(emptyCareer(), newGame(), [{ type: 'overtimeStarted', endsAtRound: 12 }]).record;
    const end = feed(record, finish(newGame(), ['beto'], 'overtime'), []);
    expect(end.unlocked).toContain('overtime-survivor');
    expect(end.record.stats.overtimeGames).toBe(1);

    record = feed(emptyCareer(), newGame(), [{ type: 'overtimeStarted', endsAtRound: 12 }]).record;
    const broke = finish(newGame(), ['beto'], 'overtime');
    player(broke, 'ana').bankrupt = true;
    expect(feed(record, broke, []).unlocked).not.toContain('overtime-survivor');
  });

  it('unlocks the win streak after three wins in a row', () => {
    let record = emptyCareer();
    const unlocked: string[] = [];
    for (const id of ['g1', 'g2', 'g3']) {
      const result = feed(record, finish({ ...newGame(), gameId: id }, ['ana']), []);
      record = result.record;
      unlocked.push(...result.unlocked);
    }
    expect(unlocked).toContain('win-streak');
    expect(unlocked).not.toContain('ten-wins');
  });
});

describe('normalizeCareer', () => {
  it('keeps valid data and drops the rest', () => {
    const record = normalizeCareer({
      stats: { wins: 3, rentPaid: -5, doubles: 'x', bogus: 9 },
      achievements: ['first-win', 'first-win', 'made-up', 7],
      game: null,
    });
    expect(record.stats.wins).toBe(3);
    expect(record.stats.rentPaid).toBe(0);
    expect(record.stats.doubles).toBe(0);
    expect(record.achievements).toEqual(['first-win']);
    expect(normalizeCareer('garbage')).toEqual(emptyCareer());
  });
});
