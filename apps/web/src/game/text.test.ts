import { createGame, type GameEvent, type TradeAssets } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { describeClosedTrade, describeEvent, describeEventParts, spaceName } from './text';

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

  it('tells when the start bonus was paid for stopping on it', () => {
    expect(parts({ type: 'passedStart', playerId: 'beto', amount: 3_000, bonus: 1_000 })).toEqual([
      { text: 'Beto parou na Largada e recebeu D$ 3.000 (bônus de D$ 1.000).', tone: 'gain' },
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

describe('describeClosedTrade', () => {
  const none: TradeAssets = { money: 0, properties: [], jailFreeCards: 0 };
  const deal = (give: TradeAssets, receive: TradeAssets, debtRelief?: number) =>
    describeClosedTrade(state, { type: 'tradeAccepted', from: 'ana', to: 'beto', give, receive, ...(debtRelief ? { debtRelief } : {}) });
  const a = spaceName(state, 1);
  const b = spaceName(state, 3);

  it('says who bought what and for how much', () => {
    expect(deal({ ...none, money: 3_000 }, { ...none, properties: [1, 3] })).toBe(
      `🤝 Negócio fechado: Ana comprou ${a} e ${b} de Beto por D$ 3.000.`,
    );
    expect(deal({ ...none, properties: [1] }, { ...none, money: 900 })).toBe(`🤝 Negócio fechado: Beto comprou ${a} de Ana por D$ 900.`);
  });

  it('describes swaps with every item', () => {
    expect(deal({ ...none, properties: [1], money: 200 }, { ...none, properties: [3], jailFreeCards: 1 })).toBe(
      `🤝 Negócio fechado: Ana deu ${a} e D$ 200 a Beto e recebeu ${b} e 1 carta de saída livre.`,
    );
  });

  it('describes debt deals', () => {
    expect(deal({ ...none, properties: [1] }, none, 6_000)).toBe(
      `🤝 Acordo de dívida: Ana entregou ${a} a Beto, que abateu D$ 6.000 da dívida.`,
    );
  });
});
