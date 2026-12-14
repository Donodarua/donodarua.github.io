// Turns the events of one action into a queue of small visual steps (dice, pawn hops, cards,
// money pops, sounds). Pure: the hook in hooks/useAnimatedGame.ts plays the queue.
import type { DeckKind, GameEvent } from '@dono-da-rua/game-core';
import type { SoundName } from './sound';

export const DICE_MS = 950;
export const HOP_MS = 120;
export const JUMP_MS = 250;
/** Longest a batch may take; pawn hops are sped up to fit. */
export const MAX_BATCH_MS = 3000;
/** Longest walk shown hop by hop; longer moves (backwards, far cards) jump. */
const MAX_WALK = 12;

export type AnimStep =
  | { kind: 'dice'; playerId: string; dice: [number, number]; ms: number }
  | { kind: 'move'; playerId: string; to: number; ms: number; sound?: SoundName }
  | { kind: 'card'; playerId: string; deck: DeckKind; cardId: string; ms: number }
  | { kind: 'money'; playerId: string; amount: number; ms: number }
  /** Coins flying from one player to another; null = the bank. */
  | { kind: 'transfer'; from: string | null; to: string | null; amount: number; ms: number }
  | { kind: 'sound'; sound: SoundName; ms: number };

export interface BuildOptions {
  boardSize: number;
  jail: number;
  reducedMotion: boolean;
}

export function buildSteps(events: GameEvent[], options: BuildOptions): AnimStep[] {
  const { boardSize, jail, reducedMotion } = options;
  const steps: AnimStep[] = [];

  for (const event of events) {
    switch (event.type) {
      case 'diceRolled':
        steps.push({ kind: 'dice', playerId: event.playerId, dice: event.dice, ms: DICE_MS });
        break;
      case 'moved': {
        const distance = (event.to - event.from + boardSize) % boardSize;
        steps.push({ kind: 'move', playerId: event.playerId, to: event.from, ms: 0 });
        if (distance >= 1 && distance <= MAX_WALK) {
          for (let i = 1; i <= distance; i++) {
            steps.push({ kind: 'move', playerId: event.playerId, to: (event.from + i) % boardSize, ms: HOP_MS, sound: 'step' });
          }
        } else {
          steps.push({ kind: 'move', playerId: event.playerId, to: event.to, ms: JUMP_MS, sound: 'step' });
        }
        break;
      }
      case 'wentToJail':
        steps.push({ kind: 'move', playerId: event.playerId, to: jail, ms: JUMP_MS, sound: 'jail' });
        break;
      case 'cardDrawn':
        steps.push({ kind: 'card', playerId: event.playerId, deck: event.deck, cardId: event.cardId, ms: 0 });
        steps.push({ kind: 'sound', sound: 'card', ms: 0 });
        break;
      case 'paid':
        steps.push({ kind: 'money', playerId: event.from, amount: -event.amount, ms: 0 });
        if (event.to !== null) steps.push({ kind: 'money', playerId: event.to, amount: event.amount, ms: 0 });
        if (!reducedMotion) steps.push({ kind: 'transfer', from: event.from, to: event.to, amount: event.amount, ms: 0 });
        steps.push({ kind: 'sound', sound: 'pay', ms: 0 });
        break;
      case 'received':
      case 'passedStart':
        steps.push({ kind: 'money', playerId: event.playerId, amount: event.amount, ms: 0 });
        if (!reducedMotion) steps.push({ kind: 'transfer', from: null, to: event.playerId, amount: event.amount, ms: 0 });
        steps.push({ kind: 'sound', sound: 'coin', ms: 0 });
        break;
      case 'auctionEnded':
        if (event.winner) steps.push({ kind: 'sound', sound: 'hammer', ms: 0 });
        break;
      case 'bidPlaced':
        steps.push({ kind: 'sound', sound: 'bid', ms: 0 });
        break;
      case 'built':
        steps.push({ kind: 'sound', sound: 'build', ms: 0 });
        break;
      case 'tradeProposed':
        steps.push({ kind: 'sound', sound: 'notify', ms: 0 });
        break;
      case 'gameOver':
        steps.push({ kind: 'sound', sound: 'fanfare', ms: 0 });
        break;
      default:
        break;
    }
  }

  if (reducedMotion) return steps.map((s) => ({ ...s, ms: 0 }));
  return fitToBudget(steps);
}

/** Speeds up pawn hops so the whole batch stays under MAX_BATCH_MS. */
function fitToBudget(steps: AnimStep[]): AnimStep[] {
  const total = steps.reduce((sum, s) => sum + s.ms, 0);
  if (total <= MAX_BATCH_MS) return steps;
  const fixed = steps.filter((s) => s.kind !== 'move').reduce((sum, s) => sum + s.ms, 0);
  const moving = total - fixed;
  const factor = Math.max(0.2, (MAX_BATCH_MS - fixed) / moving);
  return steps.map((s) => (s.kind === 'move' ? { ...s, ms: Math.floor(s.ms * factor) } : s));
}

export function totalMs(steps: AnimStep[]): number {
  return steps.reduce((sum, s) => sum + s.ms, 0);
}
