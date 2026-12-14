import { emptyChronicle } from './chronicle';
import { DEFAULT_CONFIG, MAX_PLAYERS, MIN_PLAYERS, validateConfig } from './config';
import { CLASSIC_RULESET } from './data';
import { deepClone, isOwnable } from './helpers';
import { shuffle } from './rng';
import type { GameConfig, GameState, Ruleset } from './types';

export interface NewPlayer {
  id: string;
  name: string;
  isBot: boolean;
}

export interface CreateGameOptions {
  players: NewPlayer[];
  /** Same seed + same actions = same game. */
  seed: number;
  /** Unique game id. Defaults to one derived from the seed. */
  id?: string;
  config?: GameConfig;
  ruleset?: Ruleset;
}

export function createGame(options: CreateGameOptions): GameState {
  const config = deepClone(options.config ?? DEFAULT_CONFIG);
  validateConfig(config);
  const ruleset = deepClone(options.ruleset ?? CLASSIC_RULESET);

  const { players } = options;
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new Error(`A game needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players`);
  }
  if (new Set(players.map((p) => p.id)).size !== players.length) {
    throw new Error('Player ids must be unique');
  }

  const rng = { rngState: options.seed | 0 };
  const decks = {
    luck: shuffle(
      rng,
      ruleset.decks.luck.map((c) => c.id),
    ),
    setback: shuffle(
      rng,
      ruleset.decks.setback.map((c) => c.id),
    ),
  };

  const state: GameState = {
    gameId: options.id ?? `seed-${options.seed}`,
    ruleset,
    config,
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      cash: config.startingMoney,
      position: 0,
      inJail: false,
      jailAttempts: 0,
      jailFreeCards: [],
      bankrupt: false,
    })),
    properties: ruleset.board.spaces.map((space) => (isOwnable(space) ? { owner: null, level: 0, mortgaged: false } : null)),
    decks,
    rngState: rng.rngState,
    currentPlayer: 0,
    round: 1,
    turn: { hasRolled: false, canRollAgain: false, doublesInRow: 0, lastDiceTotal: 0 },
    pendingBuy: null,
    auction: null,
    auctionsHeld: 0,
    debts: [],
    trade: null,
    overtime: { status: 'off' },
    freeParkingPot: 0,
    status: 'playing',
    winners: [],
    endReason: null,
  };
  state.chronicle = emptyChronicle(state);
  return state;
}
