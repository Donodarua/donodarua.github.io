// Two dice drawn with CSS pips. While rolling they show random faces and wobble.
import { useEffect, useState } from 'react';

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function Die({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <span
      className={`grid aspect-square w-[9cqw] grid-cols-3 grid-rows-3 rounded-[1.6cqw] bg-white p-[1cqw] shadow-md ${
        rolling ? 'animate-dice-spin' : ''
      }`}
      aria-label={`Dado: ${value}`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="flex items-center justify-center">
          {PIPS[value]?.includes(i) && <span className="aspect-square w-[1.7cqw] rounded-full bg-stone-900" />}
        </span>
      ))}
    </span>
  );
}

export function Dice({ values, rolling }: { values: [number, number]; rolling: boolean }) {
  const [shown, setShown] = useState(values);
  useEffect(() => {
    if (!rolling) {
      setShown(values);
      return;
    }
    const roll = () => [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)] as [number, number];
    setShown(roll());
    const id = window.setInterval(() => setShown(roll()), 90);
    return () => clearInterval(id);
  }, [rolling, values]);

  return (
    <span className="flex gap-[2cqw]">
      <Die value={shown[0]} rolling={rolling} />
      <Die value={shown[1]} rolling={rolling} />
    </span>
  );
}
