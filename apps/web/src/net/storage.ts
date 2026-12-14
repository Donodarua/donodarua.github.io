// What survives a page reload: the guest's identity per room, and the host's whole room.
import type { BotLevel, GameConfig, GameState } from '@dono-da-rua/game-core';
import type { Profile } from '../profile/types';
import type { ChatMessage } from './protocol';
import type { GameRecording } from './recording';

export interface GuestIdentity {
  playerId: string;
  token: string;
}

export interface SavedHostPlayer {
  id: string;
  token: string;
  profile: Profile;
  isHost: boolean;
  bot?: BotLevel | null;
}

export interface SavedHostRoom {
  code: string;
  hostPlayerId: string;
  players: SavedHostPlayer[];
  config: GameConfig;
  game: GameState | null;
  chat: ChatMessage[];
  takeoverSec?: number | null;
  idleSec?: number | null;
  /** Starting state and actions of the current game (absent in rooms saved by older versions). */
  recording?: GameRecording | null;
}

export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const browserStore: KeyValueStore = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage full or blocked: the game keeps working, it just cannot be resumed.
    }
  },
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

export function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

const HOST_KEY = 'dono-da-rua:host-room';
const identityKey = (code: string) => `dono-da-rua:room:${code}`;

function readJson<T>(store: KeyValueStore, key: string): T | null {
  const raw = store.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadIdentity(store: KeyValueStore, code: string): GuestIdentity | null {
  return readJson<GuestIdentity>(store, identityKey(code));
}

export function saveIdentity(store: KeyValueStore, code: string, identity: GuestIdentity): void {
  store.set(identityKey(code), JSON.stringify(identity));
}

export function loadHostRoom(store: KeyValueStore): SavedHostRoom | null {
  return readJson<SavedHostRoom>(store, HOST_KEY);
}

export function saveHostRoom(store: KeyValueStore, room: SavedHostRoom): void {
  store.set(HOST_KEY, JSON.stringify(room));
}

export function clearHostRoom(store: KeyValueStore): void {
  store.remove(HOST_KEY);
}

export function randomId(bytes = 12): string {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => v.toString(16).padStart(2, '0')).join('');
}
