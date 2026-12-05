import { useEffect, type ReactNode } from 'react';

interface BottomSheetProps {
  title: ReactNode;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Extra content pinned under the scrolling area (e.g. a form). */
  footer?: ReactNode;
  /** Dim the page behind the sheet and close on tap outside. Default true. */
  backdrop?: boolean;
}

/** Panel that slides up from the bottom, above the bottom navigation bar. */
export function BottomSheet({ title, open, onClose, children, footer, backdrop = true }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      {backdrop && <div className="fixed inset-0 z-20 bg-black/40" onClick={onClose} aria-hidden />}
      <section
        role="dialog"
        className="animate-sheet-up fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-h-[70dvh] max-w-lg flex-col rounded-t-2xl border border-stone-700 bg-stone-900 shadow-2xl"
      >
        <header className="flex items-center justify-between gap-2 border-b border-stone-800 px-4 py-2">
          <h2 className="min-w-0 truncate font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-11 px-3 text-stone-400" aria-label="Fechar">
            ✕
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
        {footer && <div className="border-t border-stone-800 p-3">{footer}</div>}
      </section>
    </>
  );
}
