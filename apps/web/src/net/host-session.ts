// The host runs the rules engine: it validates every action and sends the new state to everyone.
import {
  applyAction,
  createConfig,
  createGame,
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Action,
  type ActionBody,
  type ConfigOverrides,
  type GameConfig,
  type GameState,
} from '@dono-da-rua/game-core';
import type { Profile } from '../profile/types';
import { resolveColor, validateProfile } from '../profile/validate';
import {
  CHAT_HISTORY_SIZE,
  CHAT_MAX_LENGTH,
  HEARTBEAT_INTERVAL_MS,
  isGuestMessage,
  REACTION_COOLDOWN_MS,
  REACTIONS,
  type ChatMessage,
  type GuestMessage,
  type HostMessage,
  type LobbyView,
  type Reaction,
} from './protocol';
import { generateRoomCode, hostPeerId } from './room-code';
import { appendLog, appendReaction, cleanAchievements, ViewStore, type HostControls, type Session, type SessionView } from './session';
import { clearHostRoom, randomId, saveHostRoom, type KeyValueStore, type SavedHostRoom } from './storage';
import { TransportError, type Connection, type Transport } from './transport';

interface HostPlayer {
  id: string;
  token: string;
  profile: Profile;
  isHost: boolean;
  connection: Connection | null;
  voiceId: string | null;
  inVoice: boolean;
}

export interface HostOptions {
  transport: Transport;
  store: KeyValueStore;
  profile: Profile;
  /** The host's own unlocked achievements. */
  achievements?: readonly string[];
  /** Reopen a room saved before a reload. */
  resume?: SavedHostRoom;
  random?: () => number;
  now?: () => number;
}

const MAX_OPEN_ATTEMPTS = 6;
const RESUME_RETRY_MS = 2_500;

export class HostSession extends ViewStore<SessionView> implements Session, HostControls {
  private readonly transport: Transport;
  private readonly store: KeyValueStore;
  private readonly random: () => number;
  private readonly now: () => number;
  private players: HostPlayer[] = [];
  private config: GameConfig = DEFAULT_CONFIG;
  private game: GameState | null = null;
  private chat: ChatMessage[] = [];
  private readonly connectionOwner = new Map<Connection, string>();
  private readonly lastReaction = new Map<string, number>();
  private myAchievements: readonly string[];
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private closed = false;

  constructor(private readonly options: HostOptions) {
    super({
      role: 'host',
      status: 'connecting',
      code: options.resume?.code ?? '',
      myId: null,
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
    this.random = options.random ?? Math.random;
    this.now = options.now ?? Date.now;
    this.myAchievements = options.achievements ?? [];
  }

  /** Registers the room on the network. A taken code is replaced by a new one (unless resuming). */
  async start(): Promise<void> {
    const resume = this.options.resume;
    if (resume) {
      this.config = resume.config;
      this.game = resume.game;
      this.chat = resume.chat;
      this.players = resume.players.map((p) => ({ ...p, connection: null, voiceId: null, inVoice: false }));
      const me = this.players.find((p) => p.isHost);
      if (me) me.profile = this.options.profile;
    } else {
      this.players = [
        {
          id: randomId(8),
          token: randomId(),
          profile: this.options.profile,
          isHost: true,
          connection: null,
          voiceId: null,
          inVoice: false,
        },
      ];
    }

    let code = resume?.code ?? generateRoomCode(this.random);
    let peerId: string | null = null;
    for (let attempt = 0; attempt < MAX_OPEN_ATTEMPTS && peerId === null; attempt++) {
      try {
        peerId = await this.transport.open(hostPeerId(code));
      } catch (error) {
        const taken = error instanceof TransportError && error.code === 'id-taken';
        const lastTry = attempt === MAX_OPEN_ATTEMPTS - 1;
        if (!taken || (resume && lastTry)) {
          this.update({ status: 'failed', notice: openErrorMessage(error, Boolean(resume)) });
          return;
        }
        if (resume) {
          // Right after a reload the broker may still hold the old id for a few seconds.
          await new Promise((resolve) => setTimeout(resolve, RESUME_RETRY_MS));
        } else {
          code = generateRoomCode(this.random);
        }
      }
    }
    if (peerId === null) {
      this.update({ status: 'failed', notice: 'Não foi possível criar a sala. Tente de novo.' });
      return;
    }
    if (this.closed) return;

    this.me().voiceId = peerId;
    this.transport.onConnection((connection) => this.handleConnection(connection));
    this.heartbeat = setInterval(() => this.broadcast({ t: 'ping', at: this.now() }), HEARTBEAT_INTERVAL_MS);
    this.update({ status: 'open', code, myId: this.me().id, myPeerId: peerId });
    this.refresh();
  }

  // -------------------------------------------------------------------------
  // Host's own actions (the host is also a player)
  // -------------------------------------------------------------------------

  act(action: ActionBody): void {
    const error = this.runAction(this.me().id, action);
    this.update({ error });
  }

  sendChat(text: string): void {
    this.postChat(this.me().id, text);
  }

  updateProfile(profile: Profile, achievements: readonly string[]): void {
    this.myAchievements = achievements;
    const error = this.applyProfile(this.me(), profile, achievements);
    this.update({ error });
  }

  react(emoji: string): void {
    this.postReaction(this.me().id, emoji);
  }

  setInVoice(inVoice: boolean): void {
    this.me().inVoice = inVoice;
    this.refresh();
  }

  clearError(): void {
    this.update({ error: null });
  }

  updateConfig(overrides: ConfigOverrides): void {
    if (this.game) return;
    try {
      this.config = createConfig({
        startingMoney: overrides.startingMoney ?? this.config.startingMoney,
        passStartAmount: overrides.passStartAmount ?? this.config.passStartAmount,
        jailFine: overrides.jailFine ?? this.config.jailFine,
        houseRules: { ...this.config.houseRules, ...overrides.houseRules },
        overtime: { ...this.config.overtime, ...overrides.overtime },
      });
      this.update({ error: null });
      this.refresh();
    } catch {
      this.update({ error: 'Configuração inválida.' });
    }
  }

  startGame(): void {
    if (this.game) return;
    if (this.players.length < MIN_PLAYERS) {
      this.update({ error: `São necessários pelo menos ${MIN_PLAYERS} jogadores.` });
      return;
    }
    this.game = createGame({
      players: this.players.map((p) => ({ id: p.id, name: p.profile.name, isBot: false })),
      seed: Math.floor(this.random() * 2 ** 31),
      id: randomId(),
      config: this.config,
    });
    this.broadcast({ t: 'state', state: this.game, events: [] });
    this.update({ error: null, log: [] });
    this.refresh();
  }

  /** After a game ends, takes everyone back to the waiting room for a new one. */
  backToLobby(): void {
    if (!this.game || this.game.status !== 'finished') return;
    this.game = null;
    this.update({ game: null, log: [], error: null });
    this.refresh();
  }

  /** Ends the room for everyone and forgets it. */
  leave(): void {
    this.closed = true;
    if (this.heartbeat) clearInterval(this.heartbeat);
    clearHostRoom(this.store);
    this.transport.destroy();
  }

  // -------------------------------------------------------------------------
  // Guests
  // -------------------------------------------------------------------------

  private handleConnection(connection: Connection): void {
    connection.onMessage((message) => {
      if (isGuestMessage(message)) this.handleMessage(connection, message);
    });
    connection.onClose(() => this.handleClose(connection));
  }

  private handleMessage(connection: Connection, message: GuestMessage): void {
    if (message.t === 'hello') {
      this.handleHello(connection, message);
      return;
    }
    const playerId = this.connectionOwner.get(connection);
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return;

    switch (message.t) {
      case 'action': {
        const error = this.runAction(player.id, message.action);
        if (error) this.send(connection, { t: 'error', message: error });
        return;
      }
      case 'chat':
        this.postChat(player.id, message.text);
        return;
      case 'updateProfile': {
        const error = this.applyProfile(player, message.profile, cleanAchievements(message.achievements));
        if (error) this.send(connection, { t: 'error', message: error });
        return;
      }
      case 'voice':
        player.inVoice = message.inVoice === true;
        this.refresh();
        return;
      case 'react':
        this.postReaction(player.id, message.emoji);
        return;
    }
  }

  private handleHello(connection: Connection, message: Extract<GuestMessage, { t: 'hello' }>): void {
    const result = validateProfile(message.profile, cleanAchievements(message.achievements));
    if (!result.ok) {
      this.reject(connection, 'invalidProfile', result.message);
      return;
    }

    let player = this.players.find((p) => !p.isHost && p.id === message.playerId && p.token === message.token);
    if (player) {
      if (player.connection && player.connection !== connection) {
        this.connectionOwner.delete(player.connection);
        player.connection.close();
      }
    } else {
      if (this.game) {
        this.reject(connection, 'started', 'A partida já começou. Só quem estava na sala pode voltar.');
        return;
      }
      if (this.players.length >= MAX_PLAYERS) {
        this.reject(connection, 'full', `A sala está cheia (máximo de ${MAX_PLAYERS} jogadores).`);
        return;
      }
      player = {
        id: randomId(8),
        token: randomId(),
        profile: result.profile,
        isHost: false,
        connection: null,
        voiceId: null,
        inVoice: false,
      };
      this.players.push(player);
    }

    player.connection = connection;
    player.voiceId = typeof message.voiceId === 'string' ? message.voiceId : null;
    player.inVoice = false;
    player.profile = this.withFreeColor(player, result.profile);
    this.connectionOwner.set(connection, player.id);

    this.send(connection, { t: 'welcome', playerId: player.id, token: player.token });
    this.send(connection, { t: 'chatHistory', messages: this.chat });
    if (this.game) this.send(connection, { t: 'state', state: this.game, events: [] });
    this.refresh();
  }

  private handleClose(connection: Connection): void {
    const playerId = this.connectionOwner.get(connection);
    this.connectionOwner.delete(connection);
    const player = this.players.find((p) => p.id === playerId);
    if (!player || player.connection !== connection) return;
    player.connection = null;
    player.inVoice = false;
    this.refresh();
  }

  private reject(connection: Connection, reason: 'full' | 'started' | 'invalidProfile', message: string): void {
    this.send(connection, { t: 'rejected', reason, message });
    setTimeout(() => connection.close(), 500);
  }

  // -------------------------------------------------------------------------
  // Shared logic
  // -------------------------------------------------------------------------

  /** Runs an action for `playerId` (never trusting an id sent by the guest). Returns an error message. */
  private runAction(playerId: string, body: ActionBody): string | null {
    if (!this.game) return 'A partida ainda não começou.';
    let result;
    try {
      result = applyAction(this.game, { ...body, playerId } as Action);
    } catch {
      return 'Ação inválida.';
    }
    if (!result.ok) return result.error.message;
    this.game = result.state;
    this.broadcast({ t: 'state', state: result.state, events: result.events });
    this.update({ game: result.state, ...appendLog(this.getView(), result.events) });
    this.persist();
    return null;
  }

  private postChat(playerId: string, text: unknown): void {
    if (typeof text !== 'string') return;
    const clean = text.trim().slice(0, CHAT_MAX_LENGTH);
    if (clean.length === 0) return;
    const message: ChatMessage = { id: randomId(6), playerId, text: clean, at: this.now() };
    this.chat = [...this.chat, message].slice(-CHAT_HISTORY_SIZE);
    this.broadcast({ t: 'chat', message });
    this.update({ chat: this.chat });
    this.persist();
  }

  private postReaction(playerId: string, emoji: unknown): void {
    if (!this.game || typeof emoji !== 'string' || !(REACTIONS as readonly string[]).includes(emoji)) return;
    const at = this.now();
    if (at - (this.lastReaction.get(playerId) ?? -Infinity) < REACTION_COOLDOWN_MS) return;
    this.lastReaction.set(playerId, at);
    const reaction: Reaction = { id: randomId(6), playerId, emoji, at };
    this.broadcast({ t: 'reaction', reaction });
    this.update({ reactions: appendReaction(this.getView().reactions, reaction) });
  }

  private applyProfile(player: HostPlayer, profile: unknown, achievements: readonly string[]): string | null {
    const result = validateProfile(profile, achievements);
    if (!result.ok) return result.message;
    player.profile = this.withFreeColor(player, result.profile);
    this.refresh();
    return null;
  }

  private withFreeColor(player: HostPlayer, profile: Profile): Profile {
    const taken = this.players.filter((p) => p !== player).map((p) => p.profile.colorId);
    return { ...profile, colorId: resolveColor(profile.colorId, taken) };
  }

  private me(): HostPlayer {
    const me = this.players.find((p) => p.isHost);
    if (!me) throw new Error('Host player missing');
    return me;
  }

  private lobbyView(): LobbyView {
    return {
      code: this.getView().code,
      config: this.config,
      started: this.game !== null,
      players: this.players.map((p) => ({
        id: p.id,
        profile: p.profile,
        online: p.isHost || p.connection !== null,
        isHost: p.isHost,
        voiceId: p.voiceId,
        inVoice: p.inVoice,
      })),
    };
  }

  /** Sends the lobby to everyone, updates the host's own view and saves the room. */
  private refresh(): void {
    const lobby = this.lobbyView();
    this.broadcast({ t: 'lobby', lobby });
    this.update({ lobby, game: this.game, chat: this.chat });
    this.persist();
  }

  private persist(): void {
    if (this.closed || this.getView().status !== 'open') return;
    saveHostRoom(this.store, {
      code: this.getView().code,
      hostPlayerId: this.me().id,
      players: this.players.map((p) => ({ id: p.id, token: p.token, profile: p.profile, isHost: p.isHost })),
      config: this.config,
      game: this.game,
      chat: this.chat,
    });
  }

  private send(connection: Connection, message: HostMessage): void {
    connection.send(message);
  }

  private broadcast(message: HostMessage): void {
    for (const player of this.players) {
      if (player.connection) player.connection.send(message);
    }
  }
}

function openErrorMessage(error: unknown, resuming: boolean): string {
  if (error instanceof TransportError && error.code === 'id-taken' && resuming) {
    return 'Esta sala já está aberta em outra aba ou aparelho.';
  }
  return 'Sem conexão com o servidor de salas. Verifique a internet e tente de novo.';
}
