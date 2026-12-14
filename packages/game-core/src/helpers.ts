// Read-only queries over the game state, plus the shared error type and action context.
import type {
  GameEvent,
  GameState,
  OwnableSpace,
  Phase,
  Player,
  PlayerId,
  PropertyState,
  Space,
} from './types';

export class RuleError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Mutable working copy of the state plus what the current action produced. */
export interface Ctx {
  state: GameState;
  events: GameEvent[];
  rollDice: () => [number, number];
}

export function emit(ctx: Ctx, event: GameEvent): void {
  ctx.events.push(event);
}

export function boardSize(state: GameState): number {
  return state.ruleset.board.spaces.length;
}

export function getSpace(state: GameState, index: number): Space {
  const space = state.ruleset.board.spaces[index];
  if (!space) throw new RuleError('INVALID_SPACE', 'Casa inválida.');
  return space;
}

export function isOwnable(space: Space): space is OwnableSpace {
  return space.kind === 'property' || space.kind === 'transit' || space.kind === 'utility';
}

export function getOwnable(state: GameState, index: number): OwnableSpace {
  const space = getSpace(state, index);
  if (!isOwnable(space)) throw new RuleError('NOT_OWNABLE', 'Essa casa não pode ter dono.');
  return space;
}

export function getProp(state: GameState, index: number): PropertyState {
  const prop = state.properties[index];
  if (!prop) throw new RuleError('NOT_OWNABLE', 'Essa casa não pode ter dono.');
  return prop;
}

export function findPlayer(state: GameState, id: PlayerId): Player {
  const player = state.players.find((p) => p.id === id);
  if (!player) throw new RuleError('UNKNOWN_PLAYER', 'Jogador desconhecido.');
  return player;
}

export function currentPlayer(state: GameState): Player {
  const player = state.players[state.currentPlayer];
  if (!player) throw new Error('Current player index out of range');
  return player;
}

export function alivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function jailIndex(state: GameState): number {
  const index = state.ruleset.board.spaces.findIndex((s) => s.kind === 'jail');
  if (index < 0) throw new Error('Board has no jail space');
  return index;
}

/** Board indexes of every property in a color group. */
export function groupSpaces(state: GameState, group: string): number[] {
  const result: number[] = [];
  state.ruleset.board.spaces.forEach((space, index) => {
    if (space.kind === 'property' && space.group === group) result.push(index);
  });
  return result;
}

export function ownsWholeGroup(state: GameState, owner: PlayerId, group: string): boolean {
  return groupSpaces(state, group).every((i) => getProp(state, i).owner === owner);
}

/** True if any property in the same color group has buildings. Non-properties: false. */
export function groupHasBuildings(state: GameState, index: number): boolean {
  const space = getSpace(state, index);
  if (space.kind !== 'property') return false;
  return groupSpaces(state, space.group).some((i) => getProp(state, i).level > 0);
}

export function ownedSpaces(state: GameState, owner: PlayerId): number[] {
  const result: number[] = [];
  state.properties.forEach((prop, index) => {
    if (prop?.owner === owner) result.push(index);
  });
  return result;
}

export function countOwnedOfKind(state: GameState, owner: PlayerId, kind: 'transit' | 'utility'): number {
  return ownedSpaces(state, owner).filter((i) => getSpace(state, i).kind === kind).length;
}

export function mortgageValue(price: number): number {
  return Math.floor(price / 2);
}

/** 20% of the mortgage value. */
export function mortgageInterest(price: number): number {
  return Math.ceil(mortgageValue(price) / 5);
}

export function unmortgageCost(price: number): number {
  return mortgageValue(price) + mortgageInterest(price);
}

/** Rent paid to the bank by who lands on an unowned space and does not buy it: 5% of the price. */
export function baseRent(price: number): number {
  return Math.ceil(price / 20);
}

/** What the bank pays for a property: its price, or 25% of it if mortgaged. */
export function bankSaleValue(price: number, mortgaged: boolean): number {
  return mortgaged ? Math.floor(price / 4) : price;
}

export function buildingSaleValue(buildCost: number): number {
  return Math.floor(buildCost / 2);
}

/** Multiplier applied to losses (rent, taxes, fines...). 2x during Hora Extra by default. */
export function penaltyMultiplier(state: GameState): number {
  return state.overtime.status === 'active' ? state.config.overtime.multiplier : 1;
}

/** Cash + list price of properties (half if mortgaged) + cost of buildings. */
export function netWorth(state: GameState, id: PlayerId): number {
  const player = findPlayer(state, id);
  if (player.bankrupt) return 0;
  let total = player.cash;
  for (const index of ownedSpaces(state, id)) {
    const space = getOwnable(state, index);
    const prop = getProp(state, index);
    total += prop.mortgaged ? mortgageValue(space.price) : space.price;
    if (space.kind === 'property') total += prop.level * space.buildCost;
  }
  return total;
}

/** Most cash a player could raise by selling every building and every property to the bank. */
export function liquidationValue(state: GameState, id: PlayerId): number {
  const player = findPlayer(state, id);
  let total = player.cash;
  for (const index of ownedSpaces(state, id)) {
    const space = getOwnable(state, index);
    const prop = getProp(state, index);
    if (space.kind === 'property') total += prop.level * buildingSaleValue(space.buildCost);
    total += bankSaleValue(space.price, prop.mortgaged);
  }
  return total;
}

export function debtsOf(state: GameState, id: PlayerId): number {
  return state.debts.filter((d) => d.debtor === id).reduce((sum, d) => sum + d.amount, 0);
}

/** What kind of decision the game is waiting for. */
export function getPhase(state: GameState): Phase {
  if (state.status === 'finished') return 'gameOver';
  // An auction or a trade can only start while debts are pending when the debtor uses it to
  // raise money (REGRAS.md 11.1), so they come first: the debt waits for them.
  if (state.auction) return 'auction';
  if (state.trade) return 'trade';
  if (state.debts.length > 0) return 'debt';
  if (state.pendingCard) return 'cardChoice';
  if (state.pendingBuy !== null) return 'buyDecision';
  if (!state.turn.hasRolled || state.turn.canRollAgain) return 'awaitingRoll';
  return 'awaitingEndTurn';
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
