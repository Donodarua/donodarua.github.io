// The host runs the rules engine: it validates every action and sends the new state to everyone.
// The pieces live in their own files: presence (stand-in and idle bots), bots, chat, state sync.
import {
  applyAction,
  publicState,
  reseed,
  createConfig,
  createGame,
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Action,
  type ActionBody,
  type BotLevel,
  type ConfigOverrides,
  type GameConfig,
  type GameEvent,
  type GameState,
} from '@dono-da-rua/game-core';
import { describeClosedTrade } from '../game/text';
import type { Profile } from '../profile/types';
import { resolveColor, validateProfile } from '../profile/validate';
import { botProfile } from './bots';
import { botReactions } from './bot-reactions';
import { BotDriver } from './host-bots';
import { ChatRoom } from './host-chat';
import { newHostPlayer, type HostPlayer } from './host-player';
import { Presence } from './host-presence';
import {
  DEFAULT_IDLE_SEC,
  DEFAULT_TAKEOVER_SEC,
  HEARTBEAT_INTERVAL_MS,
  isGuestMessage,
  type GuestMessage,
  type HostMessage,
  type LobbyView,
  type Reaction,
} from './protocol';
import { startRecording, type GameRecording } from './recording';
import { generateRoomCode, hostPeerId } from './room-code';
import { appendLog, appendReaction, cleanAchievements, ViewStore, type HostControls, type Session, type SessionView } from './session';
import { diff } from './state-patch';
import { clearHostRoom, randomId, saveHostRoom, type KeyValueStore, type SavedHostRoom } from './storage';
import { TransportError, type Connection, type Transport } from './transport';

export { BOT_THINK_MS } from './host-bots';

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
/** Bots react a moment after what happened, like a person would. */
const BOT_REACTION_DELAY_MS = 700;

export class HostSession extends ViewStore<SessionView> implements Session, HostControls {
  private readonly transport: Transport;
  private readonly store: KeyValueStore;
  private readonly random: () => number;
  /** Fresh dice seeds: crypto-grade in the browser, from `random` in tests. */
  private readonly entropy: () => number;
  private readonly now: () => number;
  private players: HostPlayer[] = [];
  private config: GameConfig = DEFAULT_CONFIG;
  private game: GameState | null = null;
  /** Version of the game state, sent with every state or patch (guests ask again on a gap). */
  private version = 0;
  /** Starting state and every action of the current game. */
  private recording: GameRecording | null = null;
  private readonly chat: ChatRoom;
  private readonly presence: Presence;
  private readonly bots: BotDriver;
  private readonly connectionOwner = new Map<Connection, string>();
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
    const random = options.random;
    this.entropy = random ? () => Math.floor(random() * 2 ** 32) | 0 : cryptoSeed;
    this.now = options.now ?? Date.now;
    this.myAchievements = options.achievements ?? [];
    this.chat = new ChatRoom(this.now);
    const changed = () => {
      this.refresh();
      this.bots.schedule();
    };
    this.presence = new Presence({
      now: this.now,
      game: () => this.game,
      players: () => this.players,
      closed: () => this.closed,
      changed,
    });
    this.bots = new BotDriver({
      game: () => this.game,
      closed: () => this.closed,
      levelOf: (id) => this.botLevelOf(id),
      // Someone who just stepped away keeps their things: the stand-in does not trade.
      mayTrade: (id) => !this.players.find((p) => p.id === id)?.idle,
      random: this.random,
      play: (id, body) => void this.runAction(id, body),
      delay: options.botDelay,
    });
  }

  /** Registers the room on the network. A taken code is replaced by a new one (unless resuming). */
  async start(): Promise<void> {
    const resume = this.options.resume;
    if (resume) {
      this.config = resume.config;
      this.game = resume.game;
      this.recording = resume.recording ?? null;
      this.chat.messages = resume.chat;
      this.presence.takeoverSec = resume.takeoverSec === undefined ? DEFAULT_TAKEOVER_SEC : resume.takeoverSec;
      this.presence.idleSec = resume.idleSec === undefined ? DEFAULT_IDLE_SEC : resume.idleSec;
      this.players = resume.players.map((p) => newHostPlayer(p.profile, { ...p, bot: p.bot ?? null }));
      const me = this.players.find((p) => p.isHost);
      if (me) me.profile = this.options.profile;
    } else {
      this.players = [newHostPlayer(this.options.profile, { isHost: true })];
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
    for (const player of this.players) if (!player.isHost && !player.bot) this.presence.startTakeover(player);
    this.refresh();
    this.bots.schedule();
    this.presence.armIdle();
  }

  // -------------------------------------------------------------------------
  // Host's own actions (the host is also a player)
  // -------------------------------------------------------------------------

  act(action: ActionBody): void {
    this.presence.touch(this.me());
    const error = this.runAction(this.me().id, action);
    this.update({ error });
  }

  sendChat(text: string): void {
    const message = this.chat.post(this.me().id, text);
    if (message) this.publishChat(message);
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
    this.presence.touch(this.me());
  }

  /** The current game's recording (starting state and every action), if a game was played. */
  getRecording(): GameRecording | null {
    return this.recording;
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
    const player = newHostPlayer(botProfile(used, this.random), { bot: level });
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
    this.presence.takeoverSec = seconds;
    this.refresh();
  }

  setIdleTakeover(seconds: number | null): void {
    if (seconds !== null && (!Number.isInteger(seconds) || seconds < 5)) return;
    this.presence.idleSec = seconds;
    this.refresh();
    this.presence.armIdle();
  }

  startGame(): void {
    if (this.game) return;
    if (this.players.length < MIN_PLAYERS) {
      this.update({ error: `São necessários pelo menos ${MIN_PLAYERS} jogadores.` });
      return;
    }
    this.game = createGame({
      players: this.players.map((p) => ({ id: p.id, name: p.profile.name, isBot: p.bot !== null })),
      seed: this.entropy(),
      id: randomId(),
      config: this.config,
    });
    this.recording = startRecording(
      this.game,
      this.players.map((p) => ({ id: p.id, profile: p.profile, bot: p.bot !== null })),
      this.now(),
    );
    this.sendState(this.game, null, []);
    this.update({ error: null, log: [] });
    this.bots.reset();
    this.presence.reset();
    for (const player of this.players) {
      player.idle = false;
      if (!player.isHost && !player.bot && !player.connection) this.presence.startTakeover(player);
    }
    this.refresh();
    this.bots.schedule();
    this.presence.armIdle();
  }

  /** After a game ends, takes everyone back to the waiting room for a new one. */
  backToLobby(): void {
    if (!this.game || this.game.status !== 'finished') return;
    this.game = null;
    for (const player of this.players) {
      this.presence.clearTakeover(player);
      player.idle = false;
    }
    this.presence.armIdle();
    this.update({ game: null, log: [], error: null });
    this.refresh();
  }

  /** Ends the room for everyone and forgets it. */
  leave(): void {
    this.closed = true;
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.bots.cancel();
    this.presence.stop();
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
        this.presence.touch(player);
        const error = this.runAction(player.id, message.action);
        if (error) this.send(connection, { t: 'error', message: error });
        return;
      }
      case 'chat': {
        const chat = this.chat.post(player.id, message.text);
        if (chat) this.publishChat(chat);
        return;
      }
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
        this.presence.touch(player);
        return;
      case 'resync':
        // The guest missed a patch: send the whole state again.
        if (this.game) this.send(connection, { t: 'state', state: publicState(this.game), events: [], v: this.version });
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
      player = newHostPlayer(result.profile);
      this.players.push(player);
    }

    player.connection = connection;
    player.patches = message.patches === true;
    player.voiceId = typeof message.voiceId === 'string' ? message.voiceId : null;
    player.inVoice = false;
    player.profile = this.withFreeColor(player, result.profile);
    this.connectionOwner.set(connection, player.id);
    // Back in time (or after the bot took over): the person plays again right away.
    this.presence.clearTakeover(player);
    player.idle = false;
    player.lastActive = this.now();

    this.send(connection, { t: 'welcome', playerId: player.id, token: player.token });
    this.send(connection, { t: 'chatHistory', messages: this.chat.messages });
    if (this.game) this.send(connection, { t: 'state', state: publicState(this.game), events: [], v: this.version });
    this.refresh();
    this.bots.schedule();
    this.presence.armIdle();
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
    this.presence.startTakeover(player);
    this.refresh();
    this.bots.schedule();
    this.presence.armIdle();
  }

  /** Level of the bot playing for this player, or null if a person plays. Stand-ins play as medium. */
  private botLevelOf(playerId: string): BotLevel | null {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return null;
    if (player.bot) return player.bot;
    return player.substitute || player.idle ? 'medium' : null;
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
    const action = { ...body, playerId } as Action;
    // A fresh dice seed before every action: the dice can't be guessed from the ones already seen.
    const seed = this.entropy();
    let result;
    try {
      result = applyAction(reseed(this.game, seed), action);
    } catch {
      return 'Ação inválida.';
    }
    if (!result.ok) return result.error.message;
    const before = this.game;
    this.game = result.state;
    this.recording?.actions.push({ ...action, reseed: seed });
    this.sendState(result.state, before, result.events);
    this.update({ game: result.state, ...appendLog(this.getView(), result.events) });
    this.persist();
    for (const event of result.events) {
      if (event.type === 'tradeAccepted') this.publishChat(this.chat.system(event.from, describeClosedTrade(result.state, event)));
    }
    this.scheduleBotReactions(result.events);
    this.bots.scheduleAfter(result.events, result.state);
    this.presence.armIdle();
    return null;
  }

  /**
   * Sends a new game state: a patch with only what changed to guests that understand patches,
   * the whole state to the others (and to everyone when there is no previous state).
   */
  private sendState(state: GameState, before: GameState | null, events: GameEvent[]): void {
    this.version += 1;
    const v = this.version;
    // Guests never see the dice generator nor the order of the decks.
    const shown = publicState(state);
    const full: HostMessage = { t: 'state', state: shown, events, v };
    const patch: HostMessage | null = before ? { t: 'patch', ops: diff(publicState(before), shown), events, v } : null;
    for (const player of this.players) {
      if (!player.connection) continue;
      player.connection.send(patch && player.patches ? patch : full);
    }
  }

  private scheduleBotReactions(events: GameEvent[]): void {
    const isBot = (id: string) => this.players.some((p) => p.id === id && p.bot !== null);
    for (const { playerId, emoji } of botReactions(events, isBot, this.random)) {
      setTimeout(() => {
        if (!this.closed) this.postReaction(playerId, emoji);
      }, BOT_REACTION_DELAY_MS);
    }
  }

  private publishChat(message: ReturnType<ChatRoom['system']>): void {
    this.broadcast({ t: 'chat', message });
    this.update({ chat: this.chat.messages });
    this.persist();
  }

  private postReaction(playerId: string, emoji: unknown): void {
    if (!this.game) return;
    const reaction: Reaction | null = this.chat.react(playerId, emoji);
    if (!reaction) return;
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
      takeoverSec: this.presence.takeoverSec,
      idleSec: this.presence.idleSec,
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
    this.update({ lobby, game: this.game, chat: this.chat.messages });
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
      chat: this.chat.messages,
      takeoverSec: this.presence.takeoverSec,
      idleSec: this.presence.idleSec,
      recording: this.recording,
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

/** A 32-bit seed from the browser's cryptographic generator. */
function cryptoSeed(): number {
  return crypto.getRandomValues(new Int32Array(1))[0] ?? 0;
}
