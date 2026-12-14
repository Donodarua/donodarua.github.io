// applyAction: the single entry point the host uses to validate and run every action.
import { recordChronicle } from './chronicle';
import { payDebt, declareBankruptcy } from './debt';
import { alivePlayers, currentPlayer, deepClone, RuleError, type Ctx } from './helpers';
import { proposeOvertime, voteOvertime } from './overtime';
import {
  bid,
  build,
  buy,
  decideAuction,
  declineBuy,
  mortgage,
  passBid,
  sellBuilding,
  sellToBank,
  startAuction,
  unmortgage,
} from './property';
import { chooseCard } from './movement';
import { rollDie } from './rng';
import { acceptTrade, cancelTrade, counterTrade, proposeDebtDeal, proposeTrade, rejectTrade } from './trade';
import { advanceTurn, endTurn, finishGame, payJailFine, roll, useJailCard } from './turn';
import type { Action, ActionResult, GameState } from './types';

export interface ApplyOptions {
  /** Tests only: fixed dice instead of the seeded generator. The host never passes this. */
  dice?: () => [number, number];
}

export function applyAction(state: GameState, action: Action, options: ApplyOptions = {}): ActionResult {
  if (state.status === 'finished') {
    return { ok: false, error: { code: 'GAME_OVER', message: 'A partida já terminou.' } };
  }
  const draft = deepClone(state);
  const ctx: Ctx = {
    state: draft,
    events: [],
    rollDice: options.dice ?? (() => [rollDie(draft), rollDie(draft)]),
  };
  try {
    dispatch(ctx, action);
    settle(ctx);
    recordChronicle(draft, ctx.events);
  } catch (error) {
    if (error instanceof RuleError) {
      return { ok: false, error: { code: error.code, message: error.message } };
    }
    throw error;
  }
  return { ok: true, state: draft, events: ctx.events };
}

function dispatch(ctx: Ctx, action: Action): void {
  const actor = action.playerId;
  switch (action.type) {
    case 'roll':
      return roll(ctx, actor);
    case 'buy':
      return buy(ctx, actor);
    case 'declineBuy':
      return declineBuy(ctx, actor);
    case 'sellToBank':
      return sellToBank(ctx, actor, action.space);
    case 'startAuction':
      return startAuction(ctx, actor, action.space, action.minBid);
    case 'decideAuction':
      return decideAuction(ctx, actor, action.accept);
    case 'bid':
      return bid(ctx, actor, action.amount);
    case 'passBid':
      return passBid(ctx, actor);
    case 'build':
      return build(ctx, actor, action.space);
    case 'sellBuilding':
      return sellBuilding(ctx, actor, action.space);
    case 'mortgage':
      return mortgage(ctx, actor, action.space);
    case 'unmortgage':
      return unmortgage(ctx, actor, action.space);
    case 'payJailFine':
      return payJailFine(ctx, actor);
    case 'useJailCard':
      return useJailCard(ctx, actor);
    case 'endTurn':
      return endTurn(ctx, actor);
    case 'proposeTrade':
      return proposeTrade(ctx, actor, action.to, action);
    case 'counterTrade':
      return counterTrade(ctx, actor, action);
    case 'acceptTrade':
      return acceptTrade(ctx, actor);
    case 'rejectTrade':
      return rejectTrade(ctx, actor);
    case 'cancelTrade':
      return cancelTrade(ctx, actor);
    case 'proposeDebtDeal':
      return proposeDebtDeal(ctx, actor, action.to, action);
    case 'payDebt':
      return payDebt(ctx, actor);
    case 'declareBankruptcy':
      return declareBankruptcy(ctx, actor);
    case 'proposeOvertime':
      return proposeOvertime(ctx, actor);
    case 'voteOvertime':
      return voteOvertime(ctx, actor, action.accept);
    case 'chooseCard':
      return chooseCard(ctx, actor, action.option);
    default: {
      const unknown: never = action;
      throw new RuleError('UNKNOWN_ACTION', `Ação desconhecida: ${(unknown as { type: string }).type}`);
    }
  }
}

/** After every action: end the game, skip bankrupt players. */
function settle(ctx: Ctx): void {
  const state = ctx.state;
  for (;;) {
    if (state.status === 'finished') return;
    const alive = alivePlayers(state);
    if (alive.length <= 1) {
      finishGame(
        ctx,
        alive.map((p) => p.id),
        'lastStanding',
      );
      return;
    }
    if (state.debts.length > 0) return;
    if (state.auction) return;
    if (currentPlayer(state).bankrupt) {
      advanceTurn(ctx);
      continue;
    }
    return;
  }
}
