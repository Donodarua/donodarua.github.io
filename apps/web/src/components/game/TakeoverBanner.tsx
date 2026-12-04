// Who dropped out of the game, and when the bot takes over for them (REGRAS.md 12.1).
import type { GameState } from '@dono-da-rua/game-core';
import { useEffect, useState } from 'react';
import type { PlayerLook } from '../../game/players';

interface TakeoverBannerProps {
  state: GameState;
  looks: Map<string, PlayerLook>;
  takeoverSec: number | null;
}

function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function TakeoverBanner({ state, looks, takeoverSec }: TakeoverBannerProps) {
  const [now, setNow] = useState(() => Date.now());
  const alive = state.players.filter((p) => !p.bankrupt).map((p) => looks.get(p.id));
  const dropped = alive.filter((look): look is PlayerLook => look !== undefined && !look.bot && !look.online);
  const counting = dropped.some((look) => look.takeoverAt !== null);

  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [counting]);

  if (dropped.length === 0 || state.status !== 'playing') return null;
  return (
    <div className="flex flex-col gap-1">
      {dropped.map((look) => (
        <p key={look.id} className="rounded-xl bg-sky-950 px-3 py-2 text-sm text-sky-100">
          {look.substitute
            ? `🤖 ${look.name} caiu. O bot está jogando por ${look.name} até a volta.`
            : look.takeoverAt !== null
              ? `📴 ${look.name} caiu, o bot assume em ${clock(look.takeoverAt - now)}.`
              : takeoverSec === null
                ? `📴 ${look.name} caiu. A partida espera a volta.`
                : `📴 ${look.name} caiu.`}
        </p>
      ))}
    </div>
  );
}
