import type { GameConfig, HouseRules, OvertimeConfig } from './types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const MAX_LEVEL = 5; // hotel
export const DOUBLES_TO_JAIL = 3;
export const MAX_JAIL_ATTEMPTS = 3;
/** Failed rolls in jail before the fine may be paid (REGRAS.md 7). */
export const JAIL_TURNS_BEFORE_FINE = 2;

export const DEFAULT_CONFIG: GameConfig = {
  startingMoney: 15_000,
  passStartAmount: 2_000,
  exactStartBonus: 1_000,
  jailFine: 500,
  houseRules: {
    freeParkingJackpot: false,
    doubleOnExactStart: false,
    noRentWhileOwnerJailed: false,
    shortModeRounds: null,
    cityEvents: false,
  },
  overtime: {
    enabled: true,
    rounds: 10,
    multiplier: 2,
  },
};

export interface ConfigOverrides {
  startingMoney?: number;
  passStartAmount?: number;
  exactStartBonus?: number;
  jailFine?: number;
  houseRules?: Partial<HouseRules>;
  overtime?: Partial<OvertimeConfig>;
}

/** Builds a full config from the defaults plus the host's choices, and validates it. */
export function createConfig(overrides: ConfigOverrides = {}): GameConfig {
  const config: GameConfig = {
    startingMoney: overrides.startingMoney ?? DEFAULT_CONFIG.startingMoney,
    passStartAmount: overrides.passStartAmount ?? DEFAULT_CONFIG.passStartAmount,
    exactStartBonus: overrides.exactStartBonus ?? DEFAULT_CONFIG.exactStartBonus,
    jailFine: overrides.jailFine ?? DEFAULT_CONFIG.jailFine,
    houseRules: { ...DEFAULT_CONFIG.houseRules, ...overrides.houseRules },
    overtime: { ...DEFAULT_CONFIG.overtime, ...overrides.overtime },
  };
  validateConfig(config);
  return config;
}

function isPositiveInt(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

export function validateConfig(config: GameConfig): void {
  const problems: string[] = [];
  if (!isPositiveInt(config.startingMoney)) problems.push('startingMoney');
  if (!Number.isInteger(config.passStartAmount) || config.passStartAmount < 0) problems.push('passStartAmount');
  if (!Number.isInteger(config.exactStartBonus) || config.exactStartBonus < 0) problems.push('exactStartBonus');
  if (!Number.isInteger(config.jailFine) || config.jailFine < 0) problems.push('jailFine');
  const short = config.houseRules.shortModeRounds;
  if (short !== null && !isPositiveInt(short)) problems.push('houseRules.shortModeRounds');
  if (!isPositiveInt(config.overtime.rounds)) problems.push('overtime.rounds');
  if (!isPositiveInt(config.overtime.multiplier)) problems.push('overtime.multiplier');
  if (problems.length > 0) {
    throw new Error(`Invalid game config: ${problems.join(', ')}`);
  }
}
