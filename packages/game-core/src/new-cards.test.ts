import { describe, expect, it } from 'vitest';
import { decideBotAction } from './bot';
import { getPhase } from './helpers';
import { act, fail, give, newGame, place, player, stackCard } from './test-utils';

// Sorte at 7 (from 4 with 1+2). Revés at 2 (from 0 with 1+1).
function drawLuck(cardId: string) {
  return act(place(stackCard(newGame(), 'luck', cardId), 'ana', 4), 'ana', { type: 'roll' }, [[1, 2]]);
}
function drawSetback(cardId: string) {
  return act(place(stackCard(newGame(), 'setback', cardId), 'ana', 0), 'ana', { type: 'roll' }, [[1, 1]]);
}

describe('choice cards', () => {
  it('the turn waits for the choice', () => {
    const { state } = drawLuck('luck-17');
    expect(getPhase(state)).toBe('cardChoice');
    expect(state.pendingCard).toEqual({ playerId: 'ana', cardId: 'luck-17' });
    expect(fail(state, 'ana', { type: 'endTurn' })).toBe('WRONG_PHASE');
    expect(fail(state, 'beto', { type: 'chooseCard', option: 0 })).toBe('NOT_YOUR_TURN');
  });

  it('option 1: receive 300', () => {
    const { state, events } = act(drawLuck('luck-17').state, 'ana', { type: 'chooseCard', option: 1 });
    expect(player(state, 'ana').cash).toBe(15_300);
    expect(state.pendingCard).toBeNull();
    expect(events[0]).toEqual({ type: 'cardChoice', playerId: 'ana', cardId: 'luck-17', option: 1 });
  });

  it('option 0: move 2 spaces and resolve the space', () => {
    const { state } = act(drawLuck('luck-17').state, 'ana', { type: 'chooseCard', option: 0 });
    expect(player(state, 'ana').position).toBe(9);
    expect(getPhase(state)).toBe('buyDecision');
  });

  it('setback choice: pay 500 or go back 3', () => {
    const drawn = drawSetback('setback-17').state;
    expect(player(act(drawn, 'ana', { type: 'chooseCard', option: 0 }).state, 'ana').cash).toBe(14_500);
    expect(player(act(drawn, 'ana', { type: 'chooseCard', option: 1 }).state, 'ana').position).toBe(39);
  });

  it('bots choose money over moving, and moving over paying', () => {
    expect(decideBotAction(drawLuck('luck-17').state, 'ana', { level: 'medium' })).toEqual({ type: 'chooseCard', option: 1 });
    expect(decideBotAction(drawSetback('setback-17').state, 'ana', { level: 'medium' })).toEqual({ type: 'chooseCard', option: 1 });
  });
});

describe('cards about the player ahead and properties', () => {
  it('collect from the nearest player ahead', () => {
    let state = stackCard(newGame(), 'luck', 'luck-18');
    state = place(place(place(state, 'ana', 4), 'beto', 20), 'caio', 10);
    state = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(player(state, 'ana').cash).toBe(15_300);
    expect(player(state, 'caio').cash).toBe(14_700);
    expect(player(state, 'beto').cash).toBe(15_000);
  });

  it('pay the nearest player ahead', () => {
    let state = stackCard(newGame(), 'setback', 'setback-18');
    state = place(place(state, 'beto', 5), 'caio', 30);
    state = act(state, 'ana', { type: 'roll' }, [[1, 1]]).state;
    expect(player(state, 'ana').cash).toBe(14_700);
    expect(player(state, 'beto').cash).toBe(15_300);
  });

  it('nobody ahead (everyone on the same space): nothing happens', () => {
    let state = stackCard(newGame(), 'setback', 'setback-18');
    state = place(place(state, 'beto', 2), 'caio', 2);
    state = act(state, 'ana', { type: 'roll' }, [[1, 1]]).state;
    expect(player(state, 'ana').cash).toBe(15_000);
  });

  it('receive and pay per property', () => {
    const rich = give(stackCard(newGame(), 'luck', 'luck-19'), 'ana', [1, 3, 39]);
    expect(player(act(place(rich, 'ana', 4), 'ana', { type: 'roll' }, [[1, 2]]).state, 'ana').cash).toBe(15_300);
    const taxed = give(stackCard(newGame(), 'setback', 'setback-19'), 'ana', [6, 8]);
    expect(player(act(taxed, 'ana', { type: 'roll' }, [[1, 1]]).state, 'ana').cash).toBe(14_800);
  });
});

describe('bot card choice looks where it lands', () => {
  it('pays instead of going back onto "Vá para a Prisão"', () => {
    // Revés at 33; going back 3 lands on 30 (Vá para a Prisão).
    let state = place(stackCard(newGame(), 'setback', 'setback-17'), 'ana', 30);
    state = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(decideBotAction(state, 'ana', { level: 'medium' })).toEqual({ type: 'chooseCard', option: 0 });
  });
});
