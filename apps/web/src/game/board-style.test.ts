import { CLASSIC_BOARD } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { cellOf, compactMoney, GRID, groupColor, GROUP_COLORS, propertyIcon, shortName } from './board-style';

describe('board layout', () => {
  it('places all 40 spaces on distinct border cells', () => {
    const seen = new Set<string>();
    CLASSIC_BOARD.spaces.forEach((_, i) => {
      const { row, col } = cellOf(i);
      const onBorder = row === 0 || col === 0 || row === GRID - 1 || col === GRID - 1;
      expect(onBorder).toBe(true);
      seen.add(`${row},${col}`);
    });
    expect(seen.size).toBe(40);
  });

  it('puts the corners where the classic board has them', () => {
    expect(cellOf(0)).toEqual({ row: 10, col: 10, side: 'corner' });
    expect(cellOf(10)).toEqual({ row: 10, col: 0, side: 'corner' });
    expect(cellOf(20)).toEqual({ row: 0, col: 0, side: 'corner' });
    expect(cellOf(30)).toEqual({ row: 0, col: 10, side: 'corner' });
    expect(CLASSIC_BOARD.spaces[10]?.kind).toBe('jail');
    expect(CLASSIC_BOARD.spaces[30]?.kind).toBe('goToJail');
  });

  it('has a picture for every street and none for other spaces', () => {
    const icons = new Set<string>();
    for (const space of CLASSIC_BOARD.spaces) {
      const icon = propertyIcon(space);
      if (space.kind === 'property') {
        expect(icon, space.name).not.toBeNull();
        icons.add(icon!);
      } else {
        expect(icon).toBeNull();
      }
    }
    // Every street gets its own picture.
    expect(icons.size).toBe(CLASSIC_BOARD.spaces.filter((s) => s.kind === 'property').length);
  });

  it('has a color for every property group', () => {
    for (const space of CLASSIC_BOARD.spaces) {
      if (space.kind === 'property') expect(GROUP_COLORS[space.group]).toBe(groupColor(space.group));
    }
  });

  it('shortens names for the small cells', () => {
    const names = CLASSIC_BOARD.spaces.map(shortName);
    expect(names[1]).toBe('Gato Preto');
    expect(names[39]).toBe('Magnatas');
    for (const name of names) expect(name.length).toBeLessThanOrEqual(16);
  });

  it('formats compact money', () => {
    expect(compactMoney(600)).toBe('600');
    expect(compactMoney(2000)).toBe('2k');
    expect(compactMoney(1500)).toBe('1,5k');
  });
});
