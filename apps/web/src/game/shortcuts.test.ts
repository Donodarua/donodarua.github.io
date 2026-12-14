import { createGame } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { shortcutFor } from './shortcuts';

const game = createGame({
  players: [
    { id: 'a', name: 'Ana', isBot: false },
    { id: 'b', name: 'Beto', isBot: false },
  ],
  seed: 5,
  id: 'g',
});

describe('shortcuts', () => {
  it('space and R roll on your turn, not on someone else’s', () => {
    expect(shortcutFor(' ', game, 'a')).toEqual({ kind: 'act', body: { type: 'roll' } });
    expect(shortcutFor('R', game, 'a')).toEqual({ kind: 'act', body: { type: 'roll' } });
    expect(shortcutFor(' ', game, 'b')).toBeNull();
  });

  it('keys for actions that are not allowed now do nothing', () => {
    expect(shortcutFor('Enter', game, 'a')).toBeNull();
    expect(shortcutFor('c', game, 'a')).toBeNull();
  });

  it('letters open the sheets', () => {
    expect(shortcutFor('p', game, 'b')).toEqual({ kind: 'sheet', sheet: 'properties' });
    expect(shortcutFor('x', game, 'b')).toBeNull();
  });
});
