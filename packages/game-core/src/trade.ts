// Trades between players: proposal, counterproposal, acceptance.
import { requireAlive, requireCurrent, requireNonNegativeInt, requirePhase } from './guards';
import {
  emit,
  findPlayer,
  getOwnable,
  getProp,
  groupHasBuildings,
  isOwnable,
  getSpace,
  mortgageInterest,
  RuleError,
  unmortgageCost,
  type Ctx,
} from './helpers';
import type { GameState, PlayerId, Trade, TradeAssets, TradeOffer } from './types';

function validateAssets(state: GameState, ownerId: PlayerId, assets: TradeAssets): void {
  const owner = findPlayer(state, ownerId);
  requireNonNegativeInt(assets.money, 'dinheiro');
  requireNonNegativeInt(assets.jailFreeCards, 'cartas de saída livre');
  if (assets.money > owner.cash) throw new RuleError('INSUFFICIENT_FUNDS', `${owner.name} não tem esse dinheiro.`);
  if (assets.jailFreeCards > owner.jailFreeCards.length) {
    throw new RuleError('NO_JAIL_CARD', `${owner.name} não tem essas cartas de saída livre.`);
  }
  if (new Set(assets.properties).size !== assets.properties.length) {
    throw new RuleError('INVALID_TRADE', 'Propriedade repetida na proposta.');
  }
  for (const index of assets.properties) {
    if (!isOwnable(getSpace(state, index)) || getProp(state, index).owner !== ownerId) {
      throw new RuleError('NOT_OWNER', `Essa propriedade não é de ${owner.name}.`);
    }
    if (groupHasBuildings(state, index)) {
      throw new RuleError('HAS_BUILDINGS', 'Venda as construções do grupo antes de negociar essa propriedade.');
    }
  }
}

function isEmpty(assets: TradeAssets): boolean {
  return assets.money === 0 && assets.properties.length === 0 && assets.jailFreeCards === 0;
}

function validateUnmortgageList(state: GameState, received: number[], unmortgage: number[]): void {
  for (const index of unmortgage) {
    if (!received.includes(index) || !getProp(state, index).mortgaged) {
      throw new RuleError('INVALID_TRADE', 'Só dá para desfazer a hipoteca de propriedades hipotecadas que você vai receber.');
    }
  }
}

function buildTrade(state: GameState, from: PlayerId, to: PlayerId, offer: TradeOffer): Trade {
  requireAlive(state, to);
  if (from === to) throw new RuleError('INVALID_TRADE', 'Escolha outro jogador para negociar.');
  validateAssets(state, from, offer.give);
  validateAssets(state, to, offer.receive);
  if (isEmpty(offer.give) && isEmpty(offer.receive)) throw new RuleError('INVALID_TRADE', 'A proposta está vazia.');
  validateUnmortgageList(state, offer.receive.properties, offer.unmortgage);
  return {
    from,
    to,
    give: structuredCopy(offer.give),
    receive: structuredCopy(offer.receive),
    fromUnmortgage: [...offer.unmortgage],
  };
}

function structuredCopy(assets: TradeAssets): TradeAssets {
  return { money: assets.money, properties: [...assets.properties], jailFreeCards: assets.jailFreeCards };
}

export function proposeTrade(ctx: Ctx, actorId: PlayerId, to: PlayerId, offer: TradeOffer): void {
  const state = ctx.state;
  requireCurrent(state, actorId);
  requirePhase(state, 'awaitingRoll', 'awaitingEndTurn');
  state.trade = buildTrade(state, actorId, to, offer);
  emit(ctx, { type: 'tradeProposed', from: actorId, to });
}

export function counterTrade(ctx: Ctx, actorId: PlayerId, offer: TradeOffer): void {
  const state = ctx.state;
  const trade = requireTradeTarget(state, actorId);
  state.trade = buildTrade(state, actorId, trade.from, offer);
  emit(ctx, { type: 'tradeProposed', from: actorId, to: trade.from });
}

export function rejectTrade(ctx: Ctx, actorId: PlayerId): void {
  const trade = requireTradeTarget(ctx.state, actorId);
  ctx.state.trade = null;
  emit(ctx, { type: 'tradeRejected', from: trade.from, to: trade.to });
}

export function cancelTrade(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  requirePhase(state, 'trade');
  const trade = state.trade;
  if (!trade || trade.from !== actorId) throw new RuleError('NOT_YOUR_TRADE', 'Só quem fez a proposta pode cancelá-la.');
  state.trade = null;
  emit(ctx, { type: 'tradeCancelled', from: trade.from, to: trade.to });
}

function requireTradeTarget(state: GameState, actorId: PlayerId): Trade {
  requirePhase(state, 'trade');
  requireAlive(state, actorId);
  const trade = state.trade;
  if (!trade || trade.to !== actorId) throw new RuleError('NOT_YOUR_TRADE', 'Essa proposta não é para você.');
  return trade;
}

/** Cost of taking over mortgaged properties: unmortgage now, or pay the 10% interest. */
function mortgageCosts(state: GameState, received: number[], unmortgage: number[]): number {
  let total = 0;
  for (const index of received) {
    if (!getProp(state, index).mortgaged) continue;
    const price = getOwnable(state, index).price;
    total += unmortgage.includes(index) ? unmortgageCost(price) : mortgageInterest(price);
  }
  return total;
}

export function acceptTrade(ctx: Ctx, actorId: PlayerId, unmortgage: number[]): void {
  const state = ctx.state;
  const trade = requireTradeTarget(state, actorId);
  // Re-check: nothing may have changed, but the proposal must still be valid.
  validateAssets(state, trade.from, trade.give);
  validateAssets(state, trade.to, trade.receive);
  validateUnmortgageList(state, trade.give.properties, unmortgage);

  const from = findPlayer(state, trade.from);
  const to = findPlayer(state, trade.to);
  const fromCost = mortgageCosts(state, trade.receive.properties, trade.fromUnmortgage);
  const toCost = mortgageCosts(state, trade.give.properties, unmortgage);
  if (from.cash - trade.give.money + trade.receive.money < fromCost) {
    throw new RuleError('INSUFFICIENT_FUNDS', `${from.name} não teria dinheiro para os juros da hipoteca.`);
  }
  if (to.cash - trade.receive.money + trade.give.money < toCost) {
    throw new RuleError('INSUFFICIENT_FUNDS', `${to.name} não teria dinheiro para os juros da hipoteca.`);
  }

  from.cash += trade.receive.money - trade.give.money;
  to.cash += trade.give.money - trade.receive.money;
  for (const index of trade.give.properties) getProp(state, index).owner = to.id;
  for (const index of trade.receive.properties) getProp(state, index).owner = from.id;
  to.jailFreeCards.push(...from.jailFreeCards.splice(from.jailFreeCards.length - trade.give.jailFreeCards));
  from.jailFreeCards.push(...to.jailFreeCards.splice(to.jailFreeCards.length - trade.receive.jailFreeCards));
  settleMortgages(ctx, from.id, trade.receive.properties, trade.fromUnmortgage);
  settleMortgages(ctx, to.id, trade.give.properties, unmortgage);

  state.trade = null;
  emit(ctx, { type: 'tradeAccepted', from: trade.from, to: trade.to });
}

function settleMortgages(ctx: Ctx, playerId: PlayerId, received: number[], unmortgage: number[]): void {
  const state = ctx.state;
  const player = findPlayer(state, playerId);
  for (const index of received) {
    const prop = getProp(state, index);
    if (!prop.mortgaged) continue;
    const price = getOwnable(state, index).price;
    if (unmortgage.includes(index)) {
      const cost = unmortgageCost(price);
      player.cash -= cost;
      prop.mortgaged = false;
      emit(ctx, { type: 'paid', from: playerId, to: null, amount: cost, reason: 'unmortgage' });
      emit(ctx, { type: 'unmortgaged', playerId, space: index });
    } else {
      const cost = mortgageInterest(price);
      player.cash -= cost;
      emit(ctx, { type: 'paid', from: playerId, to: null, amount: cost, reason: 'interest' });
    }
  }
}
