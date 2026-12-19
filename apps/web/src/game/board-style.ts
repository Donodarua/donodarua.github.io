// How the board looks: grid placement, group colors, short names and icons.
// Kept in the web app so the rules engine stays free of presentation details.
import type { Space } from '@dono-da-rua/game-core';

/** Spaces per side, corners included. The classic board has 40 spaces on an 11x11 grid. */
export const GRID = 11;

export interface Cell {
  row: number;
  col: number;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
}

/** Grid cell of a board index. Start is the bottom-right corner and play goes clockwise. */
export function cellOf(index: number): Cell {
  const last = GRID - 1;
  const perSide = last;
  const side = Math.floor(index / perSide);
  const offset = index % perSide;
  const corner = offset === 0;
  switch (side) {
    case 0:
      return { row: last, col: last - offset, side: corner ? 'corner' : 'bottom' };
    case 1:
      return { row: last - offset, col: 0, side: corner ? 'corner' : 'left' };
    case 2:
      return { row: 0, col: offset, side: corner ? 'corner' : 'top' };
    default:
      return { row: offset, col: last, side: corner ? 'corner' : 'right' };
  }
}

export const GROUP_COLORS: Record<string, string> = {
  marrom: '#92400e',
  'azul-claro': '#7dd3fc',
  rosa: '#f472b6',
  laranja: '#fb923c',
  vermelho: '#ef4444',
  amarelo: '#facc15',
  verde: '#22c55e',
  'azul-escuro': '#2563eb',
};

export const GROUP_LABELS: Record<string, string> = {
  marrom: 'Marrom',
  'azul-claro': 'Azul-claro',
  rosa: 'Rosa',
  laranja: 'Laranja',
  vermelho: 'Vermelho',
  amarelo: 'Amarelo',
  verde: 'Verde',
  'azul-escuro': 'Azul-escuro',
};

export function groupColor(group: string): string {
  return GROUP_COLORS[group] ?? '#a8a29e';
}

/** Words dropped when shortening a street name for the small board cells. */
const FILLER = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
const PREFIX = new Set([
  'rua',
  'avenida',
  'travessa',
  'ladeira',
  'largo',
  'praça',
  'alameda',
  'viela',
  'beco',
  'boulevard',
  'morro',
  'ilha',
]);

/** Short label for a board cell, e.g. "Beco do Gato Preto" -> "Gato Preto". */
export function shortName(space: Space): string {
  switch (space.kind) {
    case 'start':
      return 'Largada';
    case 'jail':
      return 'Prisão';
    case 'freeParking':
      return 'Parada Livre';
    case 'goToJail':
      return 'Vá preso';
    case 'card':
      return space.name;
    case 'tax':
      return space.name.replace('Imposto de Renda', 'Imposto').replace('Taxa de Luxo', 'Luxo');
    case 'transit':
      return space.name.replace('Metrô Linha ', 'Linha ');
    case 'utility':
      return space.name.replace('Companhia ', '').replace(' da Cidade', '');
    case 'property': {
      const words = space.name.split(' ');
      const rest = words.filter((w, i) => !(i === 0 && PREFIX.has(w.toLowerCase())) && !FILLER.has(w.toLowerCase()));
      return (rest.length > 0 ? rest : words).join(' ');
    }
  }
}

export function spaceIcon(space: Space): string | null {
  switch (space.kind) {
    case 'start':
      return '🏁';
    case 'jail':
      return '🚔';
    case 'freeParking':
      return '🅿️';
    case 'goToJail':
      return '👮';
    case 'card':
      return space.deck === 'luck' ? '❓' : '⚡';
    case 'tax':
      return '💸';
    case 'transit':
      return '🚇';
    case 'utility':
      return space.name.includes('Águas') ? '💧' : '💡';
    case 'property':
      return null;
  }
}

/**
 * Picture for each street of the classic board, drawn faintly behind its name. Keyed by the last
 * word of the short name, so a renamed prefix ("Rua", "Largo") does not matter.
 */
const PROPERTY_ICONS: Record<string, string> = {
  preto: '🐈‍⬛',
  goteira: '☔',
  varal: '👕',
  fofoca: '🗣️',
  tropeço: '🍌',
  livre: '🍉',
  pastel: '🥟',
  camelô: '🛍️',
  coreto: '🎺',
  boêmios: '🍻',
  chorinho: '🪕',
  ipês: '🌸',
  cinema: '🎬',
  catedral: '⛪',
  galerias: '🖼️',
  café: '☕',
  arquitetos: '📐',
  'beira-mar': '🏖️',
  palmeiras: '🌴',
  mirante: '🔭',
  diamante: '💎',
  magnatas: '🛥️',
};

/** Faint picture behind a street's name, or null for other spaces and unknown streets. */
export function propertyIcon(space: Space): string | null {
  if (space.kind !== 'property') return null;
  const last = shortName(space).split(' ').at(-1)?.toLowerCase() ?? '';
  return PROPERTY_ICONS[last] ?? null;
}

/** Compact money for tiny cells: 1.500 -> "1,5k", 600 -> "600". */
export function compactMoney(value: number): string {
  if (value < 1000) return String(value);
  const k = value / 1000;
  return `${Number.isInteger(k) ? k : k.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`;
}
