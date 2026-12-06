// Buying, selling to the bank, auctions, buildings and mortgages.
import { MAX_LEVEL } from './config';
import { requireAlive, requireCurrent, requireManager, requirePhase } from './guards';
import {
  bankSaleValue,
  baseRent,
  buildingSaleValue,
  debtsOf,
  emit,
  findPlayer,
  getOwnable,
  getPhase,
  getProp,
  getSpace,
  groupHasBuildings,
  groupSpaces,
  mortgageValue,
  ownsWholeGroup,
  RuleError,
  unmortgageCost,
  type Ctx,
} from './helpers';
import { charge } from './money';
import type { PlayerId } from './types';

// ---------------------------------------------------------------------------
// Buying
// ---------------------------------------------------------------------------

export function buy(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  const player = requireCurrent(state, actorId);
  requirePhase(state, 'buyDecision');
  const index = state.pendingBuy as number;
  const space = getOwnable(state, index);
  if (player.cash < space.price) throw new RuleError('INSUFFICIENT_FUNDS', 'Dinheiro insuficiente para comprar.');
  player.cash -= space.price;
  getProp(state, index).owner = actorId;
  state.pendingBuy = null;
  emit(ctx, { type: 'paid', from: actorId, to: null, amount: space.price, reason: 'purchase' });
  emit(ctx, { type: 'propertyBought', playerId: actorId, space: index, price: space.price });
}

/** Not buying: the player pays the base rent to the bank and the space stays unowned. */
export function declineBuy(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  requireCurrent(state, actorId);
  requirePhase(state, 'buyDecision');
  const index = state.pendingBuy as number;
  state.pendingBuy = null;
  charge(ctx, actorId, null, baseRent(getOwnable(state, index).price), 'rent', { penalty: true });
}

// ---------------------------------------------------------------------------
// Selling to the bank
// ---------------------------------------------------------------------------

function requireOwnedFree(ctx: Ctx, actorId: PlayerId, index: number, action: string) {
  const space = getOwnable(ctx.state, index);
  const prop = getProp(ctx.state, index);
  if (prop.owner !== actorId) throw new RuleError('NOT_OWNER', 'Essa propriedade não é sua.');
  if (groupHasBuildings(ctx.state, index)) {
    throw new RuleError('HAS_BUILDINGS', `Venda as construções do grupo antes de ${action}.`);
  }
  return { space, prop };
}

export function sellToBank(ctx: Ctx, actorId: PlayerId, index: number): void {
  const player = requireManager(ctx.state, actorId, true);
  const { space, prop } = requireOwnedFree(ctx, actorId, index, 'vender');
  const value = bankSaleValue(space.price, prop.mortgaged);
  prop.owner = null;
  prop.mortgaged = false;
  player.cash += value;
  emit(ctx, { type: 'soldToBank', playerId: actorId, space: index, amount: value });
  emit(ctx, { type: 'received', playerId: actorId, amount: value, reason: 'bankSale' });
}

// ---------------------------------------------------------------------------
// Auctions: an owner puts a property up; the others take turns to raise or drop out.
// When only the highest bidder is left, the owner accepts or rejects the bid.
// ---------------------------------------------------------------------------

export function startAuction(ctx: Ctx, actorId: PlayerId, index: number, minBid: number): void {
  const state = ctx.state;
  // A player in debt may auction a property to raise money, even outside their turn.
  if (getPhase(state) === 'debt') {
    requireAlive(state, actorId);
    if (debtsOf(state, actorId) === 0) throw new RuleError('NOT_YOUR_TURN', 'Aguarde os outros jogadores pagarem as dívidas.');
  } else {
    requireCurrent(state, actorId);
    requirePhase(state, 'awaitingRoll', 'awaitingEndTurn');
  }
  const { prop } = requireOwnedFree(ctx, actorId, index, 'leiloar');
  if (prop.mortgaged) throw new RuleError('MORTGAGED', 'Imóvel hipotecado não pode ser leiloado. Só o banco compra.');
  if (!Number.isInteger(minBid) || minBid < 1) throw new RuleError('INVALID_AMOUNT', 'O lance mínimo precisa ser de pelo menos D$ 1.');
  const count = state.players.length;
  const sellerSeat = state.players.findIndex((p) => p.id === actorId);
  const bidders: PlayerId[] = [];
  for (let step = 1; step < count; step++) {
    const player = state.players[(sellerSeat + step) % count];
    if (player && !player.bankrupt) bidders.push(player.id);
  }
  state.auctionsHeld += 1;
  state.auction = {
    id: state.auctionsHeld,
    space: index,
    seller: actorId,
    minBid,
    highBid: 0,
    highBidder: null,
    bidders,
    turn: 0,
    closed: false,
  };
  emit(ctx, { type: 'auctionStarted', space: index, seller: actorId, minBid });
  checkBiddingEnd(ctx);
}

function requireBidderTurn(ctx: Ctx, actorId: PlayerId) {
  const state = ctx.state;
  requirePhase(state, 'auction');
  requireAlive(state, actorId);
  const auction = state.auction;
  if (!auction || auction.closed || auction.bidders[auction.turn] !== actorId) {
    throw new RuleError('NOT_YOUR_TURN', 'Não é a sua vez de dar lance.');
  }
  return auction;
}

export function bid(ctx: Ctx, actorId: PlayerId, amount: number): void {
  const auction = requireBidderTurn(ctx, actorId);
  const player = findPlayer(ctx.state, actorId);
  if (!Number.isInteger(amount) || amount < auction.minBid) {
    throw new RuleError('BID_TOO_LOW', `O lance mínimo é D$ ${auction.minBid.toLocaleString('pt-BR')}.`);
  }
  if (amount <= auction.highBid) {
    throw new RuleError('BID_TOO_LOW', 'O lance precisa ser maior que o lance atual.');
  }
  if (amount > player.cash) throw new RuleError('INSUFFICIENT_FUNDS', 'Você não tem dinheiro para esse lance.');
  auction.highBid = amount;
  auction.highBidder = actorId;
  auction.turn = (auction.turn + 1) % auction.bidders.length;
  emit(ctx, { type: 'bidPlaced', playerId: actorId, amount });
  checkBiddingEnd(ctx);
}

export function passBid(ctx: Ctx, actorId: PlayerId): void {
  const auction = requireBidderTurn(ctx, actorId);
  auction.bidders.splice(auction.turn, 1);
  if (auction.turn >= auction.bidders.length) auction.turn = 0;
  emit(ctx, { type: 'bidPassed', playerId: actorId });
  checkBiddingEnd(ctx);
}

/** Removes a player who went bankrupt from a running auction. */
export function dropBidder(ctx: Ctx, playerId: PlayerId): void {
  const auction = ctx.state.auction;
  if (!auction) return;
  if (auction.seller === playerId) {
    endAuction(ctx, null);
    return;
  }
  const position = auction.bidders.indexOf(playerId);
  if (position < 0) return;
  auction.bidders.splice(position, 1);
  if (position < auction.turn) auction.turn -= 1;
  if (auction.turn >= auction.bidders.length) auction.turn = 0;
  if (auction.highBidder === playerId) {
    auction.highBidder = null;
    auction.highBid = 0;
    auction.closed = false;
  }
  checkBiddingEnd(ctx);
}

function checkBiddingEnd(ctx: Ctx): void {
  const auction = ctx.state.auction;
  if (!auction || auction.closed) return;
  if (auction.bidders.length === 0) {
    endAuction(ctx, null);
    return;
  }
  if (auction.bidders.length === 1 && auction.highBidder === auction.bidders[0]) {
    auction.closed = true;
    emit(ctx, { type: 'biddingEnded', space: auction.space, highBidder: auction.highBidder, amount: auction.highBid });
  }
}

export function decideAuction(ctx: Ctx, actorId: PlayerId, accept: boolean): void {
  const state = ctx.state;
  requirePhase(state, 'auction');
  const auction = state.auction;
  if (!auction || auction.seller !== actorId) throw new RuleError('NOT_SELLER', 'Só o dono decide o leilão.');
  if (!auction.closed) throw new RuleError('AUCTION_RUNNING', 'Espere os lances terminarem.');
  endAuction(ctx, accept ? auction.highBidder : null);
}

function endAuction(ctx: Ctx, winner: PlayerId | null): void {
  const state = ctx.state;
  const auction = state.auction;
  if (!auction) return;
  state.auction = null;
  if (winner !== null) {
    findPlayer(state, winner).cash -= auction.highBid;
    findPlayer(state, auction.seller).cash += auction.highBid;
    getProp(state, auction.space).owner = winner;
    emit(ctx, { type: 'paid', from: winner, to: auction.seller, amount: auction.highBid, reason: 'auction' });
  }
  emit(ctx, {
    type: 'auctionEnded',
    space: auction.space,
    seller: auction.seller,
    winner,
    amount: winner ? auction.highBid : 0,
  });
}

// ---------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------

function requireOwnedProperty(ctx: Ctx, actorId: PlayerId, index: number) {
  const space = getSpace(ctx.state, index);
  if (space.kind !== 'property') throw new RuleError('NOT_BUILDABLE', 'Só é possível construir em propriedades.');
  const prop = getProp(ctx.state, index);
  if (prop.owner !== actorId) throw new RuleError('NOT_OWNER', 'Essa propriedade não é sua.');
  return { space, prop };
}

export function build(ctx: Ctx, actorId: PlayerId, index: number): void {
  const state = ctx.state;
  const player = requireManager(state, actorId, false);
  const { space, prop } = requireOwnedProperty(ctx, actorId, index);
  if (!ownsWholeGroup(state, actorId, space.group)) {
    throw new RuleError('GROUP_INCOMPLETE', 'Você precisa ter o grupo de cor completo para construir.');
  }
  const group = groupSpaces(state, space.group).map((i) => getProp(state, i));
  if (group.some((p) => p.mortgaged)) {
    throw new RuleError('GROUP_MORTGAGED', 'Desfaça as hipotecas do grupo antes de construir.');
  }
  if (prop.level >= MAX_LEVEL) throw new RuleError('MAX_LEVEL', 'Essa propriedade já tem hotel.');
  if (prop.level > Math.min(...group.map((p) => p.level))) {
    throw new RuleError('UNEVEN_BUILDING', 'Construa de forma uniforme: as outras propriedades do grupo vêm antes.');
  }
  if (player.cash < space.buildCost) throw new RuleError('INSUFFICIENT_FUNDS', 'Dinheiro insuficiente para construir.');
  player.cash -= space.buildCost;
  prop.level += 1;
  emit(ctx, { type: 'paid', from: actorId, to: null, amount: space.buildCost, reason: 'build' });
  emit(ctx, { type: 'built', playerId: actorId, space: index, level: prop.level });
}

export function sellBuilding(ctx: Ctx, actorId: PlayerId, index: number): void {
  const state = ctx.state;
  const player = requireManager(state, actorId, true);
  const { space, prop } = requireOwnedProperty(ctx, actorId, index);
  if (prop.level === 0) throw new RuleError('NO_BUILDINGS', 'Essa propriedade não tem construções.');
  const levels = groupSpaces(state, space.group).map((i) => getProp(state, i).level);
  if (prop.level < Math.max(...levels)) {
    throw new RuleError('UNEVEN_BUILDING', 'Venda de forma uniforme: comece pelas propriedades com mais construções.');
  }
  const value = buildingSaleValue(space.buildCost);
  prop.level -= 1;
  player.cash += value;
  emit(ctx, { type: 'buildingSold', playerId: actorId, space: index, level: prop.level });
  emit(ctx, { type: 'received', playerId: actorId, amount: value, reason: 'buildingSold' });
}

// ---------------------------------------------------------------------------
// Mortgages
// ---------------------------------------------------------------------------

export function mortgage(ctx: Ctx, actorId: PlayerId, index: number): void {
  const state = ctx.state;
  const player = requireManager(state, actorId, true);
  const space = getOwnable(state, index);
  const prop = getProp(state, index);
  if (prop.owner !== actorId) throw new RuleError('NOT_OWNER', 'Essa propriedade não é sua.');
  if (prop.mortgaged) throw new RuleError('ALREADY_MORTGAGED', 'Essa propriedade já está hipotecada.');
  if (groupHasBuildings(state, index)) {
    throw new RuleError('HAS_BUILDINGS', 'Venda as construções do grupo antes de hipotecar.');
  }
  const value = mortgageValue(space.price);
  prop.mortgaged = true;
  player.cash += value;
  emit(ctx, { type: 'mortgaged', playerId: actorId, space: index });
  emit(ctx, { type: 'received', playerId: actorId, amount: value, reason: 'mortgage' });
}

export function unmortgage(ctx: Ctx, actorId: PlayerId, index: number): void {
  const state = ctx.state;
  const player = requireManager(state, actorId, false);
  const space = getOwnable(state, index);
  const prop = getProp(state, index);
  if (prop.owner !== actorId) throw new RuleError('NOT_OWNER', 'Essa propriedade não é sua.');
  if (!prop.mortgaged) throw new RuleError('NOT_MORTGAGED', 'Essa propriedade não está hipotecada.');
  const cost = unmortgageCost(space.price);
  if (player.cash < cost) throw new RuleError('INSUFFICIENT_FUNDS', 'Dinheiro insuficiente para desfazer a hipoteca.');
  player.cash -= cost;
  prop.mortgaged = false;
  emit(ctx, { type: 'paid', from: actorId, to: null, amount: cost, reason: 'unmortgage' });
  emit(ctx, { type: 'unmortgaged', playerId: actorId, space: index });
}
