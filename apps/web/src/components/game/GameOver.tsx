// End of the game: winner, why it ended, and everyone ranked by net worth.
import { netWorth, type GameState } from '@dono-da-rua/game-core';
import type { PlayerLook } from '../../game/players';
import { END_REASON, money } from '../../game/text';
import { Avatar, PlayerName } from '../PlayerCard';
import { Confetti } from './Confetti';
import { Retrospective } from './Retrospective';

interface GameOverProps {
  state: GameState;
  looks: Map<string, PlayerLook>;
  isHost: boolean;
  onBackToLobby: () => void;
  onLeave: () => void;
  onDownloadRecording?: (() => void) | undefined;
}

export function GameOver({ state, looks, isHost, onBackToLobby, onLeave, onDownloadRecording }: GameOverProps) {
  if (state.status !== 'finished') return null;
  const ranking = [...state.players].sort((a, b) => {
    if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
    return netWorth(state, b.id) - netWorth(state, a.id);
  });
  const winners = state.winners.map((id) => looks.get(id)).filter((l): l is PlayerLook => !!l);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <Confetti />
      <div className="animate-card-in flex max-h-[90dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-3xl border-2 border-amber-400 bg-stone-900 p-6 text-center shadow-[0_0_60px_-10px_rgba(251,191,36,.5)]">
        <p className="animate-float-slow text-6xl drop-shadow-[0_0_18px_rgba(251,191,36,.6)]">🏆</p>
        <div className="flex flex-col items-center gap-2">
          {winners.map((w) => (
            <div key={w.id} className="flex flex-col items-center gap-1">
              {w.profile ? <Avatar profile={w.profile} size={80} /> : <span className="text-5xl">{w.pawn}</span>}
              {w.profile ? <PlayerName profile={w.profile} className="text-3xl" /> : <span className="text-3xl">{w.name}</span>}
              {w.profile?.victoryPhrase && (
                <p className="max-w-full rounded-2xl bg-stone-800 px-4 py-2 text-lg break-words text-stone-100 italic">
                  “{w.profile.victoryPhrase}”
                </p>
              )}
            </div>
          ))}
          <p className="text-xl font-bold text-amber-300">{winners.length > 1 ? 'venceram!' : 'é o Dono da Rua!'}</p>
          {state.endReason && <p className="text-sm text-stone-400">{END_REASON[state.endReason]}</p>}
        </div>

        <ol className="flex flex-col gap-1 text-left">
          {ranking.map((player, i) => {
            const look = looks.get(player.id);
            return (
              <li key={player.id} className="flex items-center gap-3 rounded-xl bg-stone-800 px-3 py-2">
                <span className="w-6 text-center font-bold text-stone-400">{i + 1}º</span>
                <span>{look?.pawn}</span>
                <span className="flex-1 truncate">{player.name}</span>
                <span className="text-sm">{player.bankrupt ? 'faliu' : money(netWorth(state, player.id))}</span>
              </li>
            );
          })}
        </ol>

        <Retrospective state={state} looks={looks} />

        {isHost ? (
          <div className="flex flex-col gap-2">
            <button type="button" onClick={onBackToLobby} className="min-h-12 rounded-xl bg-amber-400 font-bold text-stone-900">
              Jogar de novo (voltar à sala)
            </button>
            {onDownloadRecording && (
              <button type="button" onClick={onDownloadRecording} className="min-h-11 rounded-xl bg-stone-700">
                💾 Baixar a gravação
              </button>
            )}
            <button type="button" onClick={onLeave} className="min-h-11 rounded-xl bg-stone-700">
              Encerrar a sala
            </button>
          </div>
        ) : (
          <p className="text-sm text-stone-400">Esperando o anfitrião decidir se tem revanche...</p>
        )}
      </div>
    </div>
  );
}
