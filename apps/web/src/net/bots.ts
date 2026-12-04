// Profiles for the bots the host adds to the room.
import { DEFAULT_PROFILE, PAWNS } from '../profile/catalog';
import type { Profile } from '../profile/types';

export const BOT_NAMES = ['Zé Robô', 'Dona Lata', 'Seu Chip', 'Tia Byte', 'Parafuso', 'Biscoito', 'Turbina', 'Pixel'];
const BOT_AVATARS = ['robot', 'alien', 'ghost', 'clown', 'cool', 'nerd', 'owl', 'octopus'];

/** A fresh bot profile whose name and pawn are not used by anyone in the room. */
export function botProfile(used: readonly Profile[], random: () => number = Math.random): Profile {
  const names = BOT_NAMES.filter((n) => !used.some((p) => p.name === n));
  const pick = <T,>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];
  const name = pick(names) ?? `Bot ${used.length + 1}`;
  const index = Math.max(0, BOT_NAMES.indexOf(name));
  const freePawns = PAWNS.filter((p) => !p.unlockedBy && !used.some((u) => u.pawnId === p.id));
  return {
    ...DEFAULT_PROFILE,
    name,
    avatar: { kind: 'preset', id: BOT_AVATARS[index % BOT_AVATARS.length] ?? 'robot' },
    pawnId: pick(freePawns)?.id ?? DEFAULT_PROFILE.pawnId,
    nameColorId: 'sky',
    fontId: 'righteous',
  };
}
