// Settling debts and going bankrupt.
import { requireAlive, requirePhase } from './guards';
import {
  buildingSaleValue,
  currentPlayer,
  debtsOf,
  emit,
  findPlayer,
  getOwnable,
  getProp,
  liquidationValue,
  mortgageInterest,
  ownedSpaces,
  RuleError,
  type Ctx,
} from './helpers';
import { charge, receivePayment } from './money';
import { returnCardToDeck } from './movement';
import { checkOvertimeVotes } from './overtime';
import { dropBidder } from './property';
import type { PlayerId } from './types';

export function payDebt(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  requirePhase(state, 'debt');
  const player = requireAlive(state, actorId);
  const total = debtsOf(state, actorId);
  if (total === 0) throw new RuleError('NO_DEBT', 'Você não tem dívidas.');
  if (player.cash < total) {
    throw new RuleError('INSUFFICIENT_FUNDS', 'Dinheiro insuficiente. Venda construções ou hipoteque propriedades.');
  }
  const mine = state.debts.filter((d) => d.debtor === actorId);
  state.debts = state.debts.filter((d) => d.debtor !== actorId);
  for (const debt of mine) {
    player.cash -= debt.amount;
    receivePayment(ctx, debt.creditor, debt.amount, debt.toPot);
    emit(ctx, { type: 'paid', from: actorId, to: debt.creditor, amount: debt.amount, reason: 'debt' });
  }
}

/**
 * Only allowed when selling every building and mortgaging everything would still not
 * cover the debts. If all debts are owed to one player, that player takes everything;
 * otherwise everything goes back to the bank and the properties are auctioned.
 */
export function declareBankruptcy(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  requirePhase(state, 'debt');
  const player = requireAlive(state, actorId);
  const total = debtsOf(state, actorId);
  if (total === 0) throw new RuleError('NO_DEBT', 'Você não tem dívidas.');
  if (liquidationValue(state, actorId) >= total) {
    throw new RuleError(
      'CAN_STILL_PAY',
      'Você ainda consegue pagar vendendo construções ou hipotecando propriedades.',
    );
  }

  const creditors = new Set(state.debts.filter((d) => d.debtor === actorId).map((d) => d.creditor));
  const [onlyCreditor] = [...creditors];
  const heir: PlayerId | null = creditors.size === 1 && onlyCreditor !== undefined ? onlyCreditor : null;
  state.debts = state.debts.filter((d) => d.debtor !== actorId);

  // Buildings go back to the bank at half price.
  const owned = ownedSpaces(state, actorId);
  for (const index of owned) {
    const space = getOwnable(state, index);
    const prop = getProp(state, index);
    if (space.kind === 'property' && prop.level > 0) {
      player.cash += prop.level * buildingSaleValue(space.buildCost);
      prop.level = 0;
    }
  }

  if (heir !== null) {
    const creditor = findPlayer(state, heir);
    creditor.cash += player.cash;
    creditor.jailFreeCards.push(...player.jailFreeCards);
    for (const index of owned) {
      const prop = getProp(state, index);
      prop.owner = heir;
      // Receiving a mortgaged property costs the 10% interest right away.
      if (prop.mortgaged) {
        charge(ctx, heir, null, mortgageInterest(getOwnable(state, index).price), 'interest', { penalty: false });
      }
    }
  } else {
    for (const cardId of player.jailFreeCards) returnCardToDeck(state, cardId);
    for (const index of owned) {
      const prop = getProp(state, index);
      prop.owner = null;
      prop.mortgaged = false;
      state.auctionQueue.push(index);
    }
  }

  player.cash = 0;
  player.jailFreeCards = [];
  player.inJail = false;
  player.bankrupt = true;
  emit(ctx, { type: 'bankrupt', playerId: actorId, creditor: heir });

  if (state.trade && (state.trade.from === actorId || state.trade.to === actorId)) state.trade = null;
  if (currentPlayer(state).id === actorId) state.pendingBuy = null;
  dropBidder(ctx, actorId);
  checkOvertimeVotes(ctx);
}
