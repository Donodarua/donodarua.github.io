// Messages exchanged between the host and the guests.
import type { ActionBody, BotLevel, GameConfig, GameEvent, GameState } from '@dono-da-rua/game-core';
import type { Profile } from '../profile/types';
import type { PatchOp } from './state-patch';

export const HEARTBEAT_INTERVAL_MS = 3_000;
export const HOST_LOST_AFTER_MS = 10_000;
export const CHAT_MAX_LENGTH = 300;
export const CHAT_HISTORY_SIZE = 100;
/** Quick reactions anyone can send during the game. */
export const REACTIONS = ['😂', '👏', '😱', '😡', '🤑', '😭', '🔥', '🙏'] as const;
export const REACTION_COOLDOWN_MS = 800;
/** How long a reaction stays on screen. */
export const REACTION_SHOW_MS = 2_500;
/** Seconds a dropped player has to come back before a bot plays for them (REGRAS.md 12.1). */
export const DEFAULT_TAKEOVER_SEC = 60;
/** Choices in the room menu; null = never, the game waits. */
export const TAKEOVER_CHOICES: readonly (number | null)[] = [30, 60, 120, 300, null];
/** Seconds a connected person may take to play before a bot plays for them (REGRAS.md 12.2). */
export const DEFAULT_IDLE_SEC = 30;
export const IDLE_CHOICES: readonly (number | null)[] = [30, 60, 120, null];
/** A guest tells the host it is active at most this often. */
export const ACTIVE_PING_MS = 5_000;

export const BOT_LEVEL_LABEL: Record<BotLevel, string> = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' };

export interface LobbyPlayer {
  id: string;
  profile: Profile;
  online: boolean;
  isHost: boolean;
  /** Peer id used for voice calls. */
  voiceId: string | null;
  inVoice: boolean;
  /** Bot added by the host, with its level. null = a person. */
  bot: BotLevel | null;
  /** A person who dropped out of the game and is being played by a bot. */
  substitute: boolean;
  /** When the bot takes over a dropped person (time on this device's clock). */
  takeoverAt: number | null;
  /** A connected person who took too long to play: a bot plays until they touch the screen. */
  idle: boolean;
}

export interface LobbyView {
  code: string;
  players: LobbyPlayer[];
  config: GameConfig;
  started: boolean;
  /** Seconds before a bot plays for someone who dropped; null = never. */
  takeoverSec: number | null;
  /** Seconds a connected person may take to play before a bot plays for them; null = never. */
  idleSec: number | null;
}

export interface ChatMessage {
  id: string;
  /** Who wrote it; for system messages, the player the message is about. */
  playerId: string;
  /** Written by the game (closed deals), not by a player. */
  system?: boolean;
  text: string;
  at: number;
}

export interface Reaction {
  id: string;
  playerId: string;
  emoji: string;
  at: number;
}

export type GuestMessage =
  | {
      t: 'hello';
      playerId: string | null;
      token: string | null;
      profile: Profile;
      voiceId: string;
      achievements?: string[];
      /** The guest understands state patches. */
      patches?: boolean;
    }
  | { t: 'updateProfile'; profile: Profile; achievements?: string[] }
  | { t: 'action'; action: ActionBody }
  | { t: 'chat'; text: string }
  | { t: 'voice'; inVoice: boolean }
  | { t: 'react'; emoji: string }
  /** The person touched the screen: they are playing (and take back control from an idle bot). */
  | { t: 'active' }
  /** The guest missed a patch and needs the whole state again. */
  | { t: 'resync' };

export type RejectReason = 'full' | 'started' | 'invalidProfile';

export type HostMessage =
  | { t: 'welcome'; playerId: string; token: string }
  | { t: 'lobby'; lobby: LobbyView }
  /** The whole game state. `v` counts states sent (absent from old hosts). */
  | { t: 'state'; state: GameState; events: GameEvent[]; v?: number }
  /** Only what changed since state `v - 1`. */
  | { t: 'patch'; ops: PatchOp[]; events: GameEvent[]; v: number }
  | { t: 'error'; message: string }
  | { t: 'chat'; message: ChatMessage }
  | { t: 'chatHistory'; messages: ChatMessage[] }
  | { t: 'reaction'; reaction: Reaction }
  | { t: 'ping'; at: number }
  | { t: 'rejected'; reason: RejectReason; message: string };

export function isGuestMessage(value: unknown): value is GuestMessage {
  return typeof value === 'object' && value !== null && typeof (value as { t?: unknown }).t === 'string';
}

export function isHostMessage(value: unknown): value is HostMessage {
  return typeof value === 'object' && value !== null && typeof (value as { t?: unknown }).t === 'string';
}
