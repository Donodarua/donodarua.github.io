import { ACHIEVEMENTS, emptyCareer } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { ALL_ITEMS, DEFAULT_PROFILE } from './catalog';
import { exportProfile, importProfile } from './share';

const profile = { ...DEFAULT_PROFILE, name: 'Ana', titleId: 'tycoon', frameId: 'gold', victoryPhrase: 'Paga o aluguel!' };

describe('profile code', () => {
  it('round-trips the profile, statistics and achievements', async () => {
    const career = { ...emptyCareer(), achievements: ['first-win'], game: { gameId: 'x', minCash: 1, overtime: false, finished: false } };
    career.stats.wins = 4;
    const code = await exportProfile(profile, career);
    expect(code.startsWith('DDR1.')).toBe(true);

    const result = await importProfile(`  ${code.slice(0, 20)}\n${code.slice(20)} `);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.profile).toEqual(profile);
    expect(result.career.stats.wins).toBe(4);
    expect(result.career.achievements).toEqual(['first-win']);
    expect(result.career.game).toBeNull();
  });

  it('refuses codes that are not ours or are broken', async () => {
    expect((await importProfile('hello')).ok).toBe(false);
    const code = await exportProfile(profile, { ...emptyCareer(), achievements: ['first-win'] });
    expect((await importProfile(code.slice(0, code.length - 10))).ok).toBe(false);
  });

  it('refuses a profile that uses items it has not unlocked', async () => {
    const code = await exportProfile(profile, emptyCareer());
    const result = await importProfile(code);
    expect(result).toMatchObject({ ok: false });
  });
});

describe('catalog and achievements', () => {
  it('every locked item points to a real achievement of the same rarity', () => {
    for (const { item } of ALL_ITEMS) {
      if (!item.unlockedBy) continue;
      const achievement = ACHIEVEMENTS.find((a) => a.id === item.unlockedBy);
      expect(achievement, item.id).toBeDefined();
      expect(achievement?.rarity, item.id).toBe(item.rarity);
    }
  });

  it('every achievement unlocks at least one item', () => {
    for (const achievement of ACHIEVEMENTS) {
      expect(
        ALL_ITEMS.some(({ item }) => item.unlockedBy === achievement.id),
        achievement.id,
      ).toBe(true);
    }
  });
});
