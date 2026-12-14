import { describe, expect, it } from 'vitest';
import { getPhase } from './helpers';
import { act, give, newGame, place, player, prop, setCash, stackCard } from './test-utils';

// Sorte at 7, 22, 36. Revés at 2, 17, 33.
function drawLuck(cardId: string, from = 4, dice: [number, number] = [1, 2]) {
  const state = place(stackCard(newGame(), 'luck', cardId), 'ana', from);
  return act(state, 'ana', { type: 'roll' }, [dice]);
}

function drawSetback(cardId: string, from = 0, dice: [number, number] = [1, 1]) {
  const state = place(stackCard(newGame(), 'setback', cardId), 'ana', from);
  return act(state, 'ana', { type: 'roll' }, [dice]);
}

describe('cards', () => {
  it('receive: adds money', () => {
    const { state, events } = drawLuck('luck-07');
    expect(player(state, 'ana').cash).toBe(17_000);
    expect(events).toContainEqual({ type: 'cardDrawn', playerId: 'ana', deck: 'luck', cardId: 'luck-07' });
  });

  it('pay: takes money to the bank', () => {
    expect(player(drawSetback('setback-02', 0, [1, 1]).state, 'ana').cash).toBe(14_000);
  });

  it('the used card goes to the bottom of the deck', () => {
    const { state } = drawLuck('luck-01');
    expect(state.decks.luck.at(-1)).toBe('luck-01');
    expect(state.decks.luck).toHaveLength(16);
  });

  it('receive from each player', () => {
    const { state } = drawLuck('luck-05');
    expect(player(state, 'ana').cash).toBe(15_400);
    expect(player(state, 'beto').cash).toBe(14_800);
  });

  it('pay each player', () => {
    const { state } = drawSetback('setback-08');
    expect(player(state, 'ana').cash).toBe(14_600);
    expect(player(state, 'caio').cash).toBe(15_200);
  });

  it('advance to a space: passes the start when going around', () => {
    // From Sorte at 36 to Largo do Chorinho (19): wraps around.
    const { state } = drawLuck('luck-11', 33, [1, 2]);
    expect(player(state, 'ana').position).toBe(19);
    expect(player(state, 'ana').cash).toBe(17_000);
    expect(getPhase(state)).toBe('buyDecision');
  });

  it('advance to the start pays the bonus', () => {
    const { state } = drawLuck('luck-08');
    expect(player(state, 'ana').position).toBe(0);
    expect(player(state, 'ana').cash).toBe(18_000); // 2.000 + 1.000 for stopping exactly on it
  });

  it('advance to the nearest metro station and pay its rent', () => {
    const state = give(place(stackCard(newGame(), 'luck', 'luck-09'), 'ana', 19), 'beto', [25]);
    const after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state; // Sorte at 22 -> Metrô Sul (25)
    expect(player(after, 'ana').position).toBe(25);
    expect(player(after, 'beto').cash).toBe(15_250);
  });

  it('move back 3 spaces, without the start bonus', () => {
    const { state } = drawSetback('setback-09'); // Revés at 2 -> 39 (Ilha dos Magnatas)
    expect(player(state, 'ana').position).toBe(39);
    expect(player(state, 'ana').cash).toBe(15_000);
  });

  it('go to jail', () => {
    const { state } = drawSetback('setback-06');
    expect(player(state, 'ana').inJail).toBe(true);
    expect(state.turn.canRollAgain).toBe(false);
  });

  it('get out of jail card is kept and leaves the deck', () => {
    const { state } = drawLuck('luck-13');
    expect(player(state, 'ana').jailFreeCards).toEqual(['luck-13']);
    expect(state.decks.luck).not.toContain('luck-13');
  });

  it('repairs: pays per house and per hotel', () => {
    const state = give(newGame(), 'ana', [1, 3], 2);
    give(state, 'ana', [6, 8, 9], 5);
    stackCard(state, 'setback', 'setback-04');
    const after = act(state, 'ana', { type: 'roll' }, [[1, 1]]).state;
    expect(player(after, 'ana').cash).toBe(15_000 - 4 * 250 - 3 * 1_000);
  });

  it('a card payment without cash creates a debt', () => {
    const state = setCash(stackCard(newGame(), 'setback', 'setback-07'), 'ana', 100);
    const after = act(state, 'ana', { type: 'roll' }, [[1, 1]]).state;
    expect(getPhase(after)).toBe('debt');
    expect(after.debts).toEqual([{ debtor: 'ana', creditor: null, amount: 1_500, toPot: false }]);
    expect(prop(after, 1).owner).toBeNull();
  });
});
