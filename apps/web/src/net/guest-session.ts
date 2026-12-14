// A guest only sends actions; the host answers with the new state.
import type { ActionBody } from '@dono-da-rua/game-core';
import type { Profile } from '../profile/types';
import { ACTIVE_PING_MS, HOST_LOST_AFTER_MS, isHostMessage, type GuestMessage, type HostMessage, type LobbyView } from './protocol';
import { hostPeerId } from './room-code';
import { appendLog, appendReaction, ViewStore, type Session, type SessionView } from './session';
import { applyPatch } from './state-patch';
import { loadIdentity, saveIdentity, type KeyValueStore } from './storage';
import type { Connection, Transport } from './transport';

export interface GuestOptions {
  transport: Transport;
  store: KeyValueStore;
  profile: Profile;
  achievements?: readonly string[];
  code: string;
  now?: () => number;
}

const WATCHDOG_INTERVAL_MS = 1_000;
const MAX_RECONNECT_DELAY_MS = 10_000;

export class GuestSession extends ViewStore<SessionView> implements Session {
  private readonly transport: Transport;
  private readonly store: KeyValueStore;
  private readonly now: () => number;
  private profile: Profile;
  private achievements: string[];
  private connection: Connection | null = null;
  private lastPing = 0;
  /** Host clock minus this device's clock, from the last ping. */
  private clockOffset = 0;
  private lastActiveSent = -Infinity;
  private attempts = 0;
  private watchdog: ReturnType<typeof setInterval> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  /** Version of the game state last received (patches must follow it). */
  private version: number | null = null;

  constructor(options: GuestOptions) {
    super({
      role: 'guest',
      status: 'connecting',
      code: options.code,
      myId: loadIdentity(options.store, options.code)?.playerId ?? null,
      myPeerId: null,
      lobby: null,
      game: null,
      log: [],
      logSeq: 0,
      chat: [],
      reactions: [],
      error: null,
      notice: null,
    });
    this.transport = options.transport;
    this.store = options.store;
    this.profile = options.profile;
    this.achievements = [...(options.achievements ?? [])];
    this.now = options.now ?? Date.now;
  }

  async start(): Promise<void> {
    try {
      const myPeerId = await this.transport.open();
      this.update({ myPeerId });
    } catch {
      this.update({ status: 'failed', notice: 'Sem conexão com o servidor de salas. Verifique a internet e tente de novo.' });
      return;
    }
    this.watchdog = setInterval(() => this.checkHost(), WATCHDOG_INTERVAL_MS);
    await this.connect();
  }

  act(action: ActionBody): void {
    this.send({ t: 'action', action });
  }

  sendChat(text: string): void {
    this.send({ t: 'chat', text });
  }

  updateProfile(profile: Profile, achievements: readonly string[]): void {
    this.profile = profile;
    this.achievements = [...achievements];
    this.send({ t: 'updateProfile', profile, achievements: this.achievements });
  }

  react(emoji: string): void {
    this.send({ t: 'react', emoji });
  }

  setInVoice(inVoice: boolean): void {
    this.send({ t: 'voice', inVoice });
  }

  clearError(): void {
    this.update({ error: null });
  }

  markActive(): void {
    const me = this.getView().lobby?.players.find((p) => p.id === this.getView().myId);
    if (!this.getView().game || !me) return;
    // Right away when a bot is playing for me; otherwise a ping now and then is enough.
    const at = this.now();
    if (!me.idle && at - this.lastActiveSent < ACTIVE_PING_MS) return;
    this.lastActiveSent = at;
    this.send({ t: 'active' });
  }

  leave(): void {
    this.stop();
    this.transport.destroy();
  }

  // -------------------------------------------------------------------------

  private async connect(): Promise<void> {
    if (this.stopped) return;
    let connection: Connection;
    try {
      connection = await this.transport.connect(hostPeerId(this.getView().code));
    } catch {
      this.hostLost();
      return;
    }
    if (this.stopped) {
      connection.close();
      return;
    }
    this.connection = connection;
    this.lastPing = this.now();
    connection.onMessage((message) => {
      if (isHostMessage(message)) this.handleMessage(message);
    });
    connection.onClose(() => {
      if (this.connection !== connection) return;
      this.connection = null;
      this.hostLost();
    });

    const identity = loadIdentity(this.store, this.getView().code);
    this.send({
      t: 'hello',
      playerId: identity?.playerId ?? null,
      token: identity?.token ?? null,
      profile: this.profile,
      voiceId: this.getView().myPeerId ?? '',
      achievements: this.achievements,
      patches: true,
    });
  }

  private handleMessage(message: HostMessage): void {
    switch (message.t) {
      case 'welcome':
        saveIdentity(this.store, this.getView().code, { playerId: message.playerId, token: message.token });
        this.attempts = 0;
        this.update({ status: 'open', myId: message.playerId, notice: null });
        return;
      case 'lobby':
        // The host closed a finished game: back to the waiting room.
        if (!message.lobby.started && this.getView().game) {
          this.update({ lobby: this.localLobby(message.lobby), game: null, log: [] });
          return;
        }
        this.update({ lobby: this.localLobby(message.lobby) });
        return;
      case 'state':
        this.version = typeof message.v === 'number' ? message.v : null;
        this.update({ game: message.state, ...appendLog(this.getView(), message.events) });
        return;
      case 'patch': {
        const game = this.getView().game;
        if (!game || this.version === null || message.v !== this.version + 1) {
          this.requestResync();
          return;
        }
        let next;
        try {
          next = applyPatch(game, message.ops);
        } catch {
          this.requestResync();
          return;
        }
        this.version = message.v;
        this.update({ game: next, ...appendLog(this.getView(), message.events) });
        return;
      }
      case 'error':
        this.update({ error: message.message });
        return;
      case 'chat':
        this.update({ chat: [...this.getView().chat, message.message] });
        return;
      case 'chatHistory':
        this.update({ chat: message.messages });
        return;
      case 'reaction':
        this.update({ reactions: appendReaction(this.getView().reactions, message.reaction) });
        return;
      case 'ping':
        this.lastPing = this.now();
        if (typeof message.at === 'number') this.clockOffset = message.at - this.lastPing;
        return;
      case 'rejected':
        this.update({ status: 'rejected', notice: message.message });
        this.stop();
        return;
    }
  }

  /** Converts the host's takeover deadlines to this device's clock. */
  private localLobby(lobby: LobbyView): LobbyView {
    return {
      ...lobby,
      players: lobby.players.map((p) =>
        ({
          ...p,
          takeoverAt: typeof p.takeoverAt === 'number' ? p.takeoverAt - this.clockOffset : null,
          idle: p.idle === true,
        }),
      ),
    };
  }

  private checkHost(): void {
    if (!this.connection || this.getView().status !== 'open') return;
    if (this.now() - this.lastPing > HOST_LOST_AFTER_MS) {
      const stale = this.connection;
      this.connection = null;
      stale.close();
      this.hostLost();
    }
  }

  private hostLost(): void {
    if (this.stopped) return;
    if (this.getView().status !== 'connecting' || this.attempts > 0) {
      this.update({ status: 'hostLost' });
    }
    const delay = Math.min(1_000 * 2 ** this.attempts, MAX_RECONNECT_DELAY_MS);
    this.attempts += 1;
    if (this.retry) clearTimeout(this.retry);
    this.retry = setTimeout(() => void this.connect(), delay);
  }

  /** A patch is missing: forget the version and ask for the whole state. */
  private requestResync(): void {
    this.version = null;
    this.send({ t: 'resync' });
  }

  private send(message: GuestMessage): void {
    this.connection?.send(message);
  }

  private stop(): void {
    this.stopped = true;
    if (this.watchdog) clearInterval(this.watchdog);
    if (this.retry) clearTimeout(this.retry);
    const connection = this.connection;
    this.connection = null;
    connection?.close();
  }
}
