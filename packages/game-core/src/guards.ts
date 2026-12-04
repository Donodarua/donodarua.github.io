// Who may do what, and when.
import { currentPlayer, debtsOf, findPlayer, getPhase, RuleError } from './helpers';
import type { GameState, Phase, Player, PlayerId } from './types';

export function requireAlive(state: GameState, id: PlayerId): Player {
  const player = findPlayer(state, id);
  if (player.bankrupt) throw new RuleError('PLAYER_BANKRUPT', 'Você já faliu e não pode mais jogar.');
  return player;
}

export function requireCurrent(state: GameState, id: PlayerId): Player {
  const player = requireAlive(state, id);
  if (currentPlayer(state).id !== id) throw new RuleError('NOT_YOUR_TURN', 'Não é a sua vez.');
  return player;
}

export function requirePhase(state: GameState, ...phases: Phase[]): Phase {
  const phase = getPhase(state);
  if (!phases.includes(phase)) {
    throw new RuleError('WRONG_PHASE', 'Essa ação não pode ser feita agora.');
  }
  return phase;
}

/**
 * Building, selling, mortgaging: the current player during their own turn, or a player
 * in debt while the game waits for debts to be settled (only when `allowDebtor`).
 */
export function requireManager(state: GameState, id: PlayerId, allowDebtor: boolean): Player {
  const phase = getPhase(state);
  if (phase === 'debt') {
    if (!allowDebtor) throw new RuleError('WRONG_PHASE', 'Pague as dívidas pendentes antes.');
    const player = requireAlive(state, id);
    if (debtsOf(state, id) === 0) throw new RuleError('NOT_YOUR_TURN', 'Aguarde os outros jogadores pagarem as dívidas.');
    return player;
  }
  requirePhase(state, 'awaitingRoll', 'awaitingEndTurn', 'buyDecision');
  return requireCurrent(state, id);
}

export function requireNonNegativeInt(value: number, field: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RuleError('INVALID_AMOUNT', `Valor inválido: ${field}.`);
  }
}
