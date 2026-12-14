// "Enquanto você estava fora": shown when this player comes back to the game.
import type { GameState } from '@dono-da-rua/game-core';
import type { AwaySummary } from '../../game/away-summary';
import { money, spaceName } from '../../game/text';
import { EventText, eventRowClass } from './EventText';

interface AwaySummaryCardProps {
  state: GameState;
  summary: AwaySummary;
  onClose: () => void;
}

export function AwaySummaryCard({ state, summary, onClose }: AwaySummaryCardProps) {
  const { cashDelta, gained, lost, events } = summary;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={onClose}>
      <section
        role="dialog"
        aria-labelledby="away-title"
        className="animate-card-in flex max-h-[80dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-2xl border border-stone-700 bg-stone-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="away-title" className="text-lg font-bold text-amber-300">
          👋 Enquanto você estava fora
        </h2>
        {cashDelta !== 0 && (
          <p className={`text-base font-semibold ${cashDelta > 0 ? 'text-emerald-300' : 'text-red-300'}`}>
            {cashDelta > 0 ? `Você ganhou ${money(cashDelta)}` : `Você gastou ${money(-cashDelta)}`}
          </p>
        )}
        {gained.length > 0 && <p className="text-sm text-emerald-200">Ficou com: {gained.map((s) => spaceName(state, s)).join(', ')}</p>}
        {lost.length > 0 && <p className="text-sm text-red-200">Perdeu: {lost.map((s) => spaceName(state, s)).join(', ')}</p>}
        {events.length > 0 && (
          <ol className="flex flex-col gap-1 text-sm">
            {events.map((event, i) => (
              <li key={i} className={`rounded-lg bg-stone-800/70 px-3 py-1.5 ${eventRowClass(state, event)}`}>
                <EventText state={state} event={event} />
              </li>
            ))}
          </ol>
        )}
        <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-amber-400 font-bold text-stone-900">
          Entendi
        </button>
      </section>
    </div>
  );
}
