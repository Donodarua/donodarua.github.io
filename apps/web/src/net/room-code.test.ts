import { describe, expect, it } from 'vitest';
import { generateRoomCode, hostPeerId, inviteLink, normalizeRoomCode } from './room-code';

describe('room codes', () => {
  it('generates 6 characters without look-alikes', () => {
    for (let i = 0; i < 50; i++) {
      const code = generateRoomCode();
      expect(code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    }
  });

  it('normalizes what the player typed', () => {
    expect(normalizeRoomCode(' k7q-f3x ')).toBe('K7QF3X');
    expect(normalizeRoomCode('K7QF3')).toBeNull();
    expect(normalizeRoomCode('K7QF3O')).toBeNull();
  });

  it('builds the broker id and the invite link', () => {
    expect(hostPeerId('K7QF3X')).toBe('dono-da-rua-K7QF3X');
    expect(inviteLink('K7QF3X', 'https://exemplo.github.io/dono-da-rua/?x=1#y')).toBe(
      'https://exemplo.github.io/dono-da-rua/?sala=K7QF3X',
    );
  });
});
