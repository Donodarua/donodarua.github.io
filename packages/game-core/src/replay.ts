// Replays a recorded game: the engine is deterministic (seeded dice), so the starting state and
// the list of actions (with the dice seed the host drew for each) rebuild every step of the game.
import { applyAction } from './engine';
import { reseed, type RecordedAction } from './secrets';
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
export function replayGame(initial: GameState, actions: readonly RecordedAction[]): ReplayStep[] {
  const steps: ReplayStep[] = [{ action: null, state: initial, events: [] }];
  let state = initial;
  actions.forEach((recorded, index) => {
    const { reseed: seed, ...action } = recorded;
    const result = applyAction(seed === undefined ? state : reseed(state, seed), action as Action);
    if (!result.ok) throw new ReplayError(index, `Ação ${index + 1} recusada: ${result.error.message}`);
    state = result.state;
    steps.push({ action, state, events: result.events });
  });
  return steps;
}
