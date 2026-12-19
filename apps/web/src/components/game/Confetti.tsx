// Confetti raining over the screen when the game ends. Pure CSS: each piece falls and sways once,
// with its own delay, so nothing runs after the shower (and reduced motion skips it).
import { memo, type CSSProperties } from 'react';

const COLORS = ['#fbbf24', '#f472b6', '#34d399', '#60a5fa', '#a78bfa', '#f87171', '#fde68a'];
const PIECES = 90;

/** Same spread on every device and render. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const rand = seeded(2026);
const SHOWER = Array.from({ length: PIECES }, (_, i) => ({
  left: rand() * 100,
  delay: rand() * 2.2,
  duration: 2.8 + rand() * 2,
  size: 6 + rand() * 7,
  round: rand() < 0.3,
  sway: (rand() - 0.5) * 140,
  spin: 360 + rand() * 720,
  color: COLORS[i % COLORS.length],
}));

export const Confetti = memo(function Confetti() {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden>
      {SHOWER.map((p, i) => (
        <span
          key={i}
          className="confetti-piece absolute top-0"
          style={
            {
              left: `${p.left}%`,
              width: p.size,
              height: p.round ? p.size : p.size * 0.45,
              borderRadius: p.round ? '50%' : 2,
              background: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              '--sway': `${p.sway}px`,
              '--spin': `${p.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
});
