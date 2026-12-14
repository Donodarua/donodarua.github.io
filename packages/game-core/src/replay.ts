// Replays a recorded game: the engine is deterministic (seeded dice), so the starting state and
// the list of actions are enough to rebuild every step of the game.
import { applyAction } from './engine';
import type { Action, GameEvent, GameState } from './types';

export interface ReplayStep {
  /** The action played (null for the starting state). */
  action: Action | null;
  state: GameState;
  events: GameEvent[];
}

export class ReplayError extends Error {
  constructor(
    readonly index: number,
    message: string,
  ) {
    super(message);
  }
}

/** Every state of the game, from the start. Throws ReplayError if an action does not apply. */
export function replayGame(initial: GameState, actions: readonly Action[]): ReplayStep[] {
  const steps: ReplayStep[] = [{ action: null, state: initial, events: [] }];
  let state = initial;
  actions.forEach((action, index) => {
    const result = applyAction(state, action);
    if (!result.ok) throw new ReplayError(index, `Ação ${index + 1} recusada: ${result.error.message}`);
    state = result.state;
    steps.push({ action, state, events: result.events });
  });
  return steps;
}
