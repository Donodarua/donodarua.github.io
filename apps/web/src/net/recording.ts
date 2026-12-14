// A recording of a game: the starting state and every action, enough to watch it again step by
// step (replayGame in game-core) or to reproduce a bug exactly.
import type { GameState, RecordedAction } from '@dono-da-rua/game-core';
import { DEFAULT_PROFILE } from '../profile/catalog';
import type { Profile } from '../profile/types';

export const RECORDING_FORMAT = 'dono-da-rua-gravacao';

export interface RecordedPlayer {
  id: string;
  /** Profile without the photo, to keep the file small. */
  profile: Profile;
  bot: boolean;
}

export interface GameRecording {
  format: typeof RECORDING_FORMAT;
  version: 1;
  savedAt: number;
  players: RecordedPlayer[];
  initial: GameState;
  actions: RecordedAction[];
}

/** Profile without a photo (photos are big; the replay shows the preset avatar instead). */
export function withoutPhoto(profile: Profile): Profile {
  return profile.avatar.kind === 'photo' ? { ...profile, avatar: DEFAULT_PROFILE.avatar } : profile;
}

export function startRecording(initial: GameState, players: RecordedPlayer[], now: number): GameRecording {
  return {
    format: RECORDING_FORMAT,
    version: 1,
    savedAt: now,
    players: players.map((p) => ({ ...p, profile: withoutPhoto(p.profile) })),
    initial,
    actions: [],
  };
}

/** Reads a recording file. null if it is not one. */
export function parseRecording(text: string): GameRecording | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const r = value as Partial<GameRecording> | null;
  if (!r || r.format !== RECORDING_FORMAT || r.version !== 1) return null;
  if (!r.initial || typeof r.initial !== 'object' || !Array.isArray(r.actions) || !Array.isArray(r.players)) return null;
  return r as GameRecording;
}

export function recordingFileName(recording: GameRecording): string {
  const date = new Date(recording.savedAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `dono-da-rua-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}.json`;
}

/** Saves the recording as a file on this device. */
export function downloadRecording(recording: GameRecording): void {
  const blob = new Blob([JSON.stringify(recording)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = recordingFileName(recording);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
