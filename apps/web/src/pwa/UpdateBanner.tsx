import { useState } from 'react';
import { applyUpdate } from './pwa';
import { usePwa } from './usePwa';

/** Shown when a new version was downloaded. Never reloads by itself: a host may be mid-game. */
export function UpdateBanner({ inRoom }: { inRoom: boolean }) {
  const { updateReady } = usePwa();
  const [dismissed, setDismissed] = useState(false);
  if (!updateReady || dismissed) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-50 flex justify-center p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <div className="flex w-full max-w-md items-center gap-2 rounded-xl border border-amber-400/60 bg-stone-900 p-2 pl-3 text-sm shadow-xl">
        <span className="flex-1 text-stone-200">
          Nova versão disponível.
          {inRoom && <span className="block text-xs text-stone-400">Atualizar recarrega a página; a sala é retomada.</span>}
        </span>
        <button type="button" onClick={applyUpdate} className="min-h-10 rounded-lg bg-amber-400 px-3 font-bold text-stone-900">
          Atualizar
        </button>
        <button type="button" onClick={() => setDismissed(true)} aria-label="Depois" className="min-h-10 px-2 text-stone-400">
          ✕
        </button>
      </div>
    </div>
  );
}
