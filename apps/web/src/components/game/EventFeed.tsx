// Phone only: the last few game events, live, in a small box under the board.
// Tapping it opens the full history. On wide screens the side column shows the log instead.
import type { GameEvent, GameState } from '@dono-da-rua/game-core';
import { EventText } from './EventText';

const SHOWN = 3;

interface EventFeedProps {
  state: GameState;
  log: GameEvent[];
  logSeq: number;
  onOpen: () => void;
}

export function EventFeed({ state, log, logSeq, onOpen }: EventFeedProps) {
  const recent = log.slice(-SHOWN);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Ver todos os acontecimentos"
      className="flex h-[4.5rem] w-full flex-col justify-end gap-0.5 overflow-hidden rounded-xl bg-black/35 px-3 py-1.5 text-left text-[13px] leading-snug ring-1 ring-white/10 lg:hidden"
    >
      {recent.length === 0 && <span className="text-stone-400">Os acontecimentos da partida aparecem aqui.</span>}
      {recent.map((event, i) => {
        const age = recent.length - 1 - i;
        return (
          <span
            key={logSeq - age}
            className={`animate-feed-in truncate ${age === 0 ? 'text-stone-50' : age === 1 ? 'text-stone-200 opacity-80' : 'text-stone-300 opacity-60'}`}
          >
            <EventText state={state} event={event} />
          </span>
        );
      })}
    </button>
  );
}
