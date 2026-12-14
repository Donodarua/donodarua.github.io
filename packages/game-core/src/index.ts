// Public entry point of the rules engine. Pure TypeScript: no DOM, no network.

export const GAME_NAME = 'Dono da Rua';

export const CURRENCY_NAME = 'Dóla';
export const CURRENCY_NAME_PLURAL = 'Dólas';
export const CURRENCY_SYMBOL = 'D$';

export * from './types';
export { applyAction, type ApplyOptions } from './engine';
export { createGame, type CreateGameOptions, type NewPlayer } from './setup';
export {
  createConfig,
  DEFAULT_CONFIG,
  JAIL_TURNS_BEFORE_FINE,
  MAX_JAIL_ATTEMPTS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type ConfigOverrides,
} from './config';
export { CLASSIC_BOARD, CLASSIC_DECKS, CLASSIC_RULESET } from './data';
export {
  bankSaleValue,
  baseRent,
  debtsOf,
  getPhase,
  groupSpaces,
  isOwnable,
  jailIndex,
  liquidationValue,
  ownedSpaces,
  ownsWholeGroup,
  penaltyMultiplier,
  mortgageInterest,
  mortgageValue,
  netWorth,
  unmortgageCost,
} from './helpers';
export { rentFor } from './movement';
export {
  ACHIEVEMENTS,
  COMEBACK_CASH,
  EMPTY_STATS,
  emptyCareer,
  findAchievement,
  normalizeCareer,
  observeGame,
  type AchievementDefinition,
  type AchievementRarity,
  type CareerRecord,
  type CareerStats,
  type GameTally,
  type ObserveResult,
} from './career';
export {
  BOT_LEVELS,
  botReserve,
  botValueOf,
  decideBotAction,
  pendingVoters,
  positionValue,
  tradeGain,
  tradeKey,
  waitingFor,
  type BotLevel,
  type BotOptions,
} from './bot';
export { replayGame, ReplayError, type ReplayStep } from './replay';
export { publicState, reseed, type RecordedAction } from './secrets';
export {
  assetsValue,
  emptyChronicle,
  highlights,
  recordChronicle,
  type Chronicle,
  type ChronicleDeal,
  type ChronicleRent,
  type Highlight,
} from './chronicle';
