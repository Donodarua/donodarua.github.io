// Bots (REGRAS.md, section 12). Pure: given the state, a bot picks its next action.
// Bots use the same actions as people and every choice is checked with applyAction,
// so a bot can never break a rule.
import { JAIL_TURNS_BEFORE_FINE, MAX_LEVEL } from './config';
import { applyAction } from './engine';
import {
  alivePlayers,
  buildingSaleValue,
  currentPlayer,
  debtsOf,
  getPhase,
  groupSpaces,
  isOwnable,
  liquidationValue,
  mortgageValue,
  penaltyMultiplier,
  unmortgageCost,
} from './helpers';
import type { Action, ActionBody, GameState, OwnableSpace, Player, PlayerId, TradeAssets } from './types';

export type BotLevel = 'easy' | 'medium' | 'hard';
export const BOT_LEVELS: readonly BotLevel[] = ['easy', 'medium', 'hard'];

export interface BotOptions {
  level: BotLevel;
  /** False once the bot has already proposed a trade this turn. Default true. */
  mayProposeTrade?: boolean;
  /** Trades not to propose again for now, as keys from `tradeKey`. */
  skipTrades?: readonly string[];
}

/** Identifies a proposal by target and wanted space, so it is not repeated every turn. */
export function tradeKey(to: PlayerId, space: number): string {
  return `${to}:${space}`;
}

// ---------------------------------------------------------------------------
// Who the game is waiting for
// ---------------------------------------------------------------------------

/** Players whose decision the game is waiting for right now (overtime votes aside). */
export function waitingFor(state: GameState): PlayerId[] {
  switch (getPhase(state)) {
    case 'gameOver':
      return [];
    case 'debt':
      return [...new Set(state.debts.map((d) => d.debtor))];
    case 'auction': {
      const auction = state.auction;
      if (!auction) return [];
      if (auction.closed) return [auction.seller];
      const bidder = auction.bidders[auction.turn];
      return bidder ? [bidder] : [];
    }
    case 'trade':
      return state.trade ? [state.trade.to] : [];
    default:
      return [currentPlayer(state).id];
  }
}

/** Living players who still have to vote on a Hora Extra proposal. */
export function pendingVoters(state: GameState): PlayerId[] {
  const overtime = state.overtime;
  if (state.status !== 'playing' || overtime.status !== 'voting') return [];
  return alivePlayers(state)
    .filter((p) => !overtime.votes.includes(p.id))
    .map((p) => p.id);
}

// ---------------------------------------------------------------------------
// Valuation
// ---------------------------------------------------------------------------

type Owners = (PlayerId | null)[];

function ownersOf(state: GameState): Owners {
  return state.properties.map((p) => p?.owner ?? null);
}

function ownable(state: GameState, index: number): OwnableSpace | null {
  const space = state.ruleset.board.spaces[index];
  return space && isOwnable(space) ? space : null;
}

/**
 * How much a player's properties are worth to them, with bonuses for color groups
 * (complete or one short), several metro stations and both utilities.
 * `owners` may be hypothetical, to value a purchase or a trade.
 */
export function positionValue(state: GameState, owners: Owners, playerId: PlayerId): number {
  let total = 0;
  const groups = new Set<string>();
  let transit = 0;
  let transitCount = 0;
  let utility = 0;
  let utilityCount = 0;

  owners.forEach((owner, index) => {
    if (owner !== playerId) return;
    const space = ownable(state, index);
    const prop = state.properties[index];
    if (!space || !prop) return;
    const base = prop.mortgaged ? mortgageValue(space.price) : space.price;
    if (space.kind === 'property') {
      groups.add(space.group);
      total += prop.level * space.buildCost;
    } else if (space.kind === 'transit') {
      transit += base;
      transitCount += 1;
    } else {
      utility += base;
      utilityCount += 1;
    }
  });

  for (const group of groups) {
    const spaces = groupSpaces(state, group);
    const mine = spaces.filter((i) => owners[i] === playerId);
    const sum = mine.reduce((acc, i) => {
      const space = ownable(state, i);
      const prop = state.properties[i];
      if (!space || !prop) return acc;
      return acc + (prop.mortgaged ? mortgageValue(space.price) : space.price);
    }, 0);
    const factor = mine.length === spaces.length ? 2 : spaces.length > 1 && mine.length === spaces.length - 1 ? 1.3 : 1;
    total += sum * factor;
  }
  total += transit * (1 + 0.25 * Math.max(0, transitCount - 1));
  total += utility * (utilityCount >= 2 ? 1.3 : 1);
  return Math.round(total);
}

/** What owning `space` (instead of nobody owning it) is worth to `playerId`. */
function marginalValue(state: GameState, playerId: PlayerId, space: number): number {
  const without = ownersOf(state);
  without[space] = null;
  const withIt = [...without];
  withIt[space] = playerId;
  return positionValue(state, withIt, playerId) - positionValue(state, without, playerId);
}

/** Most any single opponent would gain from `space` (used to block them). */
function bestOpponentGain(state: GameState, me: PlayerId, space: number): number {
  let best = 0;
  for (const player of alivePlayers(state)) {
    if (player.id === me) continue;
    best = Math.max(best, marginalValue(state, player.id, space) - (ownable(state, space)?.price ?? 0));
  }
  return best;
}

function completesGroup(state: GameState, playerId: PlayerId, space: number): boolean {
  const target = ownable(state, space);
  if (!target || target.kind !== 'property') return false;
  return groupSpaces(state, target.group).every((i) => i === space || state.properties[i]?.owner === playerId);
}

/** Highest rent an opponent could charge right now. */
function worstRent(state: GameState, me: PlayerId): number {
  let worst = 0;
  state.properties.forEach((prop, index) => {
    if (!prop || prop.owner === null || prop.owner === me || prop.mortgaged) return;
    const space = ownable(state, index);
    if (!space) return;
    let rent = 0;
    if (space.kind === 'property') {
      const base = space.rents[prop.level] ?? 0;
      rent = prop.level === 0 && completesGroup(state, prop.owner, index) ? base * 2 : base;
    } else if (space.kind === 'transit') {
      const count = state.properties.filter(
        (p, i) => p?.owner === prop.owner && ownable(state, i)?.kind === 'transit',
      ).length;
      rent = state.ruleset.board.transitRents[count - 1] ?? 0;
    } else {
      rent = 10 * 12;
    }
    worst = Math.max(worst, rent);
  });
  return worst * penaltyMultiplier(state);
}

/** Cash the bot tries to keep in hand. */
function reserve(state: GameState, me: PlayerId, level: BotLevel): number {
  const start = state.config.startingMoney;
  switch (level) {
    case 'easy':
      return 0;
    case 'medium':
      return Math.round(start * 0.1);
    case 'hard':
      return Math.max(Math.round(start * 0.1), Math.min(Math.round(start * 0.3), worstRent(state, me)));
  }
}

// ---------------------------------------------------------------------------
// Decision
// ---------------------------------------------------------------------------

/**
 * The next action for `botId`, or null if the game is not waiting for this player.
 * The returned action is always accepted by applyAction.
 */
export function decideBotAction(state: GameState, botId: PlayerId, options: BotOptions): ActionBody | null {
  if (state.status !== 'playing') return null;
  const me = state.players.find((p) => p.id === botId);
  if (!me || me.bankrupt) return null;

  const candidates: ActionBody[] = [];
  if (pendingVoters(state).includes(botId)) candidates.push({ type: 'voteOvertime', accept: true });
  if (waitingFor(state).includes(botId)) candidates.push(...plan(state, me, options), ...fallbacks(state, me));

  for (const candidate of candidates) {
    if (isValid(state, botId, candidate)) return candidate;
  }
  return null;
}

function isValid(state: GameState, playerId: PlayerId, body: ActionBody): boolean {
  try {
    return applyAction(state, { ...body, playerId } as Action, { dice: () => [1, 2] }).ok;
  } catch {
    return false;
  }
}

function plan(state: GameState, me: Player, options: BotOptions): ActionBody[] {
  switch (getPhase(state)) {
    case 'debt':
      return planDebt(state, me);
    case 'auction':
      return planAuction(state, me, options.level);
    case 'trade':
      return planTradeAnswer(state, me, options.level);
    case 'buyDecision':
      return [planBuy(state, me, options.level)];
    case 'awaitingRoll':
    case 'awaitingEndTurn':
      return planTurn(state, me, options);
    default:
      return [];
  }
}

/** Safe choices if nothing better is valid. */
function fallbacks(state: GameState, me: Player): ActionBody[] {
  switch (getPhase(state)) {
    case 'debt':
      return [{ type: 'payDebt' }, { type: 'declareBankruptcy' }, ...raiseMoney(state, me, Infinity)];
    case 'auction':
      return [{ type: 'decideAuction', accept: true }, { type: 'passBid' }];
    case 'trade':
      return [{ type: 'rejectTrade' }];
    case 'buyDecision':
      return [{ type: 'declineBuy' }, { type: 'buy' }];
    default:
      return [{ type: 'roll' }, { type: 'endTurn' }];
  }
}

// --- Debts ------------------------------------------------------------------

function planDebt(state: GameState, me: Player): ActionBody[] {
  const owed = debtsOf(state, me.id);
  if (owed === 0) return [];
  if (me.cash >= owed) return [{ type: 'payDebt' }];
  if (liquidationValue(state, me.id) < owed) return [{ type: 'declareBankruptcy' }];
  return raiseMoney(state, me, owed);
}

/**
 * One step towards having `target` in cash. Mortgages first (keeps the properties) when that
 * is enough; otherwise sells to the bank at full price, least useful properties first.
 */
function raiseMoney(state: GameState, me: Player, target: number): ActionBody[] {
  const owned = ownedBy(state, me.id);
  const freeOfBuildings = (i: number) => !groupHasLevels(state, i);
  const leastUseful = (a: number, b: number) => keepScore(state, me.id, a) - keepScore(state, me.id, b);

  const buildingCash = owned.reduce((sum, i) => {
    const space = ownable(state, i);
    const prop = state.properties[i];
    return space?.kind === 'property' && prop ? sum + prop.level * buildingSaleValue(space.buildCost) : sum;
  }, 0);
  const mortgageCash = owned.reduce((sum, i) => {
    const space = ownable(state, i);
    const prop = state.properties[i];
    return space && prop && !prop.mortgaged ? sum + mortgageValue(space.price) : sum;
  }, 0);

  const actions: ActionBody[] = [];
  const unmortgagedFree = owned.filter((i) => !state.properties[i]?.mortgaged && freeOfBuildings(i)).sort(leastUseful);
  if (me.cash + buildingCash + mortgageCash >= target) {
    actions.push(...unmortgagedFree.map((space): ActionBody => ({ type: 'mortgage', space })));
  } else {
    actions.push(...unmortgagedFree.map((space): ActionBody => ({ type: 'sellToBank', space })));
  }
  actions.push(...sellBuildingOrder(state, owned).map((space): ActionBody => ({ type: 'sellBuilding', space })));
  const mortgagedFree = owned.filter((i) => state.properties[i]?.mortgaged && freeOfBuildings(i)).sort(leastUseful);
  actions.push(...mortgagedFree.map((space): ActionBody => ({ type: 'sellToBank', space })));
  return actions;
}

/** Properties with buildings, cheapest buildings first, highest level of each group first. */
function sellBuildingOrder(state: GameState, owned: number[]): number[] {
  return owned
    .filter((i) => (state.properties[i]?.level ?? 0) > 0)
    .sort((a, b) => {
      const sa = ownable(state, a);
      const sb = ownable(state, b);
      const costA = sa?.kind === 'property' ? sa.buildCost : 0;
      const costB = sb?.kind === 'property' ? sb.buildCost : 0;
      return costA - costB || (state.properties[b]?.level ?? 0) - (state.properties[a]?.level ?? 0);
    });
}

/** Higher = more worth keeping. */
function keepScore(state: GameState, me: PlayerId, index: number): number {
  const space = ownable(state, index);
  if (!space) return 0;
  const bonus = space.kind === 'property' && completesGroup(state, me, index) ? 100_000 : 0;
  return bonus + space.price;
}

function groupHasLevels(state: GameState, index: number): boolean {
  const space = ownable(state, index);
  if (space?.kind !== 'property') return false;
  return groupSpaces(state, space.group).some((i) => (state.properties[i]?.level ?? 0) > 0);
}

function ownedBy(state: GameState, id: PlayerId): number[] {
  const result: number[] = [];
  state.properties.forEach((p, i) => {
    if (p?.owner === id) result.push(i);
  });
  return result;
}

// --- Auctions ---------------------------------------------------------------

function planAuction(state: GameState, me: Player, level: BotLevel): ActionBody[] {
  const auction = state.auction;
  if (!auction) return [];
  // A bot never starts an auction, so a closed one is a substitute finishing what a person
  // began: the person chose the minimum, so the best bid is taken.
  if (auction.closed) return auction.seller === me.id ? [{ type: 'decideAuction', accept: true }] : [];
  if (auction.bidders[auction.turn] !== me.id) return [];

  const limit = Math.min(maxBid(state, me, auction.space, level), me.cash);
  const price = ownable(state, auction.space)?.price ?? 0;
  const step = Math.max(10, Math.round(price / 200) * 10);
  const next = Math.max(auction.minBid, auction.highBid + step);
  if (next <= limit) return [{ type: 'bid', amount: next }];
  return [{ type: 'passBid' }];
}

function maxBid(state: GameState, me: Player, space: number, level: BotLevel): number {
  const price = ownable(state, space)?.price ?? 0;
  const value = marginalValue(state, me.id, space);
  switch (level) {
    case 'easy':
      return price;
    case 'medium':
      return Math.min(value, me.cash - reserve(state, me.id, level));
    case 'hard':
      return Math.min(Math.round(value * 1.1 + bestOpponentGain(state, me.id, space) * 0.5), me.cash - reserve(state, me.id, level));
  }
}

// --- Trades -----------------------------------------------------------------

function planTradeAnswer(state: GameState, me: Player, level: BotLevel): ActionBody[] {
  const trade = state.trade;
  if (!trade || trade.to !== me.id) return [];
  // Easy bots never trade (REGRAS.md 12).
  if (level === 'easy') return [{ type: 'rejectTrade' }];
  if (trade.debtRelief !== undefined) {
    // Debt deal: forgiving part of the debt costs the bot that money, like paying it.
    const forgiven: TradeAssets = { money: trade.debtRelief, properties: [], jailFreeCards: 0 };
    const gain = tradeGain(state, me.id, trade.from, trade.give, forgiven, level);
    const needed = level === 'medium' ? Math.max(200, trade.debtRelief * 0.15) : Math.max(50, trade.debtRelief * 0.05);
    return [{ type: gain >= needed ? 'acceptTrade' : 'rejectTrade' }];
  }
  // The bot gets `trade.give` and hands over `trade.receive`.
  const gain = tradeGain(state, me.id, trade.from, trade.give, trade.receive, level);
  const handed = assetsWorth(state, trade.receive);
  const needed = level === 'medium' ? Math.max(200, handed * 0.15) : Math.max(50, handed * 0.05);
  const cashAfter = me.cash + trade.give.money - trade.receive.money;
  const keepsReserve = cashAfter >= reserve(state, me.id, level) / 2;
  return [{ type: gain >= needed && keepsReserve ? 'acceptTrade' : 'rejectTrade' }];
}

function assetsWorth(state: GameState, assets: TradeAssets): number {
  return (
    assets.money +
    assets.jailFreeCards * JAIL_CARD_VALUE +
    assets.properties.reduce((sum, i) => sum + (ownable(state, i)?.price ?? 0), 0)
  );
}

const JAIL_CARD_VALUE = 250;

/**
 * Net gain for `me` when receiving `get` from `other` and handing over `give`,
 * minus part of what the other player gains (a monopoly for them is a threat).
 */
export function tradeGain(
  state: GameState,
  me: PlayerId,
  other: PlayerId,
  get: TradeAssets,
  give: TradeAssets,
  level: BotLevel,
): number {
  const before = ownersOf(state);
  const after = [...before];
  for (const i of get.properties) after[i] = me;
  for (const i of give.properties) after[i] = other;

  const mine = positionValue(state, after, me) - positionValue(state, before, me);
  const theirs = positionValue(state, after, other) - positionValue(state, before, other);
  const money = get.money - give.money + (get.jailFreeCards - give.jailFreeCards) * JAIL_CARD_VALUE;
  const theirMoney = -money;
  const threat = level === 'hard' ? 0.8 : 0.5;
  return mine + money - threat * Math.max(0, theirs + theirMoney);
}

/** Hard bots try to buy the one property missing from a color group. */
function planTradeProposal(state: GameState, me: Player, options: BotOptions): ActionBody[] {
  if (options.level !== 'hard' || options.mayProposeTrade === false) return [];
  const skip = new Set(options.skipTrades ?? []);
  const spare = me.cash - reserve(state, me.id, options.level);
  const proposals: { body: ActionBody; score: number }[] = [];

  const groups = new Set<string>();
  for (const space of state.ruleset.board.spaces) if (space.kind === 'property') groups.add(space.group);
  for (const group of groups) {
    const spaces = groupSpaces(state, group);
    const missing = spaces.filter((i) => state.properties[i]?.owner !== me.id);
    if (spaces.length < 2 || missing.length !== 1) continue;
    const target = missing[0] as number;
    const prop = state.properties[target];
    const owner = prop?.owner;
    if (!prop || !owner || prop.mortgaged || owner === me.id) continue;
    if (skip.has(tradeKey(owner, target))) continue;
    const price = ownable(state, target)?.price ?? 0;
    const offer = Math.ceil((price * 1.6) / 10) * 10;
    if (offer > spare) continue;
    proposals.push({
      score: marginalValue(state, me.id, target) - offer,
      body: {
        type: 'proposeTrade',
        to: owner,
        give: { money: offer, properties: [], jailFreeCards: 0 },
        receive: { money: 0, properties: [target], jailFreeCards: 0 },
      },
    });
  }
  return proposals.sort((a, b) => b.score - a.score).map((p) => p.body);
}

// --- Own turn ---------------------------------------------------------------

function planBuy(state: GameState, me: Player, level: BotLevel): ActionBody {
  const space = state.pendingBuy;
  const target = space === null ? null : ownable(state, space);
  if (space === null || !target || me.cash < target.price) return { type: 'declineBuy' };
  const left = me.cash - target.price;
  const keep = reserve(state, me.id, level);
  switch (level) {
    case 'easy':
      return { type: 'buy' };
    case 'medium':
      return left >= keep || completesGroup(state, me.id, space) ? { type: 'buy' } : { type: 'declineBuy' };
    case 'hard': {
      const strategic =
        completesGroup(state, me.id, space) || bestOpponentGain(state, me.id, space) > 0 || target.kind === 'transit';
      return left >= keep / 2 || strategic ? { type: 'buy' } : { type: 'declineBuy' };
    }
  }
}

function planTurn(state: GameState, me: Player, options: BotOptions): ActionBody[] {
  const actions: ActionBody[] = [];
  const phase = getPhase(state);
  if (phase === 'awaitingRoll' && me.inJail) actions.push(...planJail(state, me, options.level));
  actions.push(...planUnmortgage(state, me, options.level));
  actions.push(...planBuild(state, me, options.level));
  actions.push(...planTradeProposal(state, me, options));
  actions.push({ type: phase === 'awaitingRoll' ? 'roll' : 'endTurn' });
  return actions;
}

function planJail(state: GameState, me: Player, level: BotLevel): ActionBody[] {
  const fine = state.config.jailFine * penaltyMultiplier(state);
  const unowned = state.properties.filter((p) => p && p.owner === null).length;
  const wantsOut = level !== 'hard' || unowned >= 6;
  if (!wantsOut) return [];
  const actions: ActionBody[] = [];
  if (me.jailFreeCards.length > 0) actions.push({ type: 'useJailCard' });
  const fineAllowed = me.jailAttempts >= JAIL_TURNS_BEFORE_FINE;
  if (fineAllowed && me.cash - fine >= (level === 'easy' ? 0 : reserve(state, me.id, level))) actions.push({ type: 'payJailFine' });
  return actions;
}

function planUnmortgage(state: GameState, me: Player, level: BotLevel): ActionBody[] {
  const keep = level === 'easy' ? Math.round(state.config.startingMoney * 0.2) : reserve(state, me.id, level) * 1.5;
  return ownedBy(state, me.id)
    .filter((i) => state.properties[i]?.mortgaged)
    .filter((i) => me.cash - unmortgageCost(ownable(state, i)?.price ?? 0) >= keep)
    .sort((a, b) => keepScore(state, me.id, b) - keepScore(state, me.id, a))
    .map((space): ActionBody => ({ type: 'unmortgage', space }));
}

function planBuild(state: GameState, me: Player, level: BotLevel): ActionBody[] {
  const keep = level === 'easy' ? Math.round(state.config.startingMoney * 0.05) : reserve(state, me.id, level);
  const options: { space: number; score: number }[] = [];
  for (const index of ownedBy(state, me.id)) {
    const space = ownable(state, index);
    const prop = state.properties[index];
    if (space?.kind !== 'property' || !prop || prop.level >= MAX_LEVEL) continue;
    if (!completesGroup(state, me.id, index)) continue;
    const group = groupSpaces(state, space.group).map((i) => state.properties[i]);
    if (group.some((p) => p?.mortgaged)) continue;
    if (prop.level > Math.min(...group.map((p) => p?.level ?? 0))) continue;
    if (me.cash - space.buildCost < keep) continue;
    const gain = (space.rents[prop.level + 1] ?? 0) - (space.rents[prop.level] ?? 0);
    // Hard bots build where each Dóla raises the rent the most; the others, on the priciest street.
    const score = level === 'hard' ? gain / space.buildCost : space.price;
    options.push({ space: index, score });
  }
  return options.sort((a, b) => b.score - a.score).map((o): ActionBody => ({ type: 'build', space: o.space }));
}

/** Exposed for tests: what a bot thinks a property is worth to it. */
export function botValueOf(state: GameState, playerId: PlayerId, space: number): number {
  return marginalValue(state, playerId, space);
}

/** Exposed for tests. */
export function botReserve(state: GameState, playerId: PlayerId, level: BotLevel): number {
  return reserve(state, playerId, level);
}
