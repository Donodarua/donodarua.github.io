// Bots react to what happens to them with the quick reactions people use (not always).
import type { GameEvent } from '@dono-da-rua/game-core';

/** Payments from this much on get a reaction. */
export const BIG_PAYMENT = 1_000;
/** Chance a bot reacts to something that happened to it. */
export const BOT_REACTION_CHANCE = 0.4;

export interface BotReaction {
  playerId: string;
  emoji: string;
}

/** At most one reaction per bot for these events. */
export function botReactions(events: readonly GameEvent[], isBot: (id: string) => boolean, random: () => number): BotReaction[] {
  const chosen = new Map<string, string>();
  const pick = (playerId: string | null, options: string[]) => {
    if (!playerId || !isBot(playerId) || chosen.has(playerId)) return;
    if (random() >= BOT_REACTION_CHANCE) return;
    chosen.set(playerId, options[Math.floor(random() * options.length)] ?? options[0]!);
  };
  for (const event of events) {
    switch (event.type) {
      case 'bankrupt':
        pick(event.playerId, ['😭']);
        break;
      case 'paid':
        if (event.amount >= BIG_PAYMENT && event.reason === 'rent') {
          pick(event.from, ['😡', '😭', '😱']);
          pick(event.to, ['🤑', '😂']);
        }
        break;
      case 'tradeAccepted':
        pick(event.from, ['🤑', '👏']);
        pick(event.to, ['🤑', '👏']);
        break;
      case 'auctionEnded':
        pick(event.winner, ['🔥', '🤑']);
        break;
      case 'wentToJail':
        pick(event.playerId, ['😱', '🙏']);
        break;
      case 'gameOver':
        for (const id of event.winners) pick(id, ['🔥', '👏']);
        break;
      default:
        break;
    }
  }
  return [...chosen].map(([playerId, emoji]) => ({ playerId, emoji }));
}
