// The game's own confirmation dialog. window.confirm looks out of place on phones and, on the
// host, freezes the tab (and with it the game for everyone) while it is open.
import { useEffect, useSyncExternalStore } from 'react';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
}

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

let pending: Pending | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Opens the dialog; resolves true if the person confirms. A new question cancels the old one. */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  pending?.resolve(false);
  return new Promise((resolve) => {
    pending = { ...options, resolve };
    notify();
  });
}

function answer(ok: boolean): void {
  const current = pending;
  pending = null;
  notify();
  current?.resolve(ok);
}

/** Runs `action` only after the person confirms. */
export function confirmThen(options: ConfirmOptions, action: () => void): void {
  void askConfirm(options).then((ok) => ok && action());
}

/** Mount once, near the root of the app. */
export function ConfirmHost() {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => pending,
  );

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      // The dialog owns the keyboard while open (no game shortcut behind it).
      e.stopPropagation();
      if (e.key === 'Escape') answer(false);
      if (e.key === 'Enter') {
        e.preventDefault();
        answer(true);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [current]);

  if (!current) return null;
  const danger = current.tone === 'danger';
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={() => answer(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="animate-card-in flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-stone-700 bg-stone-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="text-lg font-bold text-stone-50">
          {current.title}
        </h2>
        {current.message && <p className="text-sm text-stone-300">{current.message}</p>}
        <div className="mt-1 flex gap-2">
          <button type="button" onClick={() => answer(false)} className="min-h-12 flex-1 rounded-xl bg-stone-700 font-semibold">
            {current.cancelLabel ?? 'Cancelar'}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => answer(true)}
            className={`min-h-12 flex-1 rounded-xl font-bold ${danger ? 'bg-red-700 text-red-50' : 'bg-amber-400 text-stone-900'}`}
          >
            {current.confirmLabel ?? 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}
