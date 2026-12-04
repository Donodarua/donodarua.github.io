import { CLASSIC_RULESET, createConfig, createGame, type GameState, type Trade } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { counterForm, EMPTY_FORM, formToOffer, isEmptyForm, toggle, tradableSpaces } from './trade-form';

function game(): GameState {
  return createGame({
    players: [
      { id: 'a', name: 'Ana', isBot: false },
      { id: 'b', name: 'Beto', isBot: false },
    ],
    seed: 1,
    config: createConfig({}),
    ruleset: CLASSIC_RULESET,
  });
}

describe('trade form', () => {
  it('turns the typed form into an engine offer', () => {
    const offer = formToOffer({
      ...EMPTY_FORM,
      partner: 'b',
      giveMoney: '1.500',
      askMoney: '',
      give: [1],
      ask: [3, 6],
      askCards: 1,
    });
    expect(offer).toEqual({
      give: { money: 1500, properties: [1], jailFreeCards: 0 },
      receive: { money: 0, properties: [3, 6], jailFreeCards: 1 },
    });
  });

  it('knows when nothing was offered', () => {
    expect(isEmptyForm(EMPTY_FORM)).toBe(true);
    expect(isEmptyForm({ ...EMPTY_FORM, askMoney: '10' })).toBe(false);
  });

  it('mirrors a received proposal for a counterproposal', () => {
    const trade: Trade = {
      from: 'a',
      to: 'b',
      give: { money: 100, properties: [1], jailFreeCards: 0 },
      receive: { money: 0, properties: [3], jailFreeCards: 1 },
    };
    expect(counterForm(trade)).toMatchObject({ partner: 'a', giveMoney: '', askMoney: '100', give: [3], ask: [1], giveCards: 1 });
  });

  it('toggles properties in order', () => {
    expect(toggle([3], 1)).toEqual([1, 3]);
    expect(toggle([1, 3], 1)).toEqual([3]);
  });

  it('marks mortgaged properties and those whose group has buildings as not tradable', () => {
    const state = game();
    for (const i of [1, 3, 6, 8]) state.properties[i] = { owner: 'a', level: 0, mortgaged: false };
    state.properties[1] = { owner: 'a', level: 2, mortgaged: false };
    state.properties[8] = { owner: 'a', level: 0, mortgaged: true };
    expect(tradableSpaces(state, 'a')).toEqual([
      { index: 1, reason: 'tem construções no grupo' },
      { index: 3, reason: 'tem construções no grupo' },
      { index: 6, reason: null },
      { index: 8, reason: 'hipotecada' },
    ]);
  });
});
