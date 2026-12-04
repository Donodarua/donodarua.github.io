import { emptyCareer, normalizeCareer, type CareerRecord } from '@dono-da-rua/game-core';
import { DEFAULT_PROFILE } from './catalog';
import type { Profile } from './types';
import { validateProfile } from './validate';

const KEY = 'dono-da-rua:profile';
const CAREER_KEY = 'dono-da-rua:career';

/** The saved profile, or null on the first visit. */
export function loadProfile(achievements: readonly string[]): Profile | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const result = validateProfile(JSON.parse(raw), achievements);
    return result.ok ? result.profile : null;
  } catch {
    return null;
  }
}

export function saveProfile(profile: Profile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Storage blocked: the profile lives only until the page closes.
  }
}

export function emptyProfile(): Profile {
  return { ...DEFAULT_PROFILE };
}

/** Statistics and achievements of this device's player. */
export function loadCareer(): CareerRecord {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    return raw ? normalizeCareer(JSON.parse(raw)) : emptyCareer();
  } catch {
    return emptyCareer();
  }
}

export function saveCareer(record: CareerRecord): void {
  try {
    localStorage.setItem(CAREER_KEY, JSON.stringify(record));
  } catch {
    // ignore
  }
}
