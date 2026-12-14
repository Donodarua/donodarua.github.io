// What the UI sees of a room, for both the host and the guests.
import type { ActionBody, BotLevel, GameEvent, GameState } from '@dono-da-rua/game-core';
import type { ConfigOverrides } from '@dono-da-rua/game-core';
import type { Profile } from '../profile/types';
import type { ChatMessage, LobbyView, Reaction } from './protocol';

export const EVENT_LOG_SIZE = 200;
export const REACTION_LOG_SIZE = 12;

export type SessionStatus = 'connecting' | 'open' | 'hostLost' | 'rejected' | 'failed';

export interface SessionView {
  role: 'host' | 'guest';
  status: SessionStatus;
  code: string;
  myId: string | null;
  /** This browser's peer id (used for voice). */
  myPeerId: string | null;
  lobby: LobbyView | null;
  game: GameState | null;
  /** Most recent game events, oldest first. */
  log: GameEvent[];
  /** Total events ever appended to `log`; lets the UI tell which events are new. */
  logSeq: number;
  chat: ChatMessage[];
  /** Most recent quick reactions, oldest first. */
  reactions: Reaction[];
  /** Last error caused by this player's own action. */
  error: string | null;
  /** Why the room was refused or could not open. */
  notice: string | null;
}

export interface Session {
  getView(): SessionView;
  subscribe(listener: () => void): () => void;
  act(action: ActionBody): void;
  sendChat(text: string): void;
  /** `achievements` lets the host accept the items they unlock. */
  updateProfile(profile: Profile, achievements: readonly string[]): void;
  react(emoji: string): void;
  setInVoice(inVoice: boolean): void;
  /** The person touched the screen (resets the idle clock, REGRAS.md 12.2). */
  markActive(): void;
  clearError(): void;
  leave(): void;
}

export interface HostControls {
  updateConfig(overrides: ConfigOverrides): void;
  addBot(level: BotLevel): void;
  removeBot(playerId: string): void;
  setBotLevel(playerId: string, level: BotLevel): void;
  setTakeover(seconds: number | null): void;
  setIdleTakeover(seconds: number | null): void;
  startGame(): void;
  backToLobby(): void;
}

/** Tiny store compatible with React's useSyncExternalStore. */
export class ViewStore<T> {
  private listeners = new Set<() => void>();

  constructor(private view: T) {}

  getView = (): T => this.view;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  protected update(patch: Partial<T>): void {
    this.view = { ...this.view, ...patch };
    this.listeners.forEach((l) => l());
  }
}

export function appendReaction(list: Reaction[], reaction: Reaction): Reaction[] {
  return [...list, reaction].slice(-REACTION_LOG_SIZE);
}

/** Achievement ids sent by a guest: strings only, and not too many. */
export function cleanAchievements(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, 64) : [];
}

export function appendLog(
  view: Pick<SessionView, 'log' | 'logSeq'>,
  events: GameEvent[],
): Pick<SessionView, 'log' | 'logSeq'> {
  if (events.length === 0) return { log: view.log, logSeq: view.logSeq };
  return { log: [...view.log, ...events].slice(-EVENT_LOG_SIZE), logSeq: view.logSeq + events.length };
}
