// Messages exchanged between the host and the guests.
import type { ActionBody, GameConfig, GameEvent, GameState } from '@dono-da-rua/game-core';
import type { Profile } from '../profile/types';

export const HEARTBEAT_INTERVAL_MS = 3_000;
export const HOST_LOST_AFTER_MS = 10_000;
export const CHAT_MAX_LENGTH = 300;
export const CHAT_HISTORY_SIZE = 100;

export interface LobbyPlayer {
  id: string;
  profile: Profile;
  online: boolean;
  isHost: boolean;
  /** Peer id used for voice calls. */
  voiceId: string | null;
  inVoice: boolean;
}

export interface LobbyView {
  code: string;
  players: LobbyPlayer[];
  config: GameConfig;
  started: boolean;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  text: string;
  at: number;
}

export type GuestMessage =
  | { t: 'hello'; playerId: string | null; token: string | null; profile: Profile; voiceId: string }
  | { t: 'updateProfile'; profile: Profile }
  | { t: 'action'; action: ActionBody }
  | { t: 'chat'; text: string }
  | { t: 'voice'; inVoice: boolean };

export type RejectReason = 'full' | 'started' | 'invalidProfile';

export type HostMessage =
  | { t: 'welcome'; playerId: string; token: string }
  | { t: 'lobby'; lobby: LobbyView }
  | { t: 'state'; state: GameState; events: GameEvent[] }
  | { t: 'error'; message: string }
  | { t: 'chat'; message: ChatMessage }
  | { t: 'chatHistory'; messages: ChatMessage[] }
  | { t: 'ping'; at: number }
  | { t: 'rejected'; reason: RejectReason; message: string };

export function isGuestMessage(value: unknown): value is GuestMessage {
  return typeof value === 'object' && value !== null && typeof (value as { t?: unknown }).t === 'string';
}

export function isHostMessage(value: unknown): value is HostMessage {
  return typeof value === 'object' && value !== null && typeof (value as { t?: unknown }).t === 'string';
}
