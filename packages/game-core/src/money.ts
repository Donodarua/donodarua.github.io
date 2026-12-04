// Moving money between players, the bank and the Free Parking pot.
import { emit, findPlayer, penaltyMultiplier, type Ctx } from './helpers';
import type { PaymentReason, PlayerId } from './types';

export function credit(ctx: Ctx, playerId: PlayerId, amount: number): void {
  findPlayer(ctx.state, playerId).cash += amount;
}

interface ChargeOptions {
  /** Losses (rent, tax, fines, card payments) are multiplied during Hora Extra. */
  penalty: boolean;
}

/**
 * Charges `amount` from a player. If the player has the cash it is paid at once;
 * otherwise a debt is recorded and the game waits for them to raise money or go bankrupt.
 * Returns the final amount after the Hora Extra multiplier.
 */
export function charge(
  ctx: Ctx,
  from: PlayerId,
  to: PlayerId | null,
  amount: number,
  reason: PaymentReason,
  options: ChargeOptions,
): number {
  const state = ctx.state;
  const finalAmount = options.penalty ? amount * penaltyMultiplier(state) : amount;
  if (finalAmount <= 0) return 0;

  const toPot = to === null && options.penalty && state.config.houseRules.freeParkingJackpot;
  const payer = findPlayer(state, from);
  if (payer.cash >= finalAmount) {
    payer.cash -= finalAmount;
    receivePayment(ctx, to, finalAmount, toPot);
    emit(ctx, { type: 'paid', from, to, amount: finalAmount, reason });
  } else {
    state.debts.push({ debtor: from, creditor: to, amount: finalAmount, toPot });
    emit(ctx, { type: 'debtCreated', debtor: from, creditor: to, amount: finalAmount });
  }
  return finalAmount;
}

export function receivePayment(ctx: Ctx, to: PlayerId | null, amount: number, toPot: boolean): void {
  if (to !== null) {
    credit(ctx, to, amount);
  } else if (toPot) {
    ctx.state.freeParkingPot += amount;
  }
}
