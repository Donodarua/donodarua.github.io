// Who is being played by a bot, and why: they dropped out (REGRAS.md 12.1) or took too long
// to play (12.2). Also warns this player before a bot takes over for them.
import { waitingFor, type GameState } from '@dono-da-rua/game-core';
import { useEffect, useRef, useState } from 'react';
import type { PlayerLook } from '../../game/players';

interface TakeoverBannerProps {
  state: GameState;
  myId: string;
  looks: Map<string, PlayerLook>;
  takeoverSec: number | null;
  idleSec: number | null;
}

/** Seconds before the idle takeover when this player starts seeing the countdown. */
const IDLE_WARNING_SEC = 10;

function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * When the host will hand this player's turn to a bot, estimated on this device: the host
 * counts from when the game started waiting for us or from our last touch, as we do here.
 */
function useIdleDeadline(state: GameState, myId: string, idleSec: number | null): number | null {
  const waitingForMe = state.status === 'playing' && waitingFor(state).includes(myId);
  const since = useRef<number | null>(null);
  const [lastTouch, setLastTouch] = useState(0);

  if (!waitingForMe) since.current = null;
  else if (since.current === null) since.current = Date.now();

  useEffect(() => {
    const touched = () => setLastTouch(Date.now());
    window.addEventListener('pointerdown', touched);
    window.addEventListener('keydown', touched);
    return () => {
      window.removeEventListener('pointerdown', touched);
      window.removeEventListener('keydown', touched);
    };
  }, []);

  if (!waitingForMe || idleSec === null || since.current === null) return null;
  return Math.max(since.current, lastTouch) + idleSec * 1000;
}

export function TakeoverBanner({ state, myId, looks, takeoverSec, idleSec }: TakeoverBannerProps) {
  const [now, setNow] = useState(() => Date.now());
  const alive = state.players.filter((p) => !p.bankrupt).map((p) => looks.get(p.id));
  const dropped = alive.filter((look): look is PlayerLook => look !== undefined && !look.bot && !look.online);
  const idle = alive.filter((look): look is PlayerLook => look !== undefined && !look.bot && look.online && look.idle);
  const meIdle = looks.get(myId)?.idle === true;
  const idleDeadline = useIdleDeadline(state, myId, meIdle ? null : idleSec);
  const counting = dropped.some((look) => look.takeoverAt !== null) || idleDeadline !== null;

  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [counting]);

  if (state.status !== 'playing') return null;
  const warnMe = idleDeadline !== null && idleDeadline - now <= IDLE_WARNING_SEC * 1000;
  if (dropped.length === 0 && idle.length === 0 && !warnMe) return null;
  return (
    <div className="flex flex-col gap-1">
      {warnMe && (
        <p className="rounded-xl bg-amber-900 px-3 py-2 text-sm font-semibold text-amber-100">
          ⏰ O jogo está esperando você! O bot joga por você em {clock(idleDeadline - now)}.
        </p>
      )}
      {idle.map((look) =>
        look.id === myId ? (
          <p key={look.id} className="rounded-xl bg-violet-900 px-3 py-2 text-sm font-semibold text-violet-100">
            😴 Você demorou e o bot está jogando por você. Toque na tela para voltar a jogar.
          </p>
        ) : (
          <p key={look.id} className="rounded-xl bg-sky-950 px-3 py-2 text-sm text-sky-100">
            😴 {look.name} demorou para jogar. O bot joga por {look.name} até a volta.
          </p>
        ),
      )}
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
