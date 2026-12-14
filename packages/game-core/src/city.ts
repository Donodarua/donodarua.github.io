// City events (house rule, REGRAS.md 18): every few rounds something happens in the city and
// changes one rule until the next round starts. Drawn with the game's seeded generator.
import { emit, type Ctx } from './helpers';
import { nextRandom } from './rng';
import type { CityEvent, CityEventId, GameState } from './types';

/** A city event starts at the start of every round that is a multiple of this. */
export const CITY_EVENT_EVERY = 4;
/** How many rounds an event lasts. */
export const CITY_EVENT_ROUNDS = 1;

const EVENT_IDS: readonly CityEventId[] = ['festival', 'metroStrike', 'blackout', 'taxHoliday', 'bonus'];

export function cityEventsOn(state: GameState): boolean {
  return state.config.houseRules.cityEvents === true;
}

function activeEvent(state: GameState): CityEvent | null {
  return state.cityEvent?.event ?? null;
}

/** Called when a new round starts: ends the running event and maybe draws a new one. */
export function startRoundCityEvent(ctx: Ctx): void {
  const state = ctx.state;
  if (!cityEventsOn(state)) return;
  const running = state.cityEvent;
  if (running && state.round >= running.untilRound) {
    state.cityEvent = null;
    emit(ctx, { type: 'cityEventEnded', event: running.event });
  }
  if (state.round % CITY_EVENT_EVERY !== 0 || state.cityEvent) return;
  const id = EVENT_IDS[Math.floor(nextRandom(state) * EVENT_IDS.length)] ?? 'bonus';
  let event: CityEvent;
  if (id === 'festival') {
    const groups = [...new Set(state.ruleset.board.spaces.flatMap((s) => (s.kind === 'property' ? [s.group] : [])))];
    const group = groups[Math.floor(nextRandom(state) * groups.length)] ?? groups[0] ?? '';
    event = { id: 'festival', group };
  } else {
    event = { id };
  }
  const untilRound = state.round + CITY_EVENT_ROUNDS;
  state.cityEvent = { event, untilRound };
  emit(ctx, { type: 'cityEventStarted', event, untilRound });
}

/** Multiplier on the rent of this space while the current event lasts (1 = no change). */
export function cityRentMultiplier(state: GameState, index: number): number {
  const event = activeEvent(state);
  if (!event) return 1;
  const space = state.ruleset.board.spaces[index];
  if (!space) return 1;
  if (event.id === 'festival' && space.kind === 'property' && space.group === event.group) return 2;
  if (event.id === 'metroStrike' && space.kind === 'transit') return 0;
  if (event.id === 'blackout' && space.kind === 'utility') return 0;
  return 1;
}

export function cityTaxWaived(state: GameState): boolean {
  return activeEvent(state)?.id === 'taxHoliday';
}

/** Multiplier on what passing the start pays. */
export function cityStartMultiplier(state: GameState): number {
  return activeEvent(state)?.id === 'bonus' ? 2 : 1;
}
