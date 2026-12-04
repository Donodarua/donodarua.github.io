import { describe, expect, it } from 'vitest';
import { act, fail, give, newGame, PLAYERS, place, player, setCash, stackCard } from './test-utils';
import type { GameState } from './types';

function activate(state: GameState): GameState {
  let next = act(state, 'ana', { type: 'proposeOvertime' }).state;
  next = act(next, 'beto', { type: 'voteOvertime', accept: true }).state;
  return act(next, 'caio', { type: 'voteOvertime', accept: true }).state;
}

/** Plays a whole round where nobody buys anything: everyone lands on "Vá para a Prisão". */
function playRound(state: GameState): GameState {
  let next = state;
  for (const p of next.players.filter((x) => !x.bankrupt)) {
    place(next, p.id, 25);
    player(next, p.id).inJail = false;
    next = act(next, p.id, { type: 'roll' }, [[2, 3]]).state;
    next = act(next, p.id, { type: 'endTurn' }).state;
  }
  return next;
}

describe('Hora Extra (overtime)', () => {
  it('starts only when every player still in the game accepts', () => {
    let state = act(newGame(), 'beto', { type: 'proposeOvertime' }).state;
    expect(state.overtime.status).toBe('voting');
    state = act(state, 'ana', { type: 'voteOvertime', accept: true }).state;
    expect(state.overtime.status).toBe('voting');
    state = act(state, 'caio', { type: 'voteOvertime', accept: true }).state;
    expect(state.overtime).toEqual({ status: 'active', endsAtRound: 11 });
  });

  it('one "no" cancels the proposal', () => {
    let state = act(newGame(), 'ana', { type: 'proposeOvertime' }).state;
    state = act(state, 'beto', { type: 'voteOvertime', accept: false }).state;
    expect(state.overtime.status).toBe('off');
  });

  it('bots always accept', () => {
    const players = [PLAYERS[0]!, { id: 'bot1', name: 'Robô', isBot: true }, { id: 'bot2', name: 'Robô 2', isBot: true }];
    const state = act(newGame({}, players), 'ana', { type: 'proposeOvertime' }).state;
    expect(state.overtime.status).toBe('active');
  });

  it('can be proposed at any moment, even outside your turn', () => {
    expect(act(newGame(), 'caio', { type: 'proposeOvertime' }).state.overtime.status).toBe('voting');
  });

  it('cannot vote twice or propose when disabled', () => {
    const state = act(newGame(), 'ana', { type: 'proposeOvertime' }).state;
    expect(fail(state, 'ana', { type: 'voteOvertime', accept: true })).toBe('ALREADY_VOTED');
    expect(fail(newGame({ overtime: { enabled: false } }), 'ana', { type: 'proposeOvertime' })).toBe('OVERTIME_DISABLED');
  });

  it('doubles rent, taxes and card payments', () => {
    const rent = activate(give(newGame(), 'beto', [3]));
    expect(player(act(rent, 'ana', { type: 'roll' }, [[1, 2]]).state, 'beto').cash).toBe(15_000 + 80);

    const tax = activate(place(newGame(), 'ana', 1));
    expect(player(act(tax, 'ana', { type: 'roll' }, [[1, 2]]).state, 'ana').cash).toBe(15_000 - 4_000);

    const card = activate(stackCard(newGame(), 'setback', 'setback-03'));
    expect(player(act(card, 'ana', { type: 'roll' }, [[1, 1]]).state, 'ana').cash).toBe(15_000 - 1_000);
  });

  it('does not change what players receive', () => {
    const state = activate(place(newGame(), 'ana', 38));
    expect(player(act(state, 'ana', { type: 'roll' }, [[2, 3]]).state, 'ana').cash).toBe(17_000);
  });

  it('after the configured rounds the richest player wins', () => {
    let state = activate(newGame({ overtime: { rounds: 2 } }));
    setCash(state, 'caio', 20_000);
    state = playRound(state);
    expect(state.status).toBe('playing');
    state = playRound(state);
    expect(state.status).toBe('finished');
    expect(state.winners).toEqual(['caio']);
    expect(state.endReason).toBe('overtime');
  });
});

describe('short mode (house rule)', () => {
  it('ends after N rounds with the richest player winning', () => {
    let state = newGame({ houseRules: { shortModeRounds: 1 } });
    give(state, 'beto', [39]);
    state = playRound(state);
    expect(state.status).toBe('finished');
    expect(state.winners).toEqual(['beto']);
    expect(state.endReason).toBe('shortMode');
  });
});
