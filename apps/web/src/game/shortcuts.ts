// Keyboard shortcuts on a computer. Each key maps to an action; the action is only sent when
// the rules engine says it is allowed right now (so a key never does anything surprising).
import type { ActionBody, GameState } from '@dono-da-rua/game-core';
import { whyNot } from './dry-run';

export interface Shortcut {
  keys: string[];
  label: string;
}

/** Shown in the help list. */
export const SHORTCUTS: Shortcut[] = [
  { keys: ['Espaço', 'R'], label: 'Rolar os dados' },
  { keys: ['Enter'], label: 'Encerrar a vez' },
  { keys: ['C'], label: 'Comprar o imóvel' },
  { keys: ['N'], label: 'Não comprar (pagar o aluguel base)' },
  { keys: ['P'], label: 'Minhas propriedades' },
  { keys: ['T'], label: 'Negociar' },
  { keys: ['L'], label: 'Acontecimentos e regras' },
  { keys: ['Esc'], label: 'Fechar a janela aberta' },
];

export type ShortcutResult = { kind: 'act'; body: ActionBody } | { kind: 'sheet'; sheet: 'properties' | 'trade' | 'log' } | null;

/** What a key does now, or null. `key` is KeyboardEvent.key. */
export function shortcutFor(key: string, state: GameState, myId: string): ShortcutResult {
  const k = key.length === 1 ? key.toLowerCase() : key;
  const tryAct = (...bodies: ActionBody[]): ShortcutResult => {
    const body = bodies.find((b) => whyNot(state, myId, b) === null);
    return body ? { kind: 'act', body } : null;
  };
  switch (k) {
    case ' ':
    case 'r':
      return tryAct({ type: 'roll' });
    case 'Enter':
      return tryAct({ type: 'endTurn' });
    case 'c':
      return tryAct({ type: 'buy' });
    case 'n':
      return tryAct({ type: 'declineBuy' });
    case 'p':
      return { kind: 'sheet', sheet: 'properties' };
    case 't':
      return { kind: 'sheet', sheet: 'trade' };
    case 'l':
      return { kind: 'sheet', sheet: 'log' };
    default:
      return null;
  }
}

/** Typing in a field (chat, trade amounts) must not trigger shortcuts. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}
