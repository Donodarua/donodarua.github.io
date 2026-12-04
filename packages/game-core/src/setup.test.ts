import { describe, expect, it } from 'vitest';
import { createConfig, DEFAULT_CONFIG } from './config';
import { CLASSIC_BOARD, CLASSIC_DECKS } from './data';
import { getPhase } from './helpers';
import { createGame } from './setup';
import { newGame, PLAYERS } from './test-utils';

describe('board data (REGRAS.md, Anexo A)', () => {
  const spaces = CLASSIC_BOARD.spaces;

  it('has 40 spaces in the documented order', () => {
    expect(spaces).toHaveLength(40);
    expect(spaces[0]?.kind).toBe('start');
    expect(spaces[10]?.kind).toBe('jail');
    expect(spaces[20]?.kind).toBe('freeParking');
    expect(spaces[30]?.kind).toBe('goToJail');
    expect(spaces[39]?.name).toBe('Ilha dos Magnatas');
  });

  it('has 22 properties in 8 groups, 4 metro stations, 2 utilities and 2 taxes', () => {
    const props = spaces.filter((s) => s.kind === 'property');
    expect(props).toHaveLength(22);
    expect(new Set(props.map((p) => (p.kind === 'property' ? p.group : ''))).size).toBe(8);
    expect(spaces.filter((s) => s.kind === 'transit')).toHaveLength(4);
    expect(spaces.filter((s) => s.kind === 'utility')).toHaveLength(2);
    expect(spaces.filter((s) => s.kind === 'tax').map((s) => (s.kind === 'tax' ? s.amount : 0))).toEqual([2_000, 1_000]);
  });

  it('every property has 6 rent levels that only go up', () => {
    for (const space of spaces) {
      if (space.kind !== 'property') continue;
      expect(space.rents).toHaveLength(6);
      for (let i = 1; i < space.rents.length; i++) {
        expect(space.rents[i]).toBeGreaterThan(space.rents[i - 1] ?? 0);
      }
    }
  });

  it('has 16 cards per deck, with card destinations pointing to the right spaces', () => {
    expect(CLASSIC_DECKS.luck).toHaveLength(16);
    expect(CLASSIC_DECKS.setback).toHaveLength(16);
    const all = [...CLASSIC_DECKS.luck, ...CLASSIC_DECKS.setback];
    expect(new Set(all.map((c) => c.id)).size).toBe(32);
    const destinations = all.flatMap((c) => (c.effect.type === 'advanceTo' ? [c.effect.space] : []));
    expect(destinations.map((i) => spaces[i]?.name)).toEqual([
      'Largada',
      'Avenida Diamante',
      'Largo do Chorinho',
      'Beco do Gato Preto',
    ]);
  });
});

describe('createConfig', () => {
  it('defaults to 15.000 starting money, auction on decline and 10 rounds of 2x overtime', () => {
    expect(DEFAULT_CONFIG.startingMoney).toBe(15_000);
    expect(DEFAULT_CONFIG.houseRules.auctionOnDecline).toBe(true);
    expect(DEFAULT_CONFIG.overtime).toEqual({ enabled: true, rounds: 10, multiplier: 2 });
  });

  it('lets the host change the starting money and overtime', () => {
    const config = createConfig({ startingMoney: 25_000, overtime: { rounds: 5 } });
    expect(config.startingMoney).toBe(25_000);
    expect(config.overtime).toEqual({ enabled: true, rounds: 5, multiplier: 2 });
  });

  it('rejects invalid values', () => {
    expect(() => createConfig({ startingMoney: 0 })).toThrow();
    expect(() => createConfig({ startingMoney: 10.5 })).toThrow();
    expect(() => createConfig({ overtime: { rounds: 0 } })).toThrow();
  });
});

describe('createGame', () => {
  it('gives every player the starting money at the start space', () => {
    const state = newGame({ startingMoney: 20_000 });
    for (const p of state.players) {
      expect(p.cash).toBe(20_000);
      expect(p.position).toBe(0);
    }
    expect(state.round).toBe(1);
    expect(getPhase(state)).toBe('awaitingRoll');
  });

  it('shuffles the decks the same way for the same seed', () => {
    const a = createGame({ players: PLAYERS, seed: 7 });
    const b = createGame({ players: PLAYERS, seed: 7 });
    const c = createGame({ players: PLAYERS, seed: 8 });
    expect(a.decks).toEqual(b.decks);
    expect(a.decks).not.toEqual(c.decks);
  });

  it('requires 2 to 6 players with unique ids', () => {
    const one = PLAYERS.slice(0, 1);
    expect(() => createGame({ players: one, seed: 1 })).toThrow();
    const seven = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, isBot: false }));
    expect(() => createGame({ players: seven, seed: 1 })).toThrow();
    const twins = [PLAYERS[0]!, PLAYERS[0]!];
    expect(() => createGame({ players: twins, seed: 1 })).toThrow();
  });
});
