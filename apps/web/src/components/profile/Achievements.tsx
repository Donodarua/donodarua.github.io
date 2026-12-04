// Every achievement, grouped by rarity, with what it unlocks.
import { ACHIEVEMENTS, type AchievementRarity } from '@dono-da-rua/game-core';
import { RARITY_LABEL, rewardsOf } from '../../profile/catalog';
import { RARITY_BORDER, RARITY_TEXT } from '../rarity';

const ORDER: AchievementRarity[] = ['common', 'rare', 'epic', 'legendary'];

export function Achievements({ unlocked }: { unlocked: readonly string[] }) {
  const done = ACHIEVEMENTS.filter((a) => unlocked.includes(a.id)).length;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 rounded-2xl bg-stone-800 p-4">
        <p className="text-lg font-bold">
          🏅 {done} de {ACHIEVEMENTS.length} conquistas
        </p>
        <div className="h-2.5 overflow-hidden rounded-full bg-stone-700">
          <div className="h-full rounded-full bg-amber-400" style={{ width: `${(done / ACHIEVEMENTS.length) * 100}%` }} />
        </div>
        <p className="text-xs text-stone-400">
          As conquistas contam nas partidas jogadas neste aparelho. As mais difíceis liberam os itens mais raros do perfil.
        </p>
      </div>

      {ORDER.map((rarity) => (
        <section key={rarity} className="flex flex-col gap-2">
          <h2 className={`text-sm font-bold tracking-wide uppercase ${RARITY_TEXT[rarity]}`}>{RARITY_LABEL[rarity]}</h2>
          {ACHIEVEMENTS.filter((a) => a.rarity === rarity).map((a) => {
            const has = unlocked.includes(a.id);
            const rewards = rewardsOf(a.id);
            return (
              <div
                key={a.id}
                className={`flex items-start gap-3 rounded-xl border-2 bg-stone-800 p-3 ${has ? RARITY_BORDER[rarity] : 'border-stone-800 opacity-70'}`}
              >
                <span className={`text-2xl ${has ? '' : 'grayscale'}`}>{has ? '🏅' : '🔒'}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-bold">{a.name}</span>
                  <span className="text-sm text-stone-300">{a.description}</span>
                  {rewards.length > 0 && (
                    <span className="mt-1 text-xs text-stone-400">
                      Libera: {rewards.map((r) => `${r.kind.toLowerCase()} ${r.item.label}`).join(' · ')}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
