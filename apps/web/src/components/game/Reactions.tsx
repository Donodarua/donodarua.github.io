// Quick reactions: the emoji tray above the bottom bar, and the emojis rising over the board.
import { REACTIONS, type Reaction } from '../../net/protocol';
import type { PlayerLook } from '../../game/players';

export function ReactionTray({ onPick, onClose }: { onPick: (emoji: string) => void; onClose: () => void }) {
  return (
    <>
      <button type="button" aria-label="Fechar reações" onClick={onClose} className="fixed inset-0 z-20 cursor-default" />
      <div className="animate-sheet-up fixed inset-x-2 bottom-[4.5rem] z-30 mx-auto grid max-w-sm grid-cols-8 gap-1 rounded-2xl border border-stone-700 bg-stone-800 p-2 shadow-2xl">
        {REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onPick(emoji)}
            className="flex aspect-square items-center justify-center rounded-xl text-2xl active:scale-90 active:bg-stone-700"
          >
            {emoji}
          </button>
        ))}
      </div>
    </>
  );
}

/** Spread the floating emojis across the board, the same way on every device. */
function spot(id: string): number {
  let hash = 0;
  for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) | 0;
  return 12 + (Math.abs(hash) % 70);
}

export function ReactionFloats({ live, looks }: { live: Reaction[]; looks: Map<string, PlayerLook> }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-live="polite">
      {live.map((r) => (
        <span
          key={r.id}
          className="animate-reaction-float absolute bottom-[18%] flex flex-col items-center"
          style={{ left: `${spot(r.id)}%` }}
        >
          <span className="text-5xl drop-shadow-lg">{r.emoji}</span>
          <span
            className="mt-0.5 max-w-24 truncate rounded-full px-2 text-[11px] font-bold text-white shadow"
            style={{ background: looks.get(r.playerId)?.color ?? '#57534e' }}
          >
            {looks.get(r.playerId)?.name}
          </span>
        </span>
      ))}
    </div>
  );
}
