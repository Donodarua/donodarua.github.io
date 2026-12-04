import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE } from './catalog';
import { resolveColor, validateProfile } from './validate';

const valid = { ...DEFAULT_PROFILE, name: 'Ana' };

describe('validateProfile', () => {
  it('accepts a valid profile and trims the name', () => {
    const result = validateProfile({ ...valid, name: '  Ana   Maria ' });
    expect(result).toEqual({ ok: true, profile: { ...valid, name: 'Ana Maria' } });
  });

  it('refuses an empty or too long name', () => {
    expect(validateProfile({ ...valid, name: '   ' }).ok).toBe(false);
    expect(validateProfile({ ...valid, name: 'x'.repeat(21) }).ok).toBe(false);
  });

  it('refuses ids that are not in the catalog', () => {
    expect(validateProfile({ ...valid, pawnId: 'tank' }).ok).toBe(false);
    expect(validateProfile({ ...valid, avatar: { kind: 'preset', id: 'nope' } }).ok).toBe(false);
  });

  it('refuses locked items until the achievement is earned', () => {
    const locked = { ...valid, titleId: 'tycoon' };
    expect(validateProfile(locked)).toEqual({ ok: false, message: 'Título ainda bloqueado.' });
    expect(validateProfile(locked, ['first-win']).ok).toBe(true);
  });

  it('accepts a small photo and refuses a big or malformed one', () => {
    const small = `data:image/webp;base64,${'A'.repeat(20_000)}`;
    const big = `data:image/webp;base64,${'A'.repeat(60_000)}`;
    expect(validateProfile({ ...valid, avatar: { kind: 'photo', dataUrl: small } }).ok).toBe(true);
    expect(validateProfile({ ...valid, avatar: { kind: 'photo', dataUrl: big } }).ok).toBe(false);
    expect(validateProfile({ ...valid, avatar: { kind: 'photo', dataUrl: 'javascript:alert(1)' } }).ok).toBe(false);
  });

  it('refuses garbage', () => {
    expect(validateProfile(null).ok).toBe(false);
    expect(validateProfile('Ana').ok).toBe(false);
  });
});

describe('resolveColor', () => {
  it('keeps a free color and replaces a taken one with the next free', () => {
    expect(resolveColor('blue', ['red'])).toBe('blue');
    expect(resolveColor('red', ['red', 'blue'])).toBe('green');
  });
});
