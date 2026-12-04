// Trades between players: proposal, counterproposal, acceptance.
import { requireAlive, requireCurrent, requireNonNegativeInt, requirePhase } from './guards';
import { emit, findPlayer, getProp, getSpace, groupHasBuildings, isOwnable, RuleError, type Ctx } from './helpers';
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
    if (getProp(state, index).mortgaged) {
      throw new RuleError('MORTGAGED', 'Imóvel hipotecado não pode ser negociado. Só o banco compra.');
    }
    if (groupHasBuildings(state, index)) {
      throw new RuleError('HAS_BUILDINGS', 'Venda as construções do grupo antes de negociar essa propriedade.');
    }
  }
}

function isEmpty(assets: TradeAssets): boolean {
  return assets.money === 0 && assets.properties.length === 0 && assets.jailFreeCards === 0;
}

function buildTrade(state: GameState, from: PlayerId, to: PlayerId, offer: TradeOffer): Trade {
  requireAlive(state, to);
  if (from === to) throw new RuleError('INVALID_TRADE', 'Escolha outro jogador para negociar.');
  validateAssets(state, from, offer.give);
  validateAssets(state, to, offer.receive);
  if (isEmpty(offer.give) && isEmpty(offer.receive)) throw new RuleError('INVALID_TRADE', 'A proposta está vazia.');
  return { from, to, give: structuredCopy(offer.give), receive: structuredCopy(offer.receive) };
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

export function acceptTrade(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  const trade = requireTradeTarget(state, actorId);
  // Re-check: nothing may have changed, but the proposal must still be valid.
  validateAssets(state, trade.from, trade.give);
  validateAssets(state, trade.to, trade.receive);

  const from = findPlayer(state, trade.from);
  const to = findPlayer(state, trade.to);
  from.cash += trade.receive.money - trade.give.money;
  to.cash += trade.give.money - trade.receive.money;
  for (const index of trade.give.properties) getProp(state, index).owner = to.id;
  for (const index of trade.receive.properties) getProp(state, index).owner = from.id;
  to.jailFreeCards.push(...from.jailFreeCards.splice(from.jailFreeCards.length - trade.give.jailFreeCards));
  from.jailFreeCards.push(...to.jailFreeCards.splice(to.jailFreeCards.length - trade.receive.jailFreeCards));

  state.trade = null;
  emit(ctx, { type: 'tradeAccepted', from: trade.from, to: trade.to });
}
