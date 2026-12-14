// Turn flow: rolling, jail, ending the turn, round limits and the end of the game.
import { DOUBLES_TO_JAIL, JAIL_TURNS_BEFORE_FINE, MAX_JAIL_ATTEMPTS } from './config';
import { requireCurrent, requirePhase } from './guards';
import {
  alivePlayers,
  currentPlayer,
  emit,
  netWorth,
  penaltyMultiplier,
  RuleError,
  type Ctx,
} from './helpers';
import { startRoundCityEvent } from './city';
import { charge } from './money';
import { leaveJail, moveSteps, returnCardToDeck, sendToJail } from './movement';
import type { EndReason, PlayerId } from './types';

function isDie(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 6;
}

export function roll(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  const player = requireCurrent(state, actorId);
  requirePhase(state, 'awaitingRoll');

  const dice = ctx.rollDice();
  const [d1, d2] = dice;
  if (!isDie(d1) || !isDie(d2)) throw new Error('Dice source returned an invalid value');
  const total = d1 + d2;
  const doubles = d1 === d2;
  emit(ctx, { type: 'diceRolled', playerId: actorId, dice: [d1, d2] });

  state.turn.hasRolled = true;
  state.turn.canRollAgain = false;
  state.turn.lastDiceTotal = total;

  if (player.inJail) {
    if (doubles) {
      leaveJail(ctx, actorId, 'doubles');
      moveSteps(ctx, actorId, total);
      return;
    }
    player.jailAttempts += 1;
    if (player.jailAttempts >= MAX_JAIL_ATTEMPTS) {
      charge(ctx, actorId, null, state.config.jailFine, 'jailFine', { penalty: true });
      leaveJail(ctx, actorId, 'fine');
      moveSteps(ctx, actorId, total);
    }
    return;
  }

  if (doubles) {
    state.turn.doublesInRow += 1;
    if (state.turn.doublesInRow >= DOUBLES_TO_JAIL) {
      sendToJail(ctx, actorId);
      return;
    }
    state.turn.canRollAgain = true;
  }
  moveSteps(ctx, actorId, total);
}

export function payJailFine(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  const player = requireCurrent(state, actorId);
  requirePhase(state, 'awaitingRoll');
  if (!player.inJail) throw new RuleError('NOT_IN_JAIL', 'Você não está na prisão.');
  if (player.jailAttempts < JAIL_TURNS_BEFORE_FINE) {
    const left = JAIL_TURNS_BEFORE_FINE - player.jailAttempts;
    throw new RuleError(
      'FINE_NOT_YET',
      `A fiança só pode ser paga depois de ${JAIL_TURNS_BEFORE_FINE} rodadas na prisão (falta${left === 1 ? '' : 'm'} ${left}). Tente os dados iguais ou use a carta.`,
    );
  }
  const amount = state.config.jailFine * penaltyMultiplier(state);
  if (player.cash < amount) throw new RuleError('INSUFFICIENT_FUNDS', 'Dinheiro insuficiente para pagar a fiança.');
  charge(ctx, actorId, null, state.config.jailFine, 'jailFine', { penalty: true });
  leaveJail(ctx, actorId, 'fine');
}

export function useJailCard(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  const player = requireCurrent(state, actorId);
  requirePhase(state, 'awaitingRoll');
  if (!player.inJail) throw new RuleError('NOT_IN_JAIL', 'Você não está na prisão.');
  const cardId = player.jailFreeCards.pop();
  if (cardId === undefined) throw new RuleError('NO_JAIL_CARD', 'Você não tem carta de saída livre.');
  returnCardToDeck(state, cardId);
  leaveJail(ctx, actorId, 'card');
}

export function endTurn(ctx: Ctx, actorId: PlayerId): void {
  requireCurrent(ctx.state, actorId);
  requirePhase(ctx.state, 'awaitingEndTurn');
  advanceTurn(ctx);
}

/** Passes the turn to the next player still in the game. */
export function advanceTurn(ctx: Ctx): void {
  const state = ctx.state;
  const count = state.players.length;
  const from = state.currentPlayer;
  let next = from;
  for (let step = 1; step <= count; step++) {
    const candidate = (from + step) % count;
    if (!state.players[candidate]?.bankrupt) {
      next = candidate;
      break;
    }
  }
  const newRound = next <= from;
  if (newRound) state.round += 1;
  state.currentPlayer = next;
  state.turn = { hasRolled: false, canRollAgain: false, doublesInRow: 0, lastDiceTotal: 0 };
  state.pendingBuy = null;
  state.pendingCard = null;
  emit(ctx, { type: 'turnStarted', playerId: currentPlayer(state).id, round: state.round });
  if (newRound) startRoundCityEvent(ctx);
  checkRoundLimits(ctx);
}

function checkRoundLimits(ctx: Ctx): void {
  const state = ctx.state;
  const shortRounds = state.config.houseRules.shortModeRounds;
  if (shortRounds !== null && state.round > shortRounds) {
    finishByNetWorth(ctx, 'shortMode');
    return;
  }
  if (state.overtime.status === 'active' && state.round >= state.overtime.endsAtRound) {
    finishByNetWorth(ctx, 'overtime');
  }
}

export function finishGame(ctx: Ctx, winners: PlayerId[], reason: EndReason): void {
  const state = ctx.state;
  state.status = 'finished';
  state.winners = winners;
  state.endReason = reason;
  state.pendingBuy = null;
  state.auction = null;
  state.trade = null;
  emit(ctx, { type: 'gameOver', winners, reason });
}

/** Highest net worth wins; ties share the win. */
export function finishByNetWorth(ctx: Ctx, reason: EndReason): void {
  const state = ctx.state;
  const alive = alivePlayers(state);
  const worth = alive.map((p) => ({ id: p.id, value: netWorth(state, p.id) }));
  const best = Math.max(...worth.map((w) => w.value));
  finishGame(
    ctx,
    worth.filter((w) => w.value === best).map((w) => w.id),
    reason,
  );
}
