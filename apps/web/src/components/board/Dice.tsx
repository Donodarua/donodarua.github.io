// Two 3D dice (CSS cubes). On each roll they are tossed up and tumble for a few turns,
// slowing down until the rolled face points at the player.
import { useEffect, useRef, useState } from 'react';

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Where each face sits on the cube, and the cube rotation that shows it. */
const FACES: { value: number; place: string; show: [number, number] }[] = [
  { value: 1, place: 'rotateY(0deg)', show: [0, 0] },
  { value: 6, place: 'rotateY(180deg)', show: [0, 180] },
  { value: 3, place: 'rotateY(90deg)', show: [0, -90] },
  { value: 4, place: 'rotateY(-90deg)', show: [0, 90] },
  { value: 5, place: 'rotateX(90deg)', show: [-90, 0] },
  { value: 2, place: 'rotateX(-90deg)', show: [90, 0] },
];

const SIZE = 10; // cqw
const ROLL_MS = 850;

function Face({ value, place }: { value: number; place: string }) {
  return (
    <span
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 rounded-[1.8cqw] border-[0.3cqw] border-stone-300 bg-gradient-to-br from-white to-stone-200 p-[1.2cqw]"
      style={{ transform: `${place} translateZ(${SIZE / 2}cqw)`, backfaceVisibility: 'hidden' }}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="flex items-center justify-center">
          {PIPS[value]?.includes(i) && (
            <span
              className={`aspect-square w-[1.9cqw] rounded-full ${value === 1 ? 'bg-red-600' : 'bg-stone-900'}`}
              style={{ boxShadow: 'inset 0 0.3cqw 0.3cqw rgba(0,0,0,.45)' }}
            />
          )}
        </span>
      ))}
    </span>
  );
}

function Die({ value, rolls, delay }: { value: number; rolls: number; delay: number }) {
  const show = FACES.find((f) => f.value === value)?.show ?? [0, 0];
  // Every roll adds whole turns, so the transition spins forward and lands on the face.
  const x = show[0] + rolls * 720 + (rolls % 2) * 360;
  const y = show[1] + rolls * 360;
  return (
    <span
      // Two identical keyframes, alternated, restart the toss on every roll without remounting.
      className={`relative block ${rolls === 0 ? '' : rolls % 2 ? 'animate-dice-toss' : 'animate-dice-toss-b'}`}
      style={{ width: `${SIZE}cqw`, height: `${SIZE}cqw`, perspective: '60cqw', animationDelay: `${delay}ms` }}
    >
      <span
        className="absolute inset-0"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${x - 18}deg) rotateY(${y + 22}deg)`,
          transition: rolls > 0 ? `transform ${ROLL_MS}ms cubic-bezier(0.15, 0.6, 0.25, 1) ${delay}ms` : undefined,
        }}
      >
        {FACES.map((f) => (
          <Face key={f.value} value={f.value} place={f.place} />
        ))}
      </span>
      <span
        className="absolute -bottom-[2.2cqw] left-1/2 h-[1.6cqw] w-[8cqw] -translate-x-1/2 rounded-full bg-black/35 blur-[0.6cqw]"
        aria-hidden
      />
    </span>
  );
}

export function Dice({ values, rolling }: { values: [number, number]; rolling: boolean }) {
  // Counts rolls seen by this component; the first render shows the dice at rest.
  const [rolls, setRolls] = useState(0);
  const wasRolling = useRef(false);
  useEffect(() => {
    if (rolling && !wasRolling.current) setRolls((r) => r + 1);
    wasRolling.current = rolling;
  }, [rolling, values]);

  return (
    <span className="flex gap-[4cqw] py-[1.5cqw]" aria-label={`Dados: ${values[0]} e ${values[1]}`}>
      <Die value={values[0]} rolls={rolls} delay={0} />
      <Die value={values[1]} rolls={rolls} delay={70} />
    </span>
  );
}
