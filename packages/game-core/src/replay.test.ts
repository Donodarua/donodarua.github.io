import { describe, expect, it } from 'vitest';
import { decideBotAction, pendingVoters, waitingFor } from './bot';
import { applyAction } from './engine';
import { replayGame, ReplayError } from './replay';
import { newGame } from './test-utils';
import type { Action } from './types';

describe('replayGame', () => {
  it('rebuilds a whole bot game from the start and the actions', () => {
    const initial = newGame();
    const actions: Action[] = [];
    let state = initial;
    for (let i = 0; i < 400 && state.status === 'playing'; i++) {
      const actor = [...waitingFor(state), ...pendingVoters(state)][0];
      if (!actor) break;
      const body = decideBotAction(state, actor, { level: 'medium' });
      if (!body) break;
      const action = { ...body, playerId: actor } as Action;
      const result = applyAction(state, action);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
      actions.push(action);
    }
    const steps = replayGame(initial, actions);
    expect(steps).toHaveLength(actions.length + 1);
    expect(steps.at(-1)!.state).toEqual(state);
  });

  it('says which action does not apply', () => {
    const initial = newGame();
    const bad: Action = { type: 'buy', playerId: 'ana' };
    expect(() => replayGame(initial, [bad])).toThrow(ReplayError);
  });
});
