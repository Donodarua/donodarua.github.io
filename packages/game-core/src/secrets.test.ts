import { describe, expect, it } from 'vitest';
import { applyAction } from './engine';
import { replayGame } from './replay';
import { publicState, reseed, type RecordedAction } from './secrets';
import { newGame } from './test-utils';

describe('secrets (dice generator and deck order)', () => {
  it('the public state hides the generator and the deck order, and keeps the rest', () => {
    const state = newGame();
    const shown = publicState(state);
    expect(shown.rngState).toBe(0);
    expect(shown.decks.luck).toEqual([...state.decks.luck].sort());
    expect(shown.decks.setback).toEqual([...state.decks.setback].sort());
    expect(shown.players).toBe(state.players);
    expect(state.rngState).not.toBe(0); // the real state is untouched
  });

  it('two games with different deck orders look the same to guests', () => {
    const a = newGame();
    const b = newGame();
    b.decks.luck.reverse();
    expect(publicState(a).decks).toEqual(publicState(b).decks);
  });

  it('a reseeded action replays to the same state', () => {
    const initial = newGame();
    const action: RecordedAction = { type: 'roll', playerId: 'ana', reseed: 12345 };
    const result = applyAction(reseed(initial, 12345), { type: 'roll', playerId: 'ana' });
    if (!result.ok) throw new Error(result.error.message);
    const steps = replayGame(initial, [action]);
    expect(steps.at(-1)?.state).toEqual(result.state);
  });
});
