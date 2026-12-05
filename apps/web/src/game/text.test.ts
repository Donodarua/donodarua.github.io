import { createGame, type GameEvent } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { describeEvent, describeEventParts } from './text';

const state = createGame({
  players: [
    { id: 'ana', name: 'Ana', isBot: false },
    { id: 'beto', name: 'Beto', isBot: false },
  ],
  seed: 1,
});
const parts = (event: GameEvent) => describeEventParts(state, event);

describe('describeEventParts', () => {
  it('paints the payer red and the player who gets the money green', () => {
    expect(parts({ type: 'paid', from: 'beto', to: 'ana', amount: 1_200, reason: 'rent' })).toEqual([
      { text: 'Beto pagou D$ 1.200', tone: 'loss' },
      ' de aluguel a ',
      { text: 'Ana', tone: 'gain' },
      '.',
    ]);
  });

  it('paints a payment to the bank red', () => {
    expect(parts({ type: 'paid', from: 'ana', to: null, amount: 2_000, reason: 'tax' })).toEqual([
      { text: 'Ana pagou D$ 2.000', tone: 'loss' },
      ' de imposto ao banco.',
    ]);
  });

  it('paints money received green, with the reason', () => {
    expect(parts({ type: 'received', playerId: 'ana', amount: 750, reason: 'mortgage' })).toEqual([
      { text: 'Ana recebeu D$ 750 da hipoteca.', tone: 'gain' },
    ]);
    expect(parts({ type: 'passedStart', playerId: 'beto', amount: 2_000 })).toEqual([
      { text: 'Beto passou pela Largada e recebeu D$ 2.000.', tone: 'gain' },
    ]);
  });

  it('paints setbacks red and leaves neutral events plain', () => {
    expect(parts({ type: 'bankrupt', playerId: 'beto', creditor: 'ana' })).toEqual([{ text: 'Beto faliu.', tone: 'loss' }]);
    expect(parts({ type: 'diceRolled', playerId: 'ana', dice: [3, 4] })).toEqual(['Ana tirou 3 e 4.']);
  });

  it('has no emojis', () => {
    const text = describeEvent(state, { type: 'turnStarted', playerId: 'ana', round: 2 });
    expect(text).toBe('Vez de Ana (rodada 2).');
  });
});
