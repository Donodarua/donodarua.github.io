// The host runs the rules engine: it validates every action and sends the new state to everyone.
import {
  applyAction,
  createConfig,
  createGame,
  decideBotAction,
  DEFAULT_CONFIG,
  jailIndex,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Action,
  type ActionBody,
  type BotLevel,
  type ConfigOverrides,
  type GameConfig,
  type GameEvent,
  type GameState,
  pendingVoters,
  tradeKey,
  waitingFor,
} from '@dono-da-rua/game-core';
import { buildSteps, totalMs } from '../game/animation';
import { botProfile } from './bots';
import type { Profile } from '../profile/types';
import { resolveColor, validateProfile } from '../profile/validate';
import {
  CHAT_HISTORY_SIZE,
  CHAT_MAX_LENGTH,
  DEFAULT_IDLE_SEC,
  DEFAULT_TAKEOVER_SEC,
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
import { describeClosedTrade } from '../game/text';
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
  /** Bot added by the host. null = a person. */
  bot: BotLevel | null;
  /** A person who dropped and is being played by a bot. */
  substitute: boolean;
  takeoverAt: number | null;
  /** A connected person who took too long to play: a bot plays until they touch the screen. */
  idle: boolean;
  /** Last time the person acted or touched the screen. */
  lastActive: number;
}

/** Pause before a bot acts, on top of the animation of the last action. */
export const BOT_THINK_MS = 900;
/** Rounds before a bot repeats a trade proposal that was not taken. */
const TRADE_RETRY_ROUNDS = 4;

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
  /** How long bots wait before acting after these events. Defaults to the animation time. */
  botDelay?: (events: GameEvent[], state: GameState) => number;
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
  private takeoverSec: number | null = DEFAULT_TAKEOVER_SEC;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly takeoverTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private idleSec: number | null = DEFAULT_IDLE_SEC;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  /** When the game started waiting for each person it waits for now. */
  private readonly waitingSince = new Map<string, number>();
  /** Turn ("round:player") in which each bot last proposed a trade. */
  private readonly botTradeTurn = new Map<string, string>();
  /** Trade proposals made by bots, by tradeKey, with the round. */
  private readonly botProposals = new Map<string, number>();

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
      this.takeoverSec = resume.takeoverSec === undefined ? DEFAULT_TAKEOVER_SEC : resume.takeoverSec;
      this.idleSec = resume.idleSec === undefined ? DEFAULT_IDLE_SEC : resume.idleSec;
      this.players = resume.players.map((p) => ({
        ...p,
        bot: p.bot ?? null,
        connection: null,
        voiceId: null,
        inVoice: false,
        substitute: false,
        takeoverAt: null,
        idle: false,
        lastActive: 0,
      }));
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
          bot: null,
          substitute: false,
          takeoverAt: null,
          idle: false,
          lastActive: 0,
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
    // After a reload every guest is offline until they reconnect.
    for (const player of this.players) if (!player.isHost && !player.bot) this.startTakeover(player);
    this.refresh();
    this.scheduleBots();
    this.armIdle();
  }

  // -------------------------------------------------------------------------
  // Host's own actions (the host is also a player)
  // -------------------------------------------------------------------------

  act(action: ActionBody): void {
    this.touch(this.me());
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

  markActive(): void {
    this.touch(this.me());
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

  addBot(level: BotLevel): void {
    if (this.game) return;
    if (this.players.length >= MAX_PLAYERS) {
      this.update({ error: `A sala está cheia (máximo de ${MAX_PLAYERS} jogadores).` });
      return;
    }
    const used = this.players.map((p) => p.profile);
    const player: HostPlayer = {
      id: randomId(8),
      token: randomId(),
      profile: botProfile(used, this.random),
      isHost: false,
      connection: null,
      voiceId: null,
      inVoice: false,
      bot: level,
      substitute: false,
      takeoverAt: null,
      idle: false,
      lastActive: 0,
    };
    player.profile = this.withFreeColor(player, player.profile);
    this.players.push(player);
    this.update({ error: null });
    this.refresh();
  }

  removeBot(playerId: string): void {
    if (this.game) return;
    this.players = this.players.filter((p) => !(p.bot && p.id === playerId));
    this.refresh();
  }

  setBotLevel(playerId: string, level: BotLevel): void {
    const player = this.players.find((p) => p.id === playerId && p.bot);
    if (!player || this.game) return;
    player.bot = level;
    this.refresh();
  }

  setTakeover(seconds: number | null): void {
    if (seconds !== null && (!Number.isInteger(seconds) || seconds < 5)) return;
    this.takeoverSec = seconds;
    this.refresh();
  }

  setIdleTakeover(seconds: number | null): void {
    if (seconds !== null && (!Number.isInteger(seconds) || seconds < 5)) return;
    this.idleSec = seconds;
    this.refresh();
    this.armIdle();
  }

  startGame(): void {
    if (this.game) return;
    if (this.players.length < MIN_PLAYERS) {
      this.update({ error: `São necessários pelo menos ${MIN_PLAYERS} jogadores.` });
      return;
    }
    this.game = createGame({
      players: this.players.map((p) => ({ id: p.id, name: p.profile.name, isBot: p.bot !== null })),
      seed: Math.floor(this.random() * 2 ** 31),
      id: randomId(),
      config: this.config,
    });
    this.broadcast({ t: 'state', state: this.game, events: [] });
    this.update({ error: null, log: [] });
    this.botTradeTurn.clear();
    this.botProposals.clear();
    this.waitingSince.clear();
    for (const player of this.players) {
      player.idle = false;
      if (!player.isHost && !player.bot && !player.connection) this.startTakeover(player);
    }
    this.refresh();
    this.scheduleBots();
    this.armIdle();
  }

  /** After a game ends, takes everyone back to the waiting room for a new one. */
  backToLobby(): void {
    if (!this.game || this.game.status !== 'finished') return;
    this.game = null;
    for (const player of this.players) {
      this.clearTakeover(player);
      player.idle = false;
    }
    this.armIdle();
    this.update({ game: null, log: [], error: null });
    this.refresh();
  }

  /** Ends the room for everyone and forgets it. */
  leave(): void {
    this.closed = true;
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.botTimer) clearTimeout(this.botTimer);
    if (this.idleTimer) clearTimeout(this.idleTimer);
    for (const timer of this.takeoverTimers.values()) clearTimeout(timer);
    this.takeoverTimers.clear();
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
        this.touch(player);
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
      case 'active':
        this.touch(player);
        return;
    }
  }

  private handleHello(connection: Connection, message: Extract<GuestMessage, { t: 'hello' }>): void {
    const result = validateProfile(message.profile, cleanAchievements(message.achievements));
    if (!result.ok) {
      this.reject(connection, 'invalidProfile', result.message);
      return;
    }

    let player = this.players.find((p) => !p.isHost && !p.bot && p.id === message.playerId && p.token === message.token);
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
        bot: null,
        substitute: false,
        takeoverAt: null,
        idle: false,
        lastActive: 0,
      };
      this.players.push(player);
    }

    player.connection = connection;
    player.voiceId = typeof message.voiceId === 'string' ? message.voiceId : null;
    player.inVoice = false;
    player.profile = this.withFreeColor(player, result.profile);
    this.connectionOwner.set(connection, player.id);
    // Back in time (or after the bot took over): the person plays again right away.
    this.clearTakeover(player);
    player.idle = false;
    player.lastActive = this.now();

    this.send(connection, { t: 'welcome', playerId: player.id, token: player.token });
    this.send(connection, { t: 'chatHistory', messages: this.chat });
    if (this.game) this.send(connection, { t: 'state', state: this.game, events: [] });
    this.refresh();
    this.scheduleBots();
    this.armIdle();
  }

  private handleClose(connection: Connection): void {
    const playerId = this.connectionOwner.get(connection);
    this.connectionOwner.delete(connection);
    const player = this.players.find((p) => p.id === playerId);
    if (!player || player.connection !== connection) return;
    player.connection = null;
    player.inVoice = false;
    // A dropped person follows the takeover rule (12.1), not the idle one.
    player.idle = false;
    this.startTakeover(player);
    this.refresh();
    this.scheduleBots();
    this.armIdle();
  }

  // -------------------------------------------------------------------------
  // Bots and stand-ins (REGRAS.md 12 and 12.1)
  // -------------------------------------------------------------------------

  /** A person dropped during a game: after takeoverSec a bot plays for them. */
  private startTakeover(player: HostPlayer): void {
    this.clearTakeover(player);
    const inGame = this.game?.status === 'playing' && this.game.players.some((p) => p.id === player.id && !p.bankrupt);
    if (!inGame || this.takeoverSec === null || player.bot || player.isHost) return;
    player.takeoverAt = this.now() + this.takeoverSec * 1000;
    const timer = setTimeout(() => {
      this.takeoverTimers.delete(player.id);
      if (player.connection || this.closed) return;
      player.substitute = true;
      player.takeoverAt = null;
      this.refresh();
      this.scheduleBots();
    }, this.takeoverSec * 1000);
    this.takeoverTimers.set(player.id, timer);
  }

  private clearTakeover(player: HostPlayer): void {
    const timer = this.takeoverTimers.get(player.id);
    if (timer) clearTimeout(timer);
    this.takeoverTimers.delete(player.id);
    player.substitute = false;
    player.takeoverAt = null;
  }

  /** Level of the bot playing for this player, or null if a person plays. Stand-ins play as medium. */
  private botLevelOf(playerId: string): BotLevel | null {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return null;
    if (player.bot) return player.bot;
    return player.substitute || player.idle ? 'medium' : null;
  }

  /** The person acted or touched the screen: an idle bot hands control back (REGRAS.md 12.2). */
  private touch(player: HostPlayer): void {
    player.lastActive = this.now();
    if (player.idle) {
      player.idle = false;
      this.refresh();
      this.scheduleBots();
    }
    this.armIdle();
  }

  /**
   * Idle takeover (REGRAS.md 12.2): a connected person the game has been waiting for longer
   * than idleSec, without touching the screen, is played by a bot until they come back.
   */
  private armIdle(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const game = this.game;
    if (!game || game.status !== 'playing' || this.closed || this.idleSec === null) {
      this.waitingSince.clear();
      return;
    }
    const now = this.now();
    const waiting = new Set(waitingFor(game));
    for (const id of [...this.waitingSince.keys()]) if (!waiting.has(id)) this.waitingSince.delete(id);
    for (const id of waiting) if (!this.waitingSince.has(id)) this.waitingSince.set(id, now);

    const limit = this.idleSec * 1000;
    let next = Infinity;
    for (const player of this.players) {
      const since = this.waitingSince.get(player.id);
      const watched = !player.bot && !player.substitute && !player.idle && (player.isHost || player.connection !== null);
      if (since === undefined || !watched) continue;
      const deadline = Math.max(since, player.lastActive) + limit;
      if (deadline <= now) {
        player.idle = true;
        this.refresh();
        this.scheduleBots();
      } else {
        next = Math.min(next, deadline);
      }
    }
    if (next < Infinity) this.idleTimer = setTimeout(() => this.armIdle(), next - now);
  }

  /** If the game waits for a bot, lets it act after `delayMs`. Replaces any pending bot move. */
  private scheduleBots(delayMs = BOT_THINK_MS): void {
    if (this.botTimer) clearTimeout(this.botTimer);
    this.botTimer = null;
    const game = this.game;
    if (!game || game.status !== 'playing' || this.closed) return;
    const actor = [...waitingFor(game), ...pendingVoters(game)].find((id) => this.botLevelOf(id) !== null);
    if (!actor) return;
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      this.runBot(actor);
    }, delayMs);
  }

  private runBot(playerId: string): void {
    const game = this.game;
    const level = this.botLevelOf(playerId);
    if (!game || !level) return;
    const turnKey = `${game.round}:${game.currentPlayer}`;
    const skipTrades = [...this.botProposals]
      .filter(([, round]) => game.round - round < TRADE_RETRY_ROUNDS)
      .map(([key]) => key);
    const body = decideBotAction(game, playerId, {
      level,
      mayProposeTrade: this.botTradeTurn.get(playerId) !== turnKey,
      skipTrades,
      random: this.random,
      // Someone who just stepped away keeps their things: the stand-in does not trade.
      mayTrade: !this.players.find((p) => p.id === playerId)?.idle,
    });
    if (!body) return;
    if (body.type === 'proposeTrade') {
      this.botTradeTurn.set(playerId, turnKey);
      const wanted = body.receive.properties[0];
      if (wanted !== undefined) this.botProposals.set(tradeKey(body.to, wanted), game.round);
    }
    this.runAction(playerId, body);
  }

  private botDelay(events: GameEvent[], state: GameState): number {
    if (this.options.botDelay) return this.options.botDelay(events, state);
    const steps = buildSteps(events, {
      boardSize: state.ruleset.board.spaces.length,
      jail: jailIndex(state),
      reducedMotion: false,
    });
    return BOT_THINK_MS + totalMs(steps);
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
    for (const event of result.events) {
      if (event.type === 'tradeAccepted') this.postSystemChat(event.from, describeClosedTrade(result.state, event));
    }
    this.scheduleBots(this.botDelay(result.events, result.state));
    this.armIdle();
    return null;
  }

  /** A message from the game itself, such as a closed deal. */
  private postSystemChat(about: string, text: string): void {
    const message: ChatMessage = { id: randomId(6), playerId: about, text, at: this.now(), system: true };
    this.chat = [...this.chat, message].slice(-CHAT_HISTORY_SIZE);
    this.broadcast({ t: 'chat', message });
    this.update({ chat: this.chat });
    this.persist();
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
      takeoverSec: this.takeoverSec,
      idleSec: this.idleSec,
      players: this.players.map((p) => ({
        id: p.id,
        profile: p.profile,
        online: p.isHost || p.bot !== null || p.connection !== null,
        isHost: p.isHost,
        voiceId: p.voiceId,
        inVoice: p.inVoice,
        bot: p.bot,
        substitute: p.substitute,
        takeoverAt: p.takeoverAt,
        idle: p.idle,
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
      players: this.players.map((p) => ({ id: p.id, token: p.token, profile: p.profile, isHost: p.isHost, bot: p.bot })),
      config: this.config,
      game: this.game,
      chat: this.chat,
      takeoverSec: this.takeoverSec,
      idleSec: this.idleSec,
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
