// What the UI sees of a room, for both the host and the guests.
import type { ActionBody, GameEvent, GameState } from '@dono-da-rua/game-core';
import type { ConfigOverrides } from '@dono-da-rua/game-core';
import type { Profile } from '../profile/types';
import type { ChatMessage, LobbyView } from './protocol';

export const EVENT_LOG_SIZE = 200;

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
  updateProfile(profile: Profile): void;
  setInVoice(inVoice: boolean): void;
  clearError(): void;
  leave(): void;
}

export interface HostControls {
  updateConfig(overrides: ConfigOverrides): void;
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

export function appendLog(
  view: Pick<SessionView, 'log' | 'logSeq'>,
  events: GameEvent[],
): Pick<SessionView, 'log' | 'logSeq'> {
  if (events.length === 0) return { log: view.log, logSeq: view.logSeq };
  return { log: [...view.log, ...events].slice(-EVENT_LOG_SIZE), logSeq: view.logSeq + events.length };
}
