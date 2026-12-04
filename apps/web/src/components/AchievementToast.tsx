// "Achievement unlocked!" banner at the top of the screen, one at a time.
import { findAchievement } from '@dono-da-rua/game-core';
import { useEffect } from 'react';
import { playSound } from '../game/sound';
import { RARITY_LABEL, rewardsOf } from '../profile/catalog';
import { RARITY_TEXT } from './rarity';

const SHOW_MS = 4_500;

export function AchievementToast({ queue, onDone }: { queue: string[]; onDone: () => void }) {
  const id = queue[0];
  useEffect(() => {
    if (!id) return;
    playSound('achievement');
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
  }, [id, onDone]);

  const achievement = id ? findAchievement(id) : undefined;
  if (!achievement) return null;
  const rewards = rewardsOf(achievement.id);

  return (
    <button
      type="button"
      key={achievement.id}
      onClick={onDone}
      className="animate-toast-in fixed inset-x-3 top-3 z-50 mx-auto flex max-w-sm items-center gap-3 rounded-2xl border-2 border-amber-400 bg-stone-900 p-3 text-left shadow-2xl"
    >
      <span className="text-3xl">🏅</span>
      <span className="flex min-w-0 flex-col">
        <span className="text-xs font-bold tracking-wide text-amber-300 uppercase">Conquista desbloqueada!</span>
        <span className="truncate text-lg font-bold">{achievement.name}</span>
        <span className={`text-xs font-semibold ${RARITY_TEXT[achievement.rarity]}`}>
          {RARITY_LABEL[achievement.rarity]}
          {rewards.length > 0 && <span className="text-stone-300"> · Novo: {rewards.map((r) => r.item.label).join(', ')}</span>}
        </span>
      </span>
    </button>
  );
}
