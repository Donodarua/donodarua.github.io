// Asks the rules engine, locally, whether an action would be accepted right now.
// The engine is pure, so trying an action has no side effect; the host still validates for real.
import { applyAction, type Action, type ActionBody, type GameState } from '@dono-da-rua/game-core';

/** null if the action is allowed, otherwise the engine's message (in Portuguese). */
export function whyNot(state: GameState, playerId: string, body: ActionBody): string | null {
  try {
    const result = applyAction(state, { ...body, playerId } as Action);
    return result.ok ? null : result.error.message;
  } catch {
    return 'Ação inválida.';
  }
}
