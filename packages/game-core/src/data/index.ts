import type { Ruleset } from '../types';
import { CLASSIC_BOARD } from './board-classic';
import { CLASSIC_DECKS } from './cards-classic';

export { CLASSIC_BOARD, CLASSIC_DECKS };

export const CLASSIC_RULESET: Ruleset = {
  board: CLASSIC_BOARD,
  decks: CLASSIC_DECKS,
};
