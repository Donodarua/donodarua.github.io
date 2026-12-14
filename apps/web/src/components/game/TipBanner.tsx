// A first-game tip above the board. "Entendi" hides it for good; the tips can be turned off.
import type { GameState } from '@dono-da-rua/game-core';
import { tipsOn, tipsSeen, usePref } from '../../game/prefs';
import { nextTip } from '../../game/tips';

export function TipBanner({ state, myId, hidden }: { state: GameState; myId: string; hidden: boolean }) {
  const on = usePref(tipsOn);
  const seen = usePref(tipsSeen);
  const tip = on && !hidden ? nextTip(state, myId, seen) : null;
  if (!tip) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl bg-sky-950 px-3 py-2 text-sm text-sky-100 ring-1 ring-sky-800" role="note">
      <span aria-hidden>💡</span>
      <p className="flex-1">{tip.text}</p>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <button
          type="button"
          onClick={() => tipsSeen.set([...seen, tip.id])}
          className="min-h-9 rounded-lg bg-sky-700 px-3 font-semibold"
        >
          Entendi
        </button>
        <button type="button" onClick={() => tipsOn.set(false)} className="text-xs text-sky-300 underline">
          Sem dicas
        </button>
      </div>
    </div>
  );
}
