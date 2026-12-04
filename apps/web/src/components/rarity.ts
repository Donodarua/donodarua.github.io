import type { Rarity } from '../profile/types';

export const RARITY_TEXT: Record<Rarity, string> = {
  common: 'text-stone-400',
  rare: 'text-sky-400',
  epic: 'text-fuchsia-400',
  legendary: 'text-amber-400',
};

export const RARITY_BORDER: Record<Rarity, string> = {
  common: 'border-stone-600',
  rare: 'border-sky-500',
  epic: 'border-fuchsia-500',
  legendary: 'border-amber-400',
};
