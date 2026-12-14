// Runs the bots on the host (REGRAS.md 12): waits a little, asks game-core for a move and plays it.
import {
  decideBotAction,
  jailIndex,
  pendingVoters,
  tradeKey,
  waitingFor,
  type ActionBody,
  type BotLevel,
  type GameEvent,
  type GameState,
} from '@dono-da-rua/game-core';
import { buildSteps, totalMs } from '../game/animation';

/** Pause before a bot acts, on top of the animation of the last action. */
export const BOT_THINK_MS = 900;
/** Rounds before a bot repeats a trade proposal that was not taken. */
const TRADE_RETRY_ROUNDS = 4;

export interface BotDeps {
  game: () => GameState | null;
  closed: () => boolean;
  /** Level of the bot playing for this player, or null if a person plays. */
  levelOf: (playerId: string) => BotLevel | null;
  /** Bots playing for an idle person do not trade. */
  mayTrade: (playerId: string) => boolean;
  random: () => number;
  play: (playerId: string, body: ActionBody) => void;
  delay?: ((events: GameEvent[], state: GameState) => number) | undefined;
}

export class BotDriver {
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Turn ("round:player") in which each bot last proposed a trade. */
  private readonly tradeTurn = new Map<string, string>();
  /** Trade proposals made by bots, by tradeKey, with the round. */
  private readonly proposals = new Map<string, number>();

  constructor(private readonly deps: BotDeps) {}

  /** If the game waits for a bot, lets it act after `delayMs`. Replaces any pending bot move. */
  schedule(delayMs = BOT_THINK_MS): void {
    this.cancel();
    const game = this.deps.game();
    if (!game || game.status !== 'playing' || this.deps.closed()) return;
    const actor = [...waitingFor(game), ...pendingVoters(game)].find((id) => this.deps.levelOf(id) !== null);
    if (!actor) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.run(actor);
    }, delayMs);
  }

  /** Waits for the animation of these events before the next bot move. */
  scheduleAfter(events: GameEvent[], state: GameState): void {
    this.schedule(this.delayFor(events, state));
  }

  reset(): void {
    this.tradeTurn.clear();
    this.proposals.clear();
  }

  cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private run(playerId: string): void {
    const game = this.deps.game();
    const level = this.deps.levelOf(playerId);
    if (!game || !level) return;
    const turnKey = `${game.round}:${game.currentPlayer}`;
    const skipTrades = [...this.proposals].filter(([, round]) => game.round - round < TRADE_RETRY_ROUNDS).map(([key]) => key);
    const body = decideBotAction(game, playerId, {
      level,
      mayProposeTrade: this.tradeTurn.get(playerId) !== turnKey,
      skipTrades,
      random: this.deps.random,
      mayTrade: this.deps.mayTrade(playerId),
    });
    if (!body) return;
    if (body.type === 'proposeTrade') {
      this.tradeTurn.set(playerId, turnKey);
      const wanted = body.receive.properties[0];
      if (wanted !== undefined) this.proposals.set(tradeKey(body.to, wanted), game.round);
    }
    this.deps.play(playerId, body);
  }

  private delayFor(events: GameEvent[], state: GameState): number {
    if (this.deps.delay) return this.deps.delay(events, state);
    const steps = buildSteps(events, {
      boardSize: state.ruleset.board.spaces.length,
      jail: jailIndex(state),
      reducedMotion: false,
    });
    return BOT_THINK_MS + totalMs(steps);
  }
}
