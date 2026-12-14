// Hora Extra: a banner while it is on, and a vote dialog while it is being decided.
import type { ActionBody, GameState } from '@dono-da-rua/game-core';
import { cityEventText, cityEventTitle, playerName } from '../../game/text';

export function OvertimeBanner({ state }: { state: GameState }) {
  const ot = state.overtime;
  if (ot.status !== 'active' || state.status !== 'playing') return null;
  const left = ot.endsAtRound - state.round + 1;
  return (
    <p className="rounded-xl bg-red-950 px-3 py-2 text-center text-sm font-semibold text-red-200">
      ⏱️ Hora Extra: prejuízos ×{state.config.overtime.multiplier} · {left === 1 ? 'última rodada' : `faltam ${left} rodadas`}
    </p>
  );
}

/** The city event going on now (house rule, REGRAS.md 18). */
export function CityEventBanner({ state }: { state: GameState }) {
  const running = state.cityEvent;
  if (!running || state.status !== 'playing') return null;
  return (
    <p className="rounded-xl bg-indigo-950 px-3 py-2 text-center text-sm text-indigo-100 ring-1 ring-indigo-800">
      🏙️ <b>{cityEventTitle(running.event)}</b>: {cityEventText(running.event)}
    </p>
  );
}

export function OvertimeVote({ state, myId, act }: { state: GameState; myId: string; act: (body: ActionBody) => void }) {
  const ot = state.overtime;
  if (ot.status !== 'voting' || state.status !== 'playing') return null;
  const alive = state.players.filter((p) => !p.bankrupt);
  const me = alive.find((p) => p.id === myId);
  const voted = ot.votes.includes(myId);

  return (
    <div className="fixed inset-x-0 top-0 z-40 mx-auto max-w-lg p-3">
      <div className="animate-sheet-up flex flex-col gap-2 rounded-2xl border border-amber-400 bg-stone-900 p-4 shadow-2xl">
        <p className="font-bold">⏱️ Votação da Hora Extra</p>
        <p className="text-sm text-stone-300">
          Prejuízos ×{state.config.overtime.multiplier} por {state.config.overtime.rounds} rodadas; depois vence o maior patrimônio. Precisa
          de todos.
        </p>
        <p className="text-sm text-stone-400">
          Aceitaram: {ot.votes.map((id) => playerName(state, id)).join(', ') || 'ninguém ainda'} ({ot.votes.length}/{alive.length})
        </p>
        {me && !voted ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => act({ type: 'voteOvertime', accept: true })}
              className="min-h-11 flex-1 rounded-xl bg-amber-400 font-bold text-stone-900"
            >
              Aceitar
            </button>
            <button
              type="button"
              onClick={() => act({ type: 'voteOvertime', accept: false })}
              className="min-h-11 flex-1 rounded-xl bg-stone-700 font-semibold"
            >
              Recusar
            </button>
          </div>
        ) : (
          <p className="text-sm text-amber-300">{me ? 'Você aceitou. Esperando os outros...' : 'Esperando os jogadores...'}</p>
        )}
      </div>
    </div>
  );
}
