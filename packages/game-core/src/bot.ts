// Bots (REGRAS.md, section 12). Pure: given the state, a bot picks its next action.
// Bots use the same actions as people and every choice is checked with applyAction,
// so a bot can never break a rule.
import { JAIL_TURNS_BEFORE_FINE, MAX_LEVEL } from './config';
import { applyAction } from './engine';
import { rentFor } from './movement';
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
import type { Action, ActionBody, CardEffect, GameState, OwnableSpace, Player, PlayerId, TradeAssets } from './types';

export type BotLevel = 'easy' | 'medium' | 'hard';
export const BOT_LEVELS: readonly BotLevel[] = ['easy', 'medium', 'hard'];

export interface BotOptions {
  level: BotLevel;
  /** False once the bot has already proposed a trade this turn. Default true. */
  mayProposeTrade?: boolean;
  /** Trades not to propose again for now, as keys from `tradeKey`. */
  skipTrades?: readonly string[];
  /**
   * Random numbers in [0, 1), so bots are less predictable: how much they ask, offer and
   * accept varies from one decision to the next. Default: always 0.5, for repeatable tests.
   */
  random?: () => number;
  /**
   * False when the bot only stands in for a person who stopped playing for a moment
   * (REGRAS.md 12.2): it proposes nothing and turns every proposal down, so it never
   * trades their things away.
   */
  mayTrade?: boolean;
}

type Rand = () => number;

/** A number between `min` and `max`, from the bot's random source. */
function between(rand: Rand, min: number, max: number): number {
  return min + (max - min) * rand();
}

function roundUp(value: number, step = 50): number {
  return Math.ceil(value / step) * step;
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
  total += utility * utilityFactor(state, utilityCount);
  return Math.round(total);
}

/** Average total of two dice: what a company charges per landing, on average. */
const AVERAGE_DICE = 7;

/**
 * Companies charge the dice total times a multiplier (REGRAS.md A.4), so they are worth more
 * than their table price when the multiplier is high: the expected rent, compared with the
 * price, raises the value (capped so a company never outweighs a color group).
 */
function utilityFactor(state: GameState, count: number): number {
  if (count === 0) return 1;
  const table = state.ruleset.board.utilityMultipliers;
  const multiplier = table[Math.min(count, table.length) - 1] ?? 0;
  const price = state.ruleset.board.spaces.find((s) => s.kind === 'utility');
  const priceValue = price && 'price' in price ? price.price : 1;
  const expected = (AVERAGE_DICE * multiplier) / priceValue;
  return Math.min(1.8, 1 + expected * 0.3) * (count >= 2 ? 1.15 : 1);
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
      const table = state.ruleset.board.utilityMultipliers;
      const count = state.properties.filter(
        (p, i) => p?.owner === prop.owner && ownable(state, i)?.kind === 'utility',
      ).length;
      rent = AVERAGE_DICE * (table[Math.min(count, table.length) - 1] ?? 0);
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
  const rand = options.random ?? (() => 0.5);
  switch (getPhase(state)) {
    case 'debt':
      return planDebt(state, me);
    case 'auction':
      return planAuction(state, me, options.level, rand);
    case 'trade':
      if (options.mayTrade === false) return [{ type: 'rejectTrade' }];
      return planTradeAnswer(state, me, options.level, rand);
    case 'buyDecision':
      return [planBuy(state, me, options.level, rand)];
    case 'cardChoice':
      return [{ type: 'chooseCard', option: planCardChoice(state, me) }];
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
    case 'cardChoice':
      return [{ type: 'chooseCard', option: 0 }, { type: 'chooseCard', option: 1 }];
    default:
      return [{ type: 'roll' }, { type: 'endTurn' }];
  }
}

// --- Card choices -------------------------------------------------------------

/** Rough value of a card effect for the bot: money now, moving counts as nothing. */
function effectValue(state: GameState, me: Player, effect: CardEffect): number {
  switch (effect.type) {
    case 'receive':
      return effect.amount;
    case 'pay':
      return me.cash >= effect.amount * penaltyMultiplier(state) ? -effect.amount : -Infinity;
    case 'moveBy': {
      // Look where the move lands: jail, a tax or someone else's rent cost money.
      const size = state.ruleset.board.spaces.length;
      const to = (((me.position + effect.steps) % size) + size) % size;
      const space = state.ruleset.board.spaces[to];
      if (!space) return 0;
      if (space.kind === 'goToJail' || space.kind === 'jail') return -state.config.jailFine * 3;
      if (space.kind === 'tax') return -space.amount * penaltyMultiplier(state);
      const prop = state.properties[to];
      if (prop?.owner && prop.owner !== me.id && !prop.mortgaged) {
        return -rentFor(state, to, state.turn.lastDiceTotal) * penaltyMultiplier(state);
      }
      return 0;
    }
    default:
      return 0;
  }
}

/** Picks the option of a choice card worth the most (money now beats moving). */
function planCardChoice(state: GameState, me: Player): 0 | 1 {
  const pending = state.pendingCard;
  const card = pending ? [...state.ruleset.decks.luck, ...state.ruleset.decks.setback].find((c) => c.id === pending.cardId) : undefined;
  if (!card || card.effect.type !== 'choice') return 0;
  const [a, b] = card.effect.options;
  return effectValue(state, me, b.effect) > effectValue(state, me, a.effect) ? 1 : 0;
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

function planAuction(state: GameState, me: Player, level: BotLevel, rand: Rand): ActionBody[] {
  const auction = state.auction;
  if (!auction) return [];
  // A bot never starts an auction, so a closed one is a substitute finishing what a person
  // began: the person chose the minimum, so the best bid is taken.
  if (auction.closed) return auction.seller === me.id ? [{ type: 'decideAuction', accept: true }] : [];
  if (auction.bidders[auction.turn] !== me.id) return [];

  const limit = Math.min(maxBid(state, me, auction.space, level, rand), me.cash);
  const price = ownable(state, auction.space)?.price ?? 0;
  const step = Math.max(10, Math.round(price / 200) * 10);
  const next = Math.max(auction.minBid, auction.highBid + step);
  if (next <= limit) return [{ type: 'bid', amount: next }];
  return [{ type: 'passBid' }];
}

function maxBid(state: GameState, me: Player, space: number, level: BotLevel, rand: Rand): number {
  const price = ownable(state, space)?.price ?? 0;
  const value = marginalValue(state, me.id, space) * between(rand, 0.9, 1.12);
  switch (level) {
    case 'easy':
      return Math.round(price * between(rand, 0.9, 1.1));
    case 'medium':
      return Math.min(Math.round(value), me.cash - reserve(state, me.id, level));
    case 'hard':
      return Math.min(Math.round(value * 1.1 + bestOpponentGain(state, me.id, space) * 0.5), me.cash - reserve(state, me.id, level));
  }
}

// --- Trades -----------------------------------------------------------------

/**
 How much of what the other player gains a bot counts against a trade (a monopoly for them is a
 threat). Varies a little each time, so the same offer is not always answered the same way.
*/
function threatOf(level: BotLevel, rand: Rand): number {
  return level === 'hard' ? between(rand, 0.3, 0.55) : between(rand, 0.2, 0.45);
}

/** Share of what it hands over that a bot wants to gain to say yes; it can be slightly negative. */
function marginOf(level: BotLevel, rand: Rand): number {
  return level === 'hard' ? between(rand, 0, 0.1) : between(rand, -0.03, 0.12);
}

function planTradeAnswer(state: GameState, me: Player, level: BotLevel, rand: Rand): ActionBody[] {
  const trade = state.trade;
  if (!trade || trade.to !== me.id) return [];
  // Easy bots never trade (REGRAS.md 12).
  if (level === 'easy') return [{ type: 'rejectTrade' }];
  const threat = threatOf(level, rand);
  if (trade.debtRelief !== undefined) {
    // Debt deal: forgiving part of the debt costs the bot that money, like paying it.
    const forgiven: TradeAssets = { money: trade.debtRelief, properties: [], jailFreeCards: 0 };
    const gain = tradeGain(state, me.id, trade.from, trade.give, forgiven, level, threat);
    return [{ type: gain >= trade.debtRelief * marginOf(level, rand) ? 'acceptTrade' : 'rejectTrade' }];
  }
  // The bot gets `trade.give` and hands over `trade.receive`.
  const handed = assetsWorth(state, trade.receive);
  const needed = Math.max(handed, 500) * marginOf(level, rand);
  const gain = tradeGain(state, me.id, trade.from, trade.give, trade.receive, level, threat);
  const keep = reserve(state, me.id, level) / 2;
  const cashAfter = me.cash + trade.give.money - trade.receive.money;
  if (gain >= needed && cashAfter >= keep) return [{ type: 'acceptTrade' }];
  // Close, but not enough: often asks for more money instead of just saying no.
  const counter = rand() < 0.7 ? counterOffer(state, me, trade, level, threat, needed, rand) : null;
  return counter ? [counter, { type: 'rejectTrade' }] : [{ type: 'rejectTrade' }];
}

/**
 * The same deal with the money changed so the bot would take it, or null. Bots only haggle
 * with people: two bots countering each other could go on forever.
 */
function counterOffer(
  state: GameState,
  me: Player,
  trade: NonNullable<GameState['trade']>,
  level: BotLevel,
  threat: number,
  needed: number,
  rand: Rand,
): ActionBody | null {
  const proposer = state.players.find((p) => p.id === trade.from);
  if (!proposer || proposer.isBot) return null;
  const handed = assetsWorth(state, trade.receive);
  // Money the bot gets (negative: money it pays).
  let net = trade.give.money - trade.receive.money;
  for (let attempt = 0; attempt < 4; attempt++) {
    const get: TradeAssets = { ...trade.give, money: Math.max(0, net) };
    const give: TradeAssets = { ...trade.receive, money: Math.max(0, -net) };
    const gain = tradeGain(state, me.id, trade.from, get, give, level, threat);
    if (gain >= needed) {
      // Haggles a bit above its own minimum.
      const extra = roundUp(handed * between(rand, 0, 0.08));
      if (get.money > 0) get.money = Math.min(proposer.cash, get.money + extra);
      if (get.money > proposer.cash || me.cash - give.money < reserve(state, me.id, level) / 2) return null;
      if (get.money === trade.give.money && give.money === trade.receive.money) return null;
      return { type: 'counterTrade', give, receive: get };
    }
    net += roundUp(needed - gain);
  }
  return null;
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
  /** Share of the other player's gain counted against the trade. Default by level. */
  threat = level === 'hard' ? 0.45 : 0.35,
): number {
  const before = ownersOf(state);
  const after = [...before];
  for (const i of get.properties) after[i] = me;
  for (const i of give.properties) after[i] = other;

  const mine = positionValue(state, after, me) - positionValue(state, before, me);
  const theirs = positionValue(state, after, other) - positionValue(state, before, other);
  const money = get.money - give.money + (get.jailFreeCards - give.jailFreeCards) * JAIL_CARD_VALUE;
  const theirMoney = -money;
  return mine + money - threat * Math.max(0, theirs + theirMoney);
}

/**
 * Proposals on the bot's own turn (medium and hard). Not every turn: the chance grows with
 * spare cash, so rich bots go shopping. Targets, best first:
 * - the one property missing from a group, for 1,3 to 2 times its price, or a swap that
 *   completes a group for each side;
 * - with money to spare, a property in a group (or a station/utility kind) the bot has started.
 */
function planTradeProposal(state: GameState, me: Player, options: BotOptions, rand: Rand): ActionBody[] {
  const level = options.level;
  if (level === 'easy' || options.mayProposeTrade === false || options.mayTrade === false) return [];
  const spare = me.cash - reserve(state, me.id, level);
  const rich = spare > state.config.startingMoney * 0.5;
  const chance = (level === 'hard' ? 0.55 : 0.3) + (rich ? 0.3 : 0);
  if (spare <= 0 || rand() >= chance) return [];

  const skip = new Set(options.skipTrades ?? []);
  const proposals: { body: ActionBody; score: number }[] = [];
  const nothing: TradeAssets = { money: 0, properties: [], jailFreeCards: 0 };

  state.properties.forEach((prop, target) => {
    const space = ownable(state, target);
    const owner = prop?.owner;
    if (!space || !prop || !owner || owner === me.id || prop.mortgaged || groupHasLevels(state, target)) return;
    if (skip.has(tradeKey(owner, target))) return;

    const completes = completesGroup(state, me.id, target);
    const started =
      space.kind === 'property'
        ? groupSpaces(state, space.group).some((i) => state.properties[i]?.owner === me.id)
        : ownedBy(state, me.id).some((i) => ownable(state, i)?.kind === space.kind);
    if (!completes && !(started && (rich || (level === 'hard' && rand() < 0.4)))) return;

    const value = marginalValue(state, me.id, target);
    const multiplier = completes ? between(rand, 1.3, level === 'hard' ? 2 : 1.8) : between(rand, 1.05, 1.45);
    const offer = Math.min(roundUp(space.price * multiplier), roundUp(value * 1.1));
    if (offer <= spare && offer >= space.price) {
      proposals.push({
        score: value - offer + space.price * between(rand, 0, 0.5),
        body: { type: 'proposeTrade', to: owner, give: { ...nothing, money: offer }, receive: { ...nothing, properties: [target] } },
      });
    }

    // A swap where both complete a group (only a complete group is worth that).
    if (!completes) return;
    for (const mine of ownedBy(state, me.id)) {
      if (state.properties[mine]?.mortgaged || groupHasLevels(state, mine) || !completesGroup(state, owner, mine)) continue;
      const diff = space.price - (ownable(state, mine)?.price ?? 0);
      const give: TradeAssets = { ...nothing, properties: [mine], money: diff > 0 ? Math.min(roundUp(diff), Math.max(0, spare)) : 0 };
      const receive: TradeAssets = { ...nothing, properties: [target] };
      const gain = tradeGain(state, me.id, owner, receive, give, level);
      if (gain <= 0) continue;
      proposals.push({ score: gain + space.price * between(rand, 0, 0.5), body: { type: 'proposeTrade', to: owner, give, receive } });
    }
  });
  return proposals.sort((a, b) => b.score - a.score).map((p) => p.body);
}

// --- Own turn ---------------------------------------------------------------

function planBuy(state: GameState, me: Player, level: BotLevel, rand: Rand): ActionBody {
  const space = state.pendingBuy;
  const target = space === null ? null : ownable(state, space);
  if (space === null || !target || me.cash < target.price) return { type: 'declineBuy' };
  const left = me.cash - target.price;
  const keep = reserve(state, me.id, level) * between(rand, 0.7, 1.3);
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
  actions.push(...planTradeProposal(state, me, options, options.random ?? (() => 0.5)));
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
