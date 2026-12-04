import { describe, expect, it } from 'vitest';
import { getPhase } from './helpers';
import { act, fail, give, newGame, player, prop } from './test-utils';
import type { TradeOffer } from './types';

const BECO = 1;
const VIELA = 3;
const VARAL = 6;

function offer(partial: Partial<{ giveMoney: number; give: number[]; receiveMoney: number; receive: number[]; unmortgage: number[] }>): TradeOffer {
  return {
    give: { money: partial.giveMoney ?? 0, properties: partial.give ?? [], jailFreeCards: 0 },
    receive: { money: partial.receiveMoney ?? 0, properties: partial.receive ?? [], jailFreeCards: 0 },
    unmortgage: partial.unmortgage ?? [],
  };
}

describe('trades', () => {
  it('swaps money and properties when accepted', () => {
    let state = give(give(newGame(), 'ana', [BECO]), 'beto', [VIELA]);
    state = act(state, 'ana', { type: 'proposeTrade', to: 'beto', ...offer({ give: [BECO], giveMoney: 500, receive: [VIELA] }) }).state;
    expect(getPhase(state)).toBe('trade');
    expect(fail(state, 'ana', { type: 'roll' })).toBe('WRONG_PHASE');
    state = act(state, 'beto', { type: 'acceptTrade', unmortgage: [] }).state;
    expect(prop(state, BECO).owner).toBe('beto');
    expect(prop(state, VIELA).owner).toBe('ana');
    expect(player(state, 'ana').cash).toBe(14_500);
    expect(player(state, 'beto').cash).toBe(15_500);
    expect(getPhase(state)).toBe('awaitingRoll');
  });

  it('can be rejected or cancelled', () => {
    const state = give(newGame(), 'beto', [VIELA]);
    const proposed = act(state, 'ana', { type: 'proposeTrade', to: 'beto', ...offer({ giveMoney: 100, receive: [VIELA] }) }).state;
    expect(act(proposed, 'beto', { type: 'rejectTrade' }).state.trade).toBeNull();
    expect(act(proposed, 'ana', { type: 'cancelTrade' }).state.trade).toBeNull();
    expect(fail(proposed, 'caio', { type: 'acceptTrade', unmortgage: [] })).toBe('NOT_YOUR_TRADE');
  });

  it('the other player can counter; the original proposer then answers', () => {
    let state = give(newGame(), 'beto', [VIELA]);
    state = act(state, 'ana', { type: 'proposeTrade', to: 'beto', ...offer({ giveMoney: 100, receive: [VIELA] }) }).state;
    state = act(state, 'beto', { type: 'counterTrade', ...offer({ give: [VIELA], receiveMoney: 800 }) }).state;
    expect(state.trade?.from).toBe('beto');
    state = act(state, 'ana', { type: 'acceptTrade', unmortgage: [] }).state;
    expect(prop(state, VIELA).owner).toBe('ana');
    expect(player(state, 'ana').cash).toBe(14_200);
  });

  it('only during your own turn', () => {
    const state = give(newGame(), 'ana', [VIELA]);
    expect(fail(state, 'beto', { type: 'proposeTrade', to: 'ana', ...offer({ giveMoney: 100, receive: [VIELA] }) })).toBe('NOT_YOUR_TURN');
  });

  it('properties in a group with buildings cannot be traded', () => {
    const state = give(newGame(), 'ana', [BECO, VIELA], 1);
    expect(fail(state, 'ana', { type: 'proposeTrade', to: 'beto', ...offer({ give: [BECO] }) })).toBe('HAS_BUILDINGS');
  });

  it('cannot offer what you do not have', () => {
    const state = newGame();
    expect(fail(state, 'ana', { type: 'proposeTrade', to: 'beto', ...offer({ give: [VARAL] }) })).toBe('NOT_OWNER');
    expect(fail(state, 'ana', { type: 'proposeTrade', to: 'beto', ...offer({ giveMoney: 99_999 }) })).toBe('INSUFFICIENT_FUNDS');
    expect(fail(state, 'ana', { type: 'proposeTrade', to: 'beto', ...offer({}) })).toBe('INVALID_TRADE');
  });

  it('receiving a mortgaged property: pay 10% interest, or unmortgage right away', () => {
    const base = give(newGame(), 'ana', [VARAL]);
    prop(base, VARAL).mortgaged = true;
    const proposed = act(base, 'ana', { type: 'proposeTrade', to: 'beto', ...offer({ give: [VARAL] }) }).state;

    const keep = act(proposed, 'beto', { type: 'acceptTrade', unmortgage: [] }).state;
    expect(prop(keep, VARAL).mortgaged).toBe(true);
    expect(player(keep, 'beto').cash).toBe(15_000 - 50);

    const lift = act(proposed, 'beto', { type: 'acceptTrade', unmortgage: [VARAL] }).state;
    expect(prop(lift, VARAL).mortgaged).toBe(false);
    expect(player(lift, 'beto').cash).toBe(15_000 - 550);
  });

  it('get out of jail cards can be traded', () => {
    const state = newGame();
    player(state, 'ana').jailFreeCards = ['luck-13'];
    const proposed = act(state, 'ana', {
      type: 'proposeTrade',
      to: 'beto',
      give: { money: 0, properties: [], jailFreeCards: 1 },
      receive: { money: 300, properties: [], jailFreeCards: 0 },
      unmortgage: [],
    }).state;
    const after = act(proposed, 'beto', { type: 'acceptTrade', unmortgage: [] }).state;
    expect(player(after, 'beto').jailFreeCards).toEqual(['luck-13']);
    expect(player(after, 'ana').jailFreeCards).toEqual([]);
  });
});
