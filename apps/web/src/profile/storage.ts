import { DEFAULT_PROFILE } from './catalog';
import type { Profile } from './types';
import { validateProfile } from './validate';

const KEY = 'dono-da-rua:profile';

/** The saved profile, or null on the first visit. */
export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const result = validateProfile(JSON.parse(raw));
    return result.ok ? result.profile : null;
  } catch {
    return null;
  }
}

export function saveProfile(profile: Profile): void {
  localStorage.setItem(KEY, JSON.stringify(profile));
}

export function emptyProfile(): Profile {
  return { ...DEFAULT_PROFILE };
}
