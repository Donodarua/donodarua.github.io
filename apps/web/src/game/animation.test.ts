import type { GameEvent } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { buildSteps, DICE_MS, HOP_MS, MAX_BATCH_MS, totalMs, type AnimStep } from './animation';

const opts = { boardSize: 40, jail: 10, reducedMotion: false };
const moves = (steps: AnimStep[]) => steps.filter((s) => s.kind === 'move').map((s) => (s.kind === 'move' ? s.to : -1));

describe('buildSteps', () => {
  it('rolls the dice, then walks the pawn one space at a time', () => {
    const events: GameEvent[] = [
      { type: 'diceRolled', playerId: 'a', dice: [2, 3] },
      { type: 'moved', playerId: 'a', from: 0, to: 5 },
    ];
    const steps = buildSteps(events, opts);
    expect(steps[0]).toEqual({ kind: 'dice', playerId: 'a', dice: [2, 3], ms: DICE_MS });
    expect(moves(steps)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(totalMs(steps)).toBe(DICE_MS + 5 * HOP_MS);
  });

  it('wraps around the start', () => {
    const steps = buildSteps([{ type: 'moved', playerId: 'a', from: 37, to: 2 }], opts);
    expect(moves(steps)).toEqual([37, 38, 39, 0, 1, 2]);
  });

  it('jumps straight to jail', () => {
    const steps = buildSteps(
      [
        { type: 'moved', playerId: 'a', from: 25, to: 30 },
        { type: 'wentToJail', playerId: 'a' },
      ],
      opts,
    );
    expect(moves(steps).at(-1)).toBe(10);
    expect(steps.at(-1)).toMatchObject({ kind: 'move', to: 10, sound: 'jail' });
  });

  it('jumps on backward or far moves instead of walking', () => {
    const back = buildSteps([{ type: 'moved', playerId: 'a', from: 7, to: 4 }], opts);
    expect(moves(back)).toEqual([7, 4]);
    const far = buildSteps([{ type: 'moved', playerId: 'a', from: 7, to: 39 }], opts);
    expect(moves(far)).toEqual([7, 39]);
  });

  it('pops money for both sides of a payment', () => {
    const steps = buildSteps([{ type: 'paid', from: 'a', to: 'b', amount: 300, reason: 'rent' }], opts);
    expect(steps.filter((s) => s.kind === 'money')).toEqual([
      { kind: 'money', playerId: 'a', amount: -300, ms: 0 },
      { kind: 'money', playerId: 'b', amount: 300, ms: 0 },
    ]);
  });

  it('keeps a long batch under the time budget', () => {
    const events: GameEvent[] = [
      { type: 'diceRolled', playerId: 'a', dice: [6, 6] },
      { type: 'moved', playerId: 'a', from: 0, to: 12 },
      { type: 'diceRolled', playerId: 'a', dice: [6, 6] },
      { type: 'moved', playerId: 'a', from: 12, to: 24 },
    ];
    expect(totalMs(buildSteps(events, opts))).toBeLessThanOrEqual(MAX_BATCH_MS);
  });

  it('has no delays with reduced motion', () => {
    const steps = buildSteps(
      [
        { type: 'diceRolled', playerId: 'a', dice: [1, 2] },
        { type: 'moved', playerId: 'a', from: 0, to: 3 },
      ],
      { ...opts, reducedMotion: true },
    );
    expect(totalMs(steps)).toBe(0);
    expect(moves(steps).at(-1)).toBe(3);
  });
});

describe('money flights', () => {
  const opts = { boardSize: 40, jail: 10, reducedMotion: false };
  it('coins fly from the payer to who receives, or from the bank', () => {
    const steps = buildSteps(
      [
        { type: 'paid', from: 'a', to: 'b', amount: 300, reason: 'rent' },
        { type: 'received', playerId: 'a', amount: 500, reason: 'card' },
      ],
      opts,
    );
    expect(steps.filter((s) => s.kind === 'transfer')).toEqual([
      { kind: 'transfer', from: 'a', to: 'b', amount: 300, ms: 0 },
      { kind: 'transfer', from: null, to: 'a', amount: 500, ms: 0 },
    ]);
  });

  it('no flights with reduced motion', () => {
    const steps = buildSteps([{ type: 'paid', from: 'a', to: 'b', amount: 300, reason: 'rent' }], { ...opts, reducedMotion: true });
    expect(steps.some((s) => s.kind === 'transfer')).toBe(false);
  });
});
