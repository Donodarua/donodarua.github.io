// Hora Extra: unanimous vote, then losses are multiplied for a fixed number of rounds.
import { requireAlive } from './guards';
import { alivePlayers, emit, RuleError, type Ctx } from './helpers';
import type { PlayerId } from './types';

export function proposeOvertime(ctx: Ctx, actorId: PlayerId): void {
  const state = ctx.state;
  requireAlive(state, actorId);
  if (!state.config.overtime.enabled) throw new RuleError('OVERTIME_DISABLED', 'A Hora Extra está desligada nesta sala.');
  if (state.overtime.status !== 'off') throw new RuleError('OVERTIME_UNAVAILABLE', 'A Hora Extra já foi proposta ou já começou.');

  // Bots always accept (REGRAS.md, sections 12 and 14).
  const votes = [
    actorId,
    ...alivePlayers(state)
      .filter((p) => p.isBot && p.id !== actorId)
      .map((p) => p.id),
  ];
  state.overtime = { status: 'voting', votes };
  emit(ctx, { type: 'overtimeProposed', playerId: actorId });
  checkOvertimeVotes(ctx);
}

export function voteOvertime(ctx: Ctx, actorId: PlayerId, accept: boolean): void {
  const state = ctx.state;
  requireAlive(state, actorId);
  const overtime = state.overtime;
  if (overtime.status !== 'voting') throw new RuleError('NO_VOTE', 'Não há votação de Hora Extra em andamento.');
  if (overtime.votes.includes(actorId)) throw new RuleError('ALREADY_VOTED', 'Você já votou.');
  emit(ctx, { type: 'overtimeVoted', playerId: actorId, accept });
  if (!accept) {
    state.overtime = { status: 'off' };
    emit(ctx, { type: 'overtimeRejected', playerId: actorId });
    return;
  }
  overtime.votes.push(actorId);
  checkOvertimeVotes(ctx);
}

/** Starts Hora Extra once every player still in the game has accepted. */
export function checkOvertimeVotes(ctx: Ctx): void {
  const state = ctx.state;
  const overtime = state.overtime;
  if (overtime.status !== 'voting') return;
  const everyone = alivePlayers(state).every((p) => overtime.votes.includes(p.id));
  if (!everyone) return;
  const endsAtRound = state.round + state.config.overtime.rounds;
  state.overtime = { status: 'active', endsAtRound };
  emit(ctx, { type: 'overtimeStarted', endsAtRound });
}
