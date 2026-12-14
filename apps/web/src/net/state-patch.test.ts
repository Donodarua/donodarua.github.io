import { createGame } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { applyPatch, diff } from './state-patch';

const roundTrip = (a: unknown, b: unknown) => applyPatch(a, diff(a, b));

describe('state patch', () => {
  it('returns no operations for equal values', () => {
    expect(diff({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toEqual([]);
  });

  it('turns one value into the other', () => {
    const cases: [unknown, unknown][] = [
      [{ a: 1 }, { a: 2 }],
      [{ a: 1, b: 2 }, { a: 1 }],
      [{ a: 1 }, { a: 1, c: { d: [1, 2] } }],
      [
        [1, 2, 3],
        [1, 2],
      ],
      [
        [1, 2],
        [1, 2, 3, 4],
      ],
      [{ x: [{ y: 1 }, { y: 2 }] }, { x: [{ y: 1, z: null }] }],
      [{ a: null }, { a: { b: 1 } }],
      [{ a: { b: 1 } }, { a: null }],
      [{ a: [1] }, { a: 'text' }],
      [1, { a: 1 }],
    ];
    for (const [a, b] of cases) expect(roundTrip(a, b)).toEqual(b);
  });

  it('does not change the original and keeps untouched branches shared', () => {
    const before = { a: { b: 1 }, c: { d: 2 } };
    const after = applyPatch(before, diff(before, { a: { b: 5 }, c: { d: 2 } }));
    expect(before.a.b).toBe(1);
    expect(after.c).toBe(before.c);
  });

  it('a real game change is much smaller than the whole state', () => {
    const state = createGame({
      players: [
        { id: 'a', name: 'Ana', isBot: false },
        { id: 'b', name: 'Beto', isBot: false },
      ],
      seed: 1,
      id: 'g',
    });
    const next = structuredClone(state);
    next.players[0]!.cash -= 500;
    next.players[0]!.position = 7;
    const ops = diff(state, next);
    expect(applyPatch(state, ops)).toEqual(next);
    expect(JSON.stringify(ops).length).toBeLessThan(JSON.stringify(next).length / 20);
  });
});
