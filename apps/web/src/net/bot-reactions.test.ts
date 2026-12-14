import { describe, expect, it } from 'vitest';
import { botReactions } from './bot-reactions';

describe('botReactions', () => {
  const isBot = (id: string) => id.startsWith('bot');

  it('a bot that pays a big rent may react, people never get a reaction', () => {
    const events = [{ type: 'paid' as const, from: 'bot1', to: 'ana', amount: 2_000, reason: 'rent' as const }];
    const reactions = botReactions(events, isBot, () => 0);
    expect(reactions).toEqual([{ playerId: 'bot1', emoji: '😡' }]);
  });

  it('small payments and unlucky draws give no reaction', () => {
    const small = [{ type: 'paid' as const, from: 'bot1', to: 'ana', amount: 200, reason: 'rent' as const }];
    expect(botReactions(small, isBot, () => 0)).toEqual([]);
    const big = [{ type: 'paid' as const, from: 'bot1', to: 'bot2', amount: 2_000, reason: 'rent' as const }];
    expect(botReactions(big, isBot, () => 0.99)).toEqual([]);
  });

  it('at most one reaction per bot', () => {
    const events = [
      { type: 'wentToJail' as const, playerId: 'bot1' },
      { type: 'bankrupt' as const, playerId: 'bot1', creditor: null },
    ];
    expect(botReactions(events, isBot, () => 0)).toHaveLength(1);
  });
});
