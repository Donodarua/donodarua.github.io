// Chat and quick reactions kept by the host (REGRAS.md 15).
import { CHAT_HISTORY_SIZE, CHAT_MAX_LENGTH, REACTION_COOLDOWN_MS, REACTIONS, type ChatMessage, type Reaction } from './protocol';
import { randomId } from './storage';

export class ChatRoom {
  messages: ChatMessage[] = [];
  private readonly lastReaction = new Map<string, number>();

  constructor(private readonly now: () => number) {}

  /** A player's message, cleaned up. null if there is nothing to send. */
  post(playerId: string, text: unknown): ChatMessage | null {
    if (typeof text !== 'string') return null;
    const clean = text.trim().slice(0, CHAT_MAX_LENGTH);
    if (clean.length === 0) return null;
    return this.add({ id: randomId(6), playerId, text: clean, at: this.now() });
  }

  /** A message from the game itself, such as a closed deal. */
  system(about: string, text: string): ChatMessage {
    return this.add({ id: randomId(6), playerId: about, text, at: this.now(), system: true });
  }

  /** A quick reaction, if the emoji is known and the player is not sending too fast. */
  react(playerId: string, emoji: unknown): Reaction | null {
    if (typeof emoji !== 'string' || !(REACTIONS as readonly string[]).includes(emoji)) return null;
    const at = this.now();
    if (at - (this.lastReaction.get(playerId) ?? -Infinity) < REACTION_COOLDOWN_MS) return null;
    this.lastReaction.set(playerId, at);
    return { id: randomId(6), playerId, emoji, at };
  }

  private add(message: ChatMessage): ChatMessage {
    this.messages = [...this.messages, message].slice(-CHAT_HISTORY_SIZE);
    return message;
  }
}
