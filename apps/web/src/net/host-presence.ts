// Who is really playing: the stand-in bot for people who dropped (REGRAS.md 12.1) and the
// bot for people who stopped playing (REGRAS.md 12.2).
import { waitingFor, type GameState } from '@dono-da-rua/game-core';
import type { HostPlayer } from './host-player';
import { DEFAULT_IDLE_SEC, DEFAULT_TAKEOVER_SEC } from './protocol';

export interface PresenceDeps {
  now: () => number;
  game: () => GameState | null;
  players: () => readonly HostPlayer[];
  closed: () => boolean;
  /** Someone's status changed: refresh the lobby and let bots act. */
  changed: () => void;
}

export class Presence {
  takeoverSec: number | null = DEFAULT_TAKEOVER_SEC;
  idleSec: number | null = DEFAULT_IDLE_SEC;
  private readonly takeoverTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  /** When the game started waiting for each person it waits for now. */
  private readonly waitingSince = new Map<string, number>();

  constructor(private readonly deps: PresenceDeps) {}

  /** A person dropped during a game: after takeoverSec a bot plays for them. */
  startTakeover(player: HostPlayer): void {
    this.clearTakeover(player);
    const game = this.deps.game();
    const inGame = game?.status === 'playing' && game.players.some((p) => p.id === player.id && !p.bankrupt);
    if (!inGame || this.takeoverSec === null || player.bot || player.isHost) return;
    player.takeoverAt = this.deps.now() + this.takeoverSec * 1000;
    const timer = setTimeout(() => {
      this.takeoverTimers.delete(player.id);
      if (player.connection || this.deps.closed()) return;
      player.substitute = true;
      player.takeoverAt = null;
      this.deps.changed();
    }, this.takeoverSec * 1000);
    this.takeoverTimers.set(player.id, timer);
  }

  clearTakeover(player: HostPlayer): void {
    const timer = this.takeoverTimers.get(player.id);
    if (timer) clearTimeout(timer);
    this.takeoverTimers.delete(player.id);
    player.substitute = false;
    player.takeoverAt = null;
  }

  /** The person acted or touched the screen: an idle bot hands control back (REGRAS.md 12.2). */
  touch(player: HostPlayer): void {
    player.lastActive = this.deps.now();
    if (player.idle) {
      player.idle = false;
      this.deps.changed();
    }
    this.armIdle();
  }

  /**
   * Idle takeover (REGRAS.md 12.2): a connected person the game has been waiting for longer
   * than idleSec, without touching the screen, is played by a bot until they come back.
   */
  armIdle(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const game = this.deps.game();
    if (!game || game.status !== 'playing' || this.deps.closed() || this.idleSec === null) {
      this.waitingSince.clear();
      return;
    }
    const now = this.deps.now();
    const waiting = new Set(waitingFor(game));
    for (const id of [...this.waitingSince.keys()]) if (!waiting.has(id)) this.waitingSince.delete(id);
    for (const id of waiting) if (!this.waitingSince.has(id)) this.waitingSince.set(id, now);

    const limit = this.idleSec * 1000;
    let next = Infinity;
    for (const player of this.deps.players()) {
      const since = this.waitingSince.get(player.id);
      const watched = !player.bot && !player.substitute && !player.idle && (player.isHost || player.connection !== null);
      if (since === undefined || !watched) continue;
      const deadline = Math.max(since, player.lastActive) + limit;
      if (deadline <= now) {
        player.idle = true;
        this.deps.changed();
      } else {
        next = Math.min(next, deadline);
      }
    }
    if (next < Infinity) this.idleTimer = setTimeout(() => this.armIdle(), next - now);
  }

  /** A new game: nobody has been waited for yet. */
  reset(): void {
    this.waitingSince.clear();
  }

  stop(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    for (const timer of this.takeoverTimers.values()) clearTimeout(timer);
    this.takeoverTimers.clear();
  }
}
