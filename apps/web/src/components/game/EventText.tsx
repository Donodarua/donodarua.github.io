import type { GameEvent, GameState } from '@dono-da-rua/game-core';
import { describeEventParts, type Tone } from '../../game/text';

const TONE_CLASS: Record<Tone, string> = {
  gain: 'font-semibold text-emerald-400',
  loss: 'font-semibold text-red-400',
};

/** Classes for a log row: a colored stripe on the left when the event moves money. */
export function eventRowClass(state: GameState, event: GameEvent): string {
  const first = describeEventParts(state, event).find((part) => typeof part !== 'string');
  if (!first || typeof first === 'string') return 'border-l-4 border-transparent';
  return first.tone === 'gain' ? 'border-l-4 border-emerald-500' : 'border-l-4 border-red-500';
}

/** One game event as text: gains in green, losses in red. */
export function EventText({ state, event }: { state: GameState; event: GameEvent }) {
  return (
    <>
      {describeEventParts(state, event).map((part, i) =>
        typeof part === 'string' ? (
          part
        ) : (
          <span key={i} className={TONE_CLASS[part.tone]}>
            {part.text}
          </span>
        ),
      )}
    </>
  );
}
