// Row of players at the top of the game: avatar, cash, status. Tap one to see their properties.
import type { GameState } from '@dono-da-rua/game-core';
import type { PlayerLook } from '../../game/players';
import { money } from '../../game/text';
import type { MoneyPop } from '../../hooks/useAnimatedGame';
import type { Reaction } from '../../net/protocol';
import { Avatar } from '../PlayerCard';

interface PlayersBarProps {
  state: GameState;
  myId: string;
  looks: Map<string, PlayerLook>;
  pops: MoneyPop[];
  reactions: Reaction[];
  onPick: (playerId: string) => void;
  /** One player per line (side column on a computer) instead of a scrolling row. */
  vertical?: boolean;
}

export function PlayersBar({ state, myId, looks, pops, reactions, onPick, vertical = false }: PlayersBarProps) {
  const current = state.players[state.currentPlayer]?.id;
  return (
    <div className={vertical ? 'flex flex-col gap-2 pt-4' : '-mx-2 flex gap-2 overflow-x-auto px-2 pt-5 pb-1 sm:-mx-4 sm:px-4'}>
      {state.players.map((player) => {
        const look = looks.get(player.id);
        const isCurrent = player.id === current && state.status === 'playing';
        const reaction = reactions.filter((r) => r.playerId === player.id).at(-1);
        return (
          <button
            key={player.id}
            type="button"
            onClick={() => onPick(player.id)}
            data-player-chip={player.id}
            className={`relative flex min-w-[7.5rem] shrink-0 items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-transform ${
              isCurrent ? 'bg-stone-700 shadow-[0_0_18px_-4px_rgba(251,191,36,.7)] ring-2 ring-amber-400' : 'bg-stone-800'
            } ${isCurrent && !vertical ? '-translate-y-0.5' : ''} ${player.bankrupt ? 'opacity-40 grayscale' : ''}`}
            style={{ borderLeft: vertical ? `4px solid ${look?.color ?? 'transparent'}` : undefined }}
          >
            <span className="relative">
              {look?.profile ? (
                <Avatar profile={look.profile} size={32} />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-600">{look?.pawn}</span>
              )}
              {reaction && (
                <span
                  key={reaction.id}
                  className="animate-reaction-bubble absolute -top-5 -left-1 z-10 rounded-full bg-white px-1 text-xl leading-tight shadow-lg"
                >
                  {reaction.emoji}
                </span>
              )}
              <span
                className="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
                style={{ background: look?.color }}
              >
                {look?.pawn}
              </span>
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-sm font-semibold">
                {player.name}
                {look?.bot && <span title="Bot"> 🤖</span>}
                {player.id === myId && <span className="font-normal text-stone-400"> (você)</span>}
              </span>
              <span className="text-xs text-stone-300">
                {player.bankrupt ? 'faliu' : <b className="font-semibold text-amber-200 tabular-nums">{money(player.cash)}</b>}
                {player.inJail && ' · 🔒'}
                {(look?.substitute || look?.idle) && !player.bankrupt && ' · 🤖 bot'}
                {look && !look.online && !look.substitute && !player.bankrupt && ' · 📴'}
              </span>
            </span>
            {pops
              .filter((p) => p.playerId === player.id)
              .map((pop) => (
                <span
                  key={pop.key}
                  className={`animate-pop-up pointer-events-none absolute -top-4 right-2 rounded-md px-1.5 text-sm font-bold ${
                    pop.amount >= 0 ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
                  }`}
                >
                  {pop.amount >= 0 ? '+' : '−'}
                  {money(Math.abs(pop.amount))}
                </span>
              ))}
          </button>
        );
      })}
    </div>
  );
}
