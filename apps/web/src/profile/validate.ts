// Profile validation. The host runs this on every profile it receives.
import { AVATARS, FONTS, FRAMES, isUnlocked, NAME_COLORS, PAWNS, PLAYER_COLORS, TITLES } from './catalog';
import type { CatalogItem, Profile } from './types';

export const NAME_MAX_LENGTH = 20;
export const PHRASE_MAX_LENGTH = 60;
/** Photos are resized to 128 px WebP on the device (~15 KB); anything above this is refused. */
export const PHOTO_MAX_BYTES = 40_000;

export type ProfileResult = { ok: true; profile: Profile } | { ok: false; message: string };

function pick(items: readonly CatalogItem[], id: unknown, achievements: readonly string[], what: string): string {
  const item = items.find((i) => i.id === id);
  if (!item) throw new Error(`Item inválido (${what}).`);
  if (!isUnlocked(item, achievements)) throw new Error(`Item ainda bloqueado (${what}).`);
  return item.id;
}

function cleanPhrase(value: unknown): string {
  if (typeof value !== 'string') return '';
  const phrase = value.trim().replace(/\s+/g, ' ');
  if ([...phrase].length > PHRASE_MAX_LENGTH) throw new Error(`A frase de vitória pode ter até ${PHRASE_MAX_LENGTH} caracteres.`);
  return phrase;
}

function base64Bytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const payload = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return Math.floor((payload.length * 3) / 4);
}

/** Checks and normalizes a profile that came from the network (untrusted). */
export function validateProfile(input: unknown, achievements: readonly string[] = []): ProfileResult {
  try {
    if (typeof input !== 'object' || input === null) throw new Error('Perfil inválido.');
    const raw = input as Record<string, unknown>;

    const name = typeof raw['name'] === 'string' ? raw['name'].trim().replace(/\s+/g, ' ') : '';
    if (name.length === 0) throw new Error('Escolha um apelido.');
    if ([...name].length > NAME_MAX_LENGTH) throw new Error(`O apelido pode ter até ${NAME_MAX_LENGTH} caracteres.`);

    const avatarRaw = raw['avatar'] as Record<string, unknown> | undefined;
    let avatar: Profile['avatar'];
    if (avatarRaw?.['kind'] === 'photo' && typeof avatarRaw['dataUrl'] === 'string') {
      const dataUrl = avatarRaw['dataUrl'];
      if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) throw new Error('Foto inválida.');
      if (base64Bytes(dataUrl) > PHOTO_MAX_BYTES) throw new Error('A foto é grande demais.');
      avatar = { kind: 'photo', dataUrl };
    } else if (avatarRaw?.['kind'] === 'preset') {
      avatar = { kind: 'preset', id: pick(AVATARS, avatarRaw['id'], achievements, 'Avatar') };
    } else {
      throw new Error('Avatar inválido.');
    }

    return {
      ok: true,
      profile: {
        name,
        avatar,
        titleId: pick(TITLES, raw['titleId'], achievements, 'Título'),
        fontId: pick(FONTS, raw['fontId'], achievements, 'Fonte'),
        nameColorId: pick(NAME_COLORS, raw['nameColorId'], achievements, 'Cor do nome'),
        pawnId: pick(PAWNS, raw['pawnId'], achievements, 'Peão'),
        colorId: pick(PLAYER_COLORS, raw['colorId'], achievements, 'Cor'),
        // Profiles saved before phase 4B have no frame or phrase.
        frameId: pick(FRAMES, raw['frameId'] ?? 'classic', achievements, 'Moldura'),
        victoryPhrase: cleanPhrase(raw['victoryPhrase']),
      },
    };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Perfil inválido.' };
  }
}

/** Each player color has a single owner in a room: a taken color becomes the next free one. */
export function resolveColor(requested: string, taken: readonly string[]): string {
  if (!taken.includes(requested)) return requested;
  const free = PLAYER_COLORS.find((c) => !taken.includes(c.id));
  return free ? free.id : requested;
}
