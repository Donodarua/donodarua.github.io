import { describe, expect, it } from 'vitest';
import { CURRENCY_SYMBOL, GAME_NAME } from './index';

describe('game-core', () => {
  it('exposes the game identity', () => {
    expect(GAME_NAME).toBe('Dono da Rua');
    expect(CURRENCY_SYMBOL).toBe('D$');
  });
});
