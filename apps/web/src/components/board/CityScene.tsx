// Animated city at dusk for the middle of the board: twinkling stars and windows, drifting
// clouds and cars on the street. Pure CSS/SVG, drawn once; only transforms and opacity animate.
import { memo } from 'react';

/** Small deterministic random generator, so the skyline is the same on every device. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

interface Building {
  x: number;
  w: number;
  h: number;
  windows: { x: number; y: number; on: boolean; blink: number }[];
}

function skyline(seed: number, count: number, minH: number, maxH: number): Building[] {
  const rand = seeded(seed);
  const width = 200 / count;
  return Array.from({ length: count }, (_, i) => {
    const w = width * (0.75 + rand() * 0.4);
    const h = minH + rand() * (maxH - minH);
    const x = i * width + (width - w) / 2;
    const windows: Building['windows'] = [];
    for (let wy = 60 - h + 3; wy < 57; wy += 4) {
      for (let wx = x + 1.6; wx < x + w - 2; wx += 3.2) {
        const r = rand();
        windows.push({ x: wx, y: wy, on: r < 0.45, blink: r < 0.08 ? 1 + Math.floor(rand() * 5) : 0 });
      }
    }
    return { x, w, h, windows };
  });
}

const BACK = skyline(7, 11, 18, 38);
const FRONT = skyline(42, 8, 10, 26);

const STARS = [
  [8, 8],
  [18, 20],
  [27, 6],
  [36, 15],
  [47, 4],
  [55, 18],
  [63, 9],
  [71, 24],
  [12, 32],
  [42, 28],
  [88, 30],
  [93, 12],
  [79, 5],
] as const;

export const CityScene = memo(function CityScene() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ background: 'linear-gradient(to bottom, #1b1740 0%, #33275e 40%, #8a4b7f 72%, #f0a45d 100%)' }}
    >
      {STARS.map(([x, y], i) => (
        <span
          key={i}
          className="animate-twinkle absolute h-[0.6cqw] w-[0.6cqw] rounded-full bg-white"
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i * 0.37) % 3}s` }}
        />
      ))}
      <span
        className="absolute top-[7%] right-[10%] h-[7cqw] w-[7cqw] rounded-full bg-amber-50"
        style={{ boxShadow: '0 0 4cqw 1cqw rgba(254, 243, 199, 0.35)' }}
      />
      <span className="animate-drift absolute top-[22%] left-0 h-[3cqw] w-[16cqw] rounded-full bg-white/15 blur-[0.4cqw]" />
      <span
        className="animate-drift absolute top-[36%] left-0 h-[2.4cqw] w-[11cqw] rounded-full bg-white/10 blur-[0.4cqw]"
        style={{ animationDelay: '-18s', animationDuration: '55s' }}
      />

      <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[9%] h-[48%] w-full">
        {BACK.map((b, i) => (
          <rect key={`b${i}`} x={b.x} y={60 - b.h} width={b.w} height={b.h} fill="#3b2d63" />
        ))}
        {FRONT.map((b, i) => (
          <g key={`f${i}`}>
            <rect x={b.x} y={60 - b.h} width={b.w} height={b.h} fill="#1d1638" />
            {b.windows
              .filter((w) => w.on || w.blink)
              .map((w, k) => (
                <rect
                  key={k}
                  x={w.x}
                  y={w.y}
                  width={1.4}
                  height={1.8}
                  fill="#fcd34d"
                  className={w.blink ? 'animate-twinkle' : undefined}
                  style={w.blink ? { animationDelay: `${w.blink * 0.7}s`, animationDuration: `${2 + w.blink}s` } : undefined}
                />
              ))}
          </g>
        ))}
      </svg>

      <div className="absolute inset-x-0 bottom-0 h-[9%] bg-[#141022]">
        <div className="absolute inset-x-0 top-1/2 border-t-[0.35cqw] border-dashed border-amber-200/40" />
      </div>
      <span className="animate-drive absolute bottom-[3.5%] left-0 text-[4.5cqw] leading-none">🚕</span>
      <span className="animate-drive-back absolute bottom-[0.5%] left-0 text-[5cqw] leading-none" style={{ animationDelay: '-5s' }}>
        🚌
      </span>
    </div>
  );
});
