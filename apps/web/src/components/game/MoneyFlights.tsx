// Coins flying from who pays to who receives (the bank is the middle of the board).
import { useLayoutEffect, useRef } from 'react';
import { money } from '../../game/text';
import { FLIGHT_MS, type MoneyFlight } from '../../hooks/useAnimatedGame';

function anchor(id: string | null): DOMRect | null {
  const selector = id ? `[data-player-chip="${CSS.escape(id)}"]` : '[data-bank-anchor]';
  // The players bar is drawn twice (top row on a phone, side column on a computer): use the one on screen.
  for (const el of document.querySelectorAll(selector)) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0) return rect;
  }
  return null;
}

function Flight({ flight }: { flight: MoneyFlight }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const from = anchor(flight.from);
    const to = anchor(flight.to);
    if (!el || !from || !to) return;
    const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const a = center(from);
    const b = center(to);
    el.style.left = '0px';
    el.style.top = '0px';
    el.animate(
      [
        { transform: `translate(${a.x}px, ${a.y}px) translate(-50%, -50%) scale(0.6)`, opacity: 0 },
        {
          transform: `translate(${(a.x + b.x) / 2}px, ${Math.min(a.y, b.y) - 40}px) translate(-50%, -50%) scale(1.1)`,
          opacity: 1,
          offset: 0.5,
        },
        { transform: `translate(${b.x}px, ${b.y}px) translate(-50%, -50%) scale(0.8)`, opacity: 0 },
      ],
      { duration: FLIGHT_MS, easing: 'ease-in-out', fill: 'forwards' },
    );
  }, [flight]);
  return (
    <span
      ref={ref}
      className="pointer-events-none fixed z-50 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold whitespace-nowrap text-stone-900 opacity-0 shadow-lg"
    >
      🪙 {money(flight.amount)}
    </span>
  );
}

export function MoneyFlights({ flights }: { flights: MoneyFlight[] }) {
  return (
    <>
      {flights.map((f) => (
        <Flight key={f.key} flight={f} />
      ))}
    </>
  );
}
