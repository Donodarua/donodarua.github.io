import { describe, expect, it } from 'vitest';
import { applyAction } from './engine';
import { getPhase } from './helpers';
import { act, fail, newGame, place, player, setCash, stackCard, types } from './test-utils';

describe('turn', () => {
  it('rolls two dice and moves the sum', () => {
    const { state, events } = act(newGame(), 'ana', { type: 'roll' }, [[2, 4]]);
    expect(player(state, 'ana').position).toBe(6);
    expect(types(events)).toContain('diceRolled');
    expect(getPhase(state)).toBe('buyDecision');
  });

  it('only the current player can roll', () => {
    expect(fail(newGame(), 'beto', { type: 'roll' })).toBe('NOT_YOUR_TURN');
  });

  it('pays 2.000 when passing the start', () => {
    const state = place(newGame(), 'ana', 38);
    const after = act(state, 'ana', { type: 'roll' }, [[2, 3]]).state;
    expect(player(after, 'ana').position).toBe(3);
    expect(player(after, 'ana').cash).toBe(17_000);
  });

  it('stopping exactly on the start pays D$ 1.000 on top of the 2.000 (REGRAS.md 9)', () => {
    const state = place(newGame(), 'ana', 35);
    const { state: after, events } = act(state, 'ana', { type: 'roll' }, [[2, 3]]);
    expect(player(after, 'ana').position).toBe(0);
    expect(player(after, 'ana').cash).toBe(18_000);
    expect(events).toContainEqual({ type: 'passedStart', playerId: 'ana', amount: 3_000, bonus: 1_000 });
  });

  it('passing the start without stopping pays no bonus', () => {
    const { events } = act(place(newGame(), 'ana', 38), 'ana', { type: 'roll' }, [[2, 3]]);
    expect(events).toContainEqual({ type: 'passedStart', playerId: 'ana', amount: 2_000 });
  });

  it('the exact-stop bonus can be set to zero', () => {
    const { state } = act(place(newGame({ exactStartBonus: 0 }), 'ana', 35), 'ana', { type: 'roll' }, [[2, 3]]);
    expect(player(state, 'ana').cash).toBe(17_000);
  });

  it('a game saved before the bonus existed still pays it', () => {
    const old = place(newGame(), 'ana', 35);
    delete (old.config as Partial<typeof old.config>).exactStartBonus;
    expect(player(act(old, 'ana', { type: 'roll' }, [[2, 3]]).state, 'ana').cash).toBe(18_000);
  });

  it('doubles give another roll', () => {
    let state = act(newGame(), 'ana', { type: 'roll' }, [[1, 1]]).state; // lands on 2 (Revés)
    expect(getPhase(state)).toBe('awaitingRoll');
    state = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(getPhase(state)).not.toBe('awaitingRoll');
  });

  it('three doubles in a row send the player to jail', () => {
    let state = newGame();
    stackCard(state, 'setback', 'setback-15');
    state = act(state, 'ana', { type: 'roll' }, [[1, 1]]).state; // 2: Revés (pays 150)
    state = act(state, 'ana', { type: 'roll' }, [[2, 2]]).state; // 6: Rua do Varal
    state = act(state, 'ana', { type: 'declineBuy' }).state;
    const { state: after, events } = act(state, 'ana', { type: 'roll' }, [[3, 3]]);
    expect(types(events)).toContain('wentToJail');
    expect(player(after, 'ana').position).toBe(10);
    expect(player(after, 'ana').inJail).toBe(true);
    expect(getPhase(after)).toBe('awaitingEndTurn');
  });

  it('landing on "Vá para a Prisão" sends to jail without paying the start bonus', () => {
    const state = setCash(place(newGame(), 'ana', 25), 'ana', 1_000);
    const after = act(state, 'ana', { type: 'roll' }, [[2, 3]]).state;
    expect(player(after, 'ana').position).toBe(10);
    expect(player(after, 'ana').inJail).toBe(true);
    expect(player(after, 'ana').cash).toBe(1_000);
  });

  it('a double that lands on "Vá para a Prisão" ends the turn', () => {
    const state = place(newGame(), 'ana', 26);
    const after = act(state, 'ana', { type: 'roll' }, [[2, 2]]).state;
    expect(getPhase(after)).toBe('awaitingEndTurn');
  });

  it('ending the turn passes to the next player and counts rounds', () => {
    let state = newGame();
    const order: string[] = [];
    for (const id of ['ana', 'beto', 'caio']) {
      state = place(state, id, 25); // 2+3 from 25 = "Vá para a Prisão": no buy decision
      state = act(state, id, { type: 'roll' }, [[2, 3]]).state;
      state = act(state, id, { type: 'endTurn' }).state;
      order.push(state.players[state.currentPlayer]!.id);
    }
    expect(order).toEqual(['beto', 'caio', 'ana']);
    expect(state.round).toBe(2);
  });

  it('cannot end the turn before rolling', () => {
    expect(fail(newGame(), 'ana', { type: 'endTurn' })).toBe('WRONG_PHASE');
  });

  it('the same seed and actions give the same game', () => {
    const run = () => {
      let state = newGame();
      const r1 = applyAction(state, { type: 'roll', playerId: 'ana' });
      if (!r1.ok) throw new Error('roll failed');
      state = r1.state;
      return state;
    };
    expect(run()).toEqual(run());
  });

  it('does not change the original state', () => {
    const state = newGame();
    const copy = JSON.parse(JSON.stringify(state));
    act(state, 'ana', { type: 'roll' }, [[2, 4]]);
    expect(state).toEqual(copy);
  });
});

describe('jail', () => {
  function jailed() {
    const state = newGame();
    const ana = player(state, 'ana');
    ana.inJail = true;
    ana.position = 10;
    return state;
  }

  it('rolling doubles leaves jail and moves, without another roll', () => {
    const { state, events } = act(jailed(), 'ana', { type: 'roll' }, [[3, 3]]);
    expect(player(state, 'ana').inJail).toBe(false);
    expect(player(state, 'ana').position).toBe(16);
    expect(events).toContainEqual({ type: 'leftJail', playerId: 'ana', how: 'doubles' });
    expect(state.turn.canRollAgain).toBe(false);
  });

  it('a failed roll keeps the player in jail and ends the turn', () => {
    const state = act(jailed(), 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(player(state, 'ana').inJail).toBe(true);
    expect(player(state, 'ana').jailAttempts).toBe(1);
    expect(getPhase(state)).toBe('awaitingEndTurn');
  });

  it('on the third failed roll the player pays 500 and moves', () => {
    const state = jailed();
    player(state, 'ana').jailAttempts = 2;
    const after = act(state, 'ana', { type: 'roll' }, [[1, 2]]).state;
    expect(player(after, 'ana').inJail).toBe(false);
    expect(player(after, 'ana').position).toBe(13);
    expect(player(after, 'ana').cash).toBe(15_000 - 500);
  });

  it('cannot pay the fine before 2 rounds in jail', () => {
    expect(fail(jailed(), 'ana', { type: 'payJailFine' })).toBe('FINE_NOT_YET');
    const state = jailed();
    player(state, 'ana').jailAttempts = 1;
    expect(fail(state, 'ana', { type: 'payJailFine' })).toBe('FINE_NOT_YET');
  });

  it('after 2 rounds in jail can pay 500 before rolling and then roll normally', () => {
    const jailedTwice = jailed();
    player(jailedTwice, 'ana').jailAttempts = 2;
    let state = act(jailedTwice, 'ana', { type: 'payJailFine' }).state;
    expect(player(state, 'ana').inJail).toBe(false);
    expect(player(state, 'ana').cash).toBe(14_500);
    state = act(state, 'ana', { type: 'roll' }, [[2, 2]]).state;
    expect(player(state, 'ana').position).toBe(14);
    expect(state.turn.canRollAgain).toBe(true);
  });

  it('can use a "get out of jail" card, which goes back to its deck', () => {
    const state = jailed();
    state.decks.luck = state.decks.luck.filter((id) => id !== 'luck-13');
    player(state, 'ana').jailFreeCards = ['luck-13'];
    const after = act(state, 'ana', { type: 'useJailCard' }).state;
    expect(player(after, 'ana').inJail).toBe(false);
    expect(player(after, 'ana').jailFreeCards).toEqual([]);
    expect(after.decks.luck.at(-1)).toBe('luck-13');
  });

  it('landing on the jail space with the dice means going to jail, even with doubles', () => {
    const state = newGame();
    player(state, 'ana').position = 4;
    const { state: after, events } = act(state, 'ana', { type: 'roll' }, [[3, 3]]);
    expect(player(after, 'ana').inJail).toBe(true);
    expect(player(after, 'ana').position).toBe(10);
    expect(events).toContainEqual({ type: 'wentToJail', playerId: 'ana' });
    expect(after.turn.canRollAgain).toBe(false);
    expect(getPhase(after)).toBe('awaitingEndTurn');
  });

  it('cannot pay the fine without being in jail', () => {
    expect(fail(newGame(), 'ana', { type: 'payJailFine' })).toBe('NOT_IN_JAIL');
  });
});
