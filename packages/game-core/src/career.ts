// A player's career across games: statistics and achievements. Pure functions.
// Each device keeps its own player's record and feeds it the states and events it receives.
import { groupSpaces, netWorth, ownedSpaces, ownsWholeGroup } from './helpers';
import type { GameEvent, GameState, PlayerId } from './types';

export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface CareerStats {
  gamesPlayed: number;
  wins: number;
  winStreak: number;
  bestWinStreak: number;
  bankruptcies: number;
  propertiesBought: number;
  auctionsWon: number;
  housesBuilt: number;
  hotelsBuilt: number;
  tradesDone: number;
  rentReceived: number;
  rentPaid: number;
  biggestRent: number;
  jailVisits: number;
  doubles: number;
  cardsDrawn: number;
  passedStart: number;
  playersBankrupted: number;
  overtimeGames: number;
  bestNetWorth: number;
}

/** What is tracked only for the game being played now. */
export interface GameTally {
  gameId: string;
  minCash: number;
  overtime: boolean;
  finished: boolean;
}

export interface CareerRecord {
  stats: CareerStats;
  /** Unlocked achievement ids, in the order they were unlocked. */
  achievements: string[];
  game: GameTally | null;
}

export interface AchievementContext {
  stats: CareerStats;
  state: GameState | null;
  me: PlayerId | null;
  game: GameTally | null;
  /** True only right after the game this tally belongs to ended. */
  justFinished: boolean;
  won: boolean;
}

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  rarity: AchievementRarity;
  check: (ctx: AchievementContext) => boolean;
}

export const COMEBACK_CASH = 500;

export const EMPTY_STATS: CareerStats = {
  gamesPlayed: 0,
  wins: 0,
  winStreak: 0,
  bestWinStreak: 0,
  bankruptcies: 0,
  propertiesBought: 0,
  auctionsWon: 0,
  housesBuilt: 0,
  hotelsBuilt: 0,
  tradesDone: 0,
  rentReceived: 0,
  rentPaid: 0,
  biggestRent: 0,
  jailVisits: 0,
  doubles: 0,
  cardsDrawn: 0,
  passedStart: 0,
  playersBankrupted: 0,
  overtimeGames: 0,
  bestNetWorth: 0,
};

export function emptyCareer(): CareerRecord {
  return { stats: { ...EMPTY_STATS }, achievements: [], game: null };
}

// ---------------------------------------------------------------------------
// Snapshot queries used by the "at the same time" achievements.
// ---------------------------------------------------------------------------

function hotelsOwned(state: GameState, me: PlayerId): number {
  return ownedSpaces(state, me).filter((i) => state.properties[i]?.level === 5).length;
}

function fullGroupsOwned(state: GameState, me: PlayerId): number {
  const groups = new Set<string>();
  for (const space of state.ruleset.board.spaces) if (space.kind === 'property') groups.add(space.group);
  return [...groups].filter((g) => groupSpaces(state, g).length > 0 && ownsWholeGroup(state, me, g)).length;
}

function ownsAllOfKind(state: GameState, me: PlayerId, kind: 'transit' | 'utility'): boolean {
  const all = state.ruleset.board.spaces.flatMap((s, i) => (s.kind === kind ? [i] : []));
  return all.length > 0 && all.every((i) => state.properties[i]?.owner === me);
}

const snapshot = (ctx: AchievementContext, test: (state: GameState, me: PlayerId) => boolean) =>
  ctx.state !== null && ctx.me !== null && ctx.state.players.some((p) => p.id === ctx.me) && test(ctx.state, ctx.me);

// ---------------------------------------------------------------------------
// The achievements. Harder ones are rarer, and unlock the most premium profile items.
// ---------------------------------------------------------------------------

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  // Common
  {
    id: 'first-game',
    name: 'Estreia',
    description: 'Termine a sua primeira partida.',
    rarity: 'common',
    check: (c) => c.stats.gamesPlayed >= 1,
  },
  {
    id: 'first-purchase',
    name: 'Primeira escritura',
    description: 'Compre um imóvel.',
    rarity: 'common',
    check: (c) => c.stats.propertiesBought + c.stats.auctionsWon >= 1,
  },
  {
    id: 'first-house',
    name: 'Pedra fundamental',
    description: 'Construa a sua primeira casa.',
    rarity: 'common',
    check: (c) => c.stats.housesBuilt >= 1,
  },
  { id: 'jailbird', name: 'Hóspede do xadrez', description: 'Vá para a prisão.', rarity: 'common', check: (c) => c.stats.jailVisits >= 1 },
  {
    id: 'first-trade',
    name: 'Negócio fechado',
    description: 'Conclua uma negociação.',
    rarity: 'common',
    check: (c) => c.stats.tradesDone >= 1,
  },
  {
    id: 'card-collector',
    name: 'Leitor de cartas',
    description: 'Tire 25 cartas de Sorte ou Revés.',
    rarity: 'common',
    check: (c) => c.stats.cardsDrawn >= 25,
  },
  // Rare
  {
    id: 'full-group',
    name: 'Quarteirão completo',
    description: 'Tenha todas as ruas de uma cor.',
    rarity: 'rare',
    check: (c) => snapshot(c, (s, me) => fullGroupsOwned(s, me) >= 1),
  },
  { id: 'first-hotel', name: 'Cinco estrelas', description: 'Construa um hotel.', rarity: 'rare', check: (c) => c.stats.hotelsBuilt >= 1 },
  { id: 'auction-won', name: 'Martelo batido', description: 'Vença um leilão.', rarity: 'rare', check: (c) => c.stats.auctionsWon >= 1 },
  {
    id: 'big-rent',
    name: 'Cobrador',
    description: 'Receba um aluguel de D$ 1.000 ou mais de uma vez só.',
    rarity: 'rare',
    check: (c) => c.stats.biggestRent >= 1_000,
  },
  {
    id: 'metro-line',
    name: 'Rei do metrô',
    description: 'Tenha as 4 estações de metrô ao mesmo tempo.',
    rarity: 'rare',
    check: (c) => snapshot(c, (s, me) => ownsAllOfKind(s, me, 'transit')),
  },
  { id: 'five-games', name: 'Freguês', description: 'Termine 5 partidas.', rarity: 'rare', check: (c) => c.stats.gamesPlayed >= 5 },
  // Epic
  { id: 'first-win', name: 'Primeira vitória', description: 'Vença uma partida.', rarity: 'epic', check: (c) => c.stats.wins >= 1 },
  {
    id: 'overtime-survivor',
    name: 'Sobrevivente',
    description: 'Chegue ao fim de uma Hora Extra sem falir.',
    rarity: 'epic',
    check: (c) =>
      c.justFinished &&
      c.game?.overtime === true &&
      snapshot(c, (s, me) => s.endReason === 'overtime' && !s.players.find((p) => p.id === me)?.bankrupt),
  },
  {
    id: 'hotel-chain',
    name: 'Rede hoteleira',
    description: 'Tenha 3 hotéis ao mesmo tempo.',
    rarity: 'epic',
    check: (c) => snapshot(c, (s, me) => hotelsOwned(s, me) >= 3),
  },
  {
    id: 'rentier',
    name: 'Rentista',
    description: 'Receba D$ 50.000 de aluguel somando todas as partidas.',
    rarity: 'epic',
    check: (c) => c.stats.rentReceived >= 50_000,
  },
  { id: 'eviction', name: 'Despejo', description: 'Leve alguém à falência.', rarity: 'epic', check: (c) => c.stats.playersBankrupted >= 1 },
  // Legendary
  { id: 'ten-wins', name: 'Dono da Rua', description: 'Vença 10 partidas.', rarity: 'legendary', check: (c) => c.stats.wins >= 10 },
  {
    id: 'comeback-win',
    name: 'Volta por cima',
    description: `Vença uma partida depois de ficar com menos de D$ ${COMEBACK_CASH} no bolso.`,
    rarity: 'legendary',
    check: (c) => c.justFinished && c.won && (c.game?.minCash ?? Infinity) < COMEBACK_CASH,
  },
  {
    id: 'win-streak',
    name: 'Imbatível',
    description: 'Vença 3 partidas seguidas.',
    rarity: 'legendary',
    check: (c) => c.stats.bestWinStreak >= 3,
  },
  {
    id: 'monopolist',
    name: 'Monopolista',
    description: 'Tenha 3 grupos de cor completos ao mesmo tempo.',
    rarity: 'legendary',
    check: (c) => snapshot(c, (s, me) => fullGroupsOwned(s, me) >= 3),
  },
];

export function findAchievement(id: string): AchievementDefinition | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

// ---------------------------------------------------------------------------
// Feeding the record.
// ---------------------------------------------------------------------------

function countEvent(stats: CareerStats, game: GameTally, event: GameEvent, me: PlayerId): void {
  switch (event.type) {
    case 'diceRolled':
      if (event.playerId === me && event.dice[0] === event.dice[1]) stats.doubles++;
      return;
    case 'passedStart':
      if (event.playerId === me) stats.passedStart++;
      return;
    case 'wentToJail':
      if (event.playerId === me) stats.jailVisits++;
      return;
    case 'paid':
      if (event.reason !== 'rent') return;
      if (event.from === me) stats.rentPaid += event.amount;
      if (event.to === me) {
        stats.rentReceived += event.amount;
        stats.biggestRent = Math.max(stats.biggestRent, event.amount);
      }
      return;
    case 'cardDrawn':
      if (event.playerId === me) stats.cardsDrawn++;
      return;
    case 'propertyBought':
      if (event.playerId === me) stats.propertiesBought++;
      return;
    case 'auctionEnded':
      if (event.winner === me) stats.auctionsWon++;
      return;
    case 'built':
      if (event.playerId !== me) return;
      if (event.level === 5) stats.hotelsBuilt++;
      else stats.housesBuilt++;
      return;
    case 'tradeAccepted':
      if (event.from === me || event.to === me) stats.tradesDone++;
      return;
    case 'bankrupt':
      if (event.playerId === me) stats.bankruptcies++;
      else if (event.creditor === me) stats.playersBankrupted++;
      return;
    case 'overtimeStarted':
      game.overtime = true;
      return;
    default:
      return;
  }
}

export interface ObserveResult {
  record: CareerRecord;
  /** Achievements unlocked by this observation, in definition order. */
  unlocked: string[];
}

/**
 * Feeds one state update (the new state plus the events that produced it) into `me`'s record.
 * Events from a game already finished in this record are ignored, so a game counts only once.
 */
export function observeGame(record: CareerRecord, state: GameState, events: readonly GameEvent[], me: PlayerId): ObserveResult {
  const self = state.players.find((p) => p.id === me);
  if (!self) return { record, unlocked: [] };

  const stats: CareerStats = { ...record.stats };
  let game: GameTally =
    record.game?.gameId === state.gameId
      ? { ...record.game }
      : { gameId: state.gameId, minCash: self.cash, overtime: false, finished: false };
  if (game.finished) return { record, unlocked: [] };

  for (const event of events) countEvent(stats, game, event, me);
  if (state.overtime.status === 'active') game.overtime = true;
  if (!self.bankrupt) {
    game.minCash = Math.min(game.minCash, self.cash);
    stats.bestNetWorth = Math.max(stats.bestNetWorth, netWorth(state, me));
  }

  let justFinished = false;
  let won = false;
  if (state.status === 'finished') {
    justFinished = true;
    won = state.winners.includes(me);
    stats.gamesPlayed++;
    if (game.overtime) stats.overtimeGames++;
    if (won) {
      stats.wins++;
      stats.winStreak++;
      stats.bestWinStreak = Math.max(stats.bestWinStreak, stats.winStreak);
    } else {
      stats.winStreak = 0;
    }
    game = { ...game, finished: true };
  }

  const ctx: AchievementContext = { stats, state, me, game, justFinished, won };
  const unlocked = ACHIEVEMENTS.filter((a) => !record.achievements.includes(a.id) && a.check(ctx)).map((a) => a.id);
  return { record: { stats, achievements: [...record.achievements, ...unlocked], game }, unlocked };
}

// ---------------------------------------------------------------------------
// Untrusted input (imported profiles).
// ---------------------------------------------------------------------------

/** Checks and normalizes a record read from storage or an imported code. */
export function normalizeCareer(input: unknown): CareerRecord {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const rawStats = (typeof raw['stats'] === 'object' && raw['stats'] !== null ? raw['stats'] : {}) as Record<string, unknown>;
  const stats = { ...EMPTY_STATS };
  for (const key of Object.keys(EMPTY_STATS) as (keyof CareerStats)[]) {
    const value = rawStats[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) stats[key] = Math.floor(value);
  }
  const known = new Set(ACHIEVEMENTS.map((a) => a.id));
  const achievements = Array.isArray(raw['achievements'])
    ? [...new Set(raw['achievements'].filter((id): id is string => typeof id === 'string' && known.has(id)))]
    : [];
  const g = raw['game'] as Record<string, unknown> | null | undefined;
  const game: GameTally | null =
    g && typeof g['gameId'] === 'string' && typeof g['minCash'] === 'number'
      ? { gameId: g['gameId'], minCash: g['minCash'], overtime: g['overtime'] === true, finished: g['finished'] === true }
      : null;
  return { stats, achievements, game };
}
