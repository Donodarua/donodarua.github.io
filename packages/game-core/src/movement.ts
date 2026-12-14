// Moving around the board and resolving the space a player lands on (rent, taxes, cards, jail).
import {
  alivePlayers,
  boardSize,
  countOwnedOfKind,
  emit,
  findPlayer,
  getOwnable,
  getProp,
  getSpace,
  isOwnable,
  jailIndex,
  ownedSpaces,
  ownsWholeGroup,
  RuleError,
  type Ctx,
} from './helpers';
import { cityRentMultiplier, cityStartMultiplier, cityTaxWaived } from './city';
import { requireCurrent, requirePhase } from './guards';
import { DEFAULT_CONFIG } from './config';
import { charge, credit } from './money';
import type { CardDefinition, CardEffect, DeckKind, GameState, PlayerId } from './types';

/** Rent owed by someone landing on `index`. 0 if unowned or mortgaged. */
export function rentFor(state: GameState, index: number, diceTotal: number): number {
  return baseRentFor(state, index, diceTotal) * cityRentMultiplier(state, index);
}

function baseRentFor(state: GameState, index: number, diceTotal: number): number {
  const space = getOwnable(state, index);
  const prop = getProp(state, index);
  if (prop.owner === null || prop.mortgaged) return 0;
  const owner = prop.owner;

  switch (space.kind) {
    case 'property': {
      if (prop.level > 0) return space.rents[prop.level] ?? 0;
      const base = space.rents[0] ?? 0;
      return ownsWholeGroup(state, owner, space.group) ? base * 2 : base;
    }
    case 'transit': {
      const table = state.ruleset.board.transitRents;
      const count = Math.min(countOwnedOfKind(state, owner, 'transit'), table.length);
      return table[count - 1] ?? 0;
    }
    case 'utility': {
      const table = state.ruleset.board.utilityMultipliers;
      const count = Math.min(countOwnedOfKind(state, owner, 'utility'), table.length);
      return (table[count - 1] ?? 0) * diceTotal;
    }
  }
}

/** Moves `steps` spaces (negative = backwards). Passing the start going forward pays the bonus. */
export function moveSteps(ctx: Ctx, playerId: PlayerId, steps: number): void {
  const state = ctx.state;
  const player = findPlayer(state, playerId);
  const size = boardSize(state);
  const from = player.position;
  const to = (((from + steps) % size) + size) % size;

  if (steps > 0 && from + steps >= size) {
    const exact = to === 0;
    const pass =
      state.config.passStartAmount * (exact && state.config.houseRules.doubleOnExactStart ? 2 : 1) * cityStartMultiplier(state);
    // Games saved before the bonus existed get the default.
    const bonus = exact ? (state.config.exactStartBonus ?? DEFAULT_CONFIG.exactStartBonus) : 0;
    credit(ctx, playerId, pass + bonus);
    emit(
      ctx,
      bonus > 0 ? { type: 'passedStart', playerId, amount: pass + bonus, bonus } : { type: 'passedStart', playerId, amount: pass },
    );
  }

  player.position = to;
  emit(ctx, { type: 'moved', playerId, from, to });
  resolveLanding(ctx, playerId);
}

/** Moves forward until reaching `target`. */
export function moveForwardTo(ctx: Ctx, playerId: PlayerId, target: number): void {
  const size = boardSize(ctx.state);
  const from = findPlayer(ctx.state, playerId).position;
  const steps = (((target - from) % size) + size) % size;
  moveSteps(ctx, playerId, steps === 0 ? size : steps);
}

export function sendToJail(ctx: Ctx, playerId: PlayerId): void {
  const state = ctx.state;
  const player = findPlayer(state, playerId);
  player.position = jailIndex(state);
  player.inJail = true;
  player.jailAttempts = 0;
  if (state.players[state.currentPlayer]?.id === playerId) {
    state.turn.canRollAgain = false;
    state.turn.doublesInRow = 0;
  }
  emit(ctx, { type: 'wentToJail', playerId });
}

export function leaveJail(ctx: Ctx, playerId: PlayerId, how: 'doubles' | 'fine' | 'card'): void {
  const player = findPlayer(ctx.state, playerId);
  player.inJail = false;
  player.jailAttempts = 0;
  emit(ctx, { type: 'leftJail', playerId, how });
}

export function resolveLanding(ctx: Ctx, playerId: PlayerId): void {
  const state = ctx.state;
  const player = findPlayer(state, playerId);
  const index = player.position;
  const space = getSpace(state, index);

  switch (space.kind) {
    case 'start':
      return;
    case 'jail':
      // No "just visiting": landing here means going to jail (REGRAS.md 7).
      sendToJail(ctx, playerId);
      return;
    case 'freeParking': {
      if (state.config.houseRules.freeParkingJackpot && state.freeParkingPot > 0) {
        const amount = state.freeParkingPot;
        state.freeParkingPot = 0;
        credit(ctx, playerId, amount);
        emit(ctx, { type: 'received', playerId, amount, reason: 'freeParking' });
      }
      return;
    }
    case 'goToJail':
      sendToJail(ctx, playerId);
      return;
    case 'tax':
      // Tax holiday (city event, REGRAS.md 18): nothing to pay.
      if (cityTaxWaived(state)) return;
      charge(ctx, playerId, null, space.amount, 'tax', { penalty: true });
      return;
    case 'card':
      drawCard(ctx, playerId, space.deck);
      return;
    default:
      break;
  }

  if (!isOwnable(space)) return;
  const prop = getProp(state, index);
  if (prop.owner === null) {
    state.pendingBuy = index;
    return;
  }
  if (prop.owner === playerId || prop.mortgaged) return;
  const owner = findPlayer(state, prop.owner);
  if (owner.bankrupt) return;
  if (state.config.houseRules.noRentWhileOwnerJailed && owner.inJail) return;
  const rent = rentFor(state, index, state.turn.lastDiceTotal);
  charge(ctx, playerId, owner.id, rent, 'rent', { penalty: true });
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export function findCard(state: GameState, cardId: string): { deck: DeckKind; card: CardDefinition } {
  for (const deck of ['luck', 'setback'] as const) {
    const card = state.ruleset.decks[deck].find((c) => c.id === cardId);
    if (card) return { deck, card };
  }
  throw new Error(`Unknown card ${cardId}`);
}

/** Puts a held "get out of jail" card back at the bottom of its deck. */
export function returnCardToDeck(state: GameState, cardId: string): void {
  const { deck } = findCard(state, cardId);
  state.decks[deck].push(cardId);
}

export function drawCard(ctx: Ctx, playerId: PlayerId, deck: DeckKind): void {
  const state = ctx.state;
  const cardId = state.decks[deck].shift();
  if (cardId === undefined) return;
  const { card } = findCard(state, cardId);
  emit(ctx, { type: 'cardDrawn', playerId, deck, cardId });

  if (card.effect.type === 'jailFree') {
    findPlayer(state, playerId).jailFreeCards.push(cardId);
    return;
  }
  state.decks[deck].push(cardId);
  if (card.effect.type === 'choice') {
    // The turn waits for the player to choose (chooseCard).
    state.pendingCard = { playerId, cardId };
    return;
  }
  applyCardEffect(ctx, playerId, card.effect);
}

/** The player picks an option of the card that is waiting for a choice. */
export function chooseCard(ctx: Ctx, actorId: PlayerId, option: 0 | 1): void {
  const state = ctx.state;
  requireCurrent(state, actorId);
  requirePhase(state, 'cardChoice');
  const pending = state.pendingCard;
  if (!pending || pending.playerId !== actorId) throw new RuleError('WRONG_PHASE', 'Não há carta para escolher.');
  if (option !== 0 && option !== 1) throw new RuleError('BAD_OPTION', 'Escolha uma das opções da carta.');
  const { card } = findCard(state, pending.cardId);
  if (card.effect.type !== 'choice') throw new Error('Pending card without a choice');
  state.pendingCard = null;
  emit(ctx, { type: 'cardChoice', playerId: actorId, cardId: pending.cardId, option });
  applyCardEffect(ctx, actorId, card.effect.options[option].effect);
}

/** The nearest living player ahead on the board (not on the same space), or null. */
export function nearestAhead(state: GameState, playerId: PlayerId): PlayerId | null {
  const size = boardSize(state);
  const from = findPlayer(state, playerId).position;
  let best: { id: PlayerId; distance: number } | null = null;
  for (const other of alivePlayers(state)) {
    if (other.id === playerId) continue;
    const distance = (((other.position - from) % size) + size) % size;
    if (distance === 0) continue;
    if (!best || distance < best.distance) best = { id: other.id, distance };
  }
  return best?.id ?? null;
}

function applyCardEffect(ctx: Ctx, playerId: PlayerId, effect: CardEffect): void {
  const state = ctx.state;
  const others = () => alivePlayers(state).filter((p) => p.id !== playerId);

  switch (effect.type) {
    case 'receive':
      credit(ctx, playerId, effect.amount);
      emit(ctx, { type: 'received', playerId, amount: effect.amount, reason: 'card' });
      return;
    case 'pay':
      charge(ctx, playerId, null, effect.amount, 'card', { penalty: true });
      return;
    case 'receiveFromEach':
      for (const other of others()) {
        charge(ctx, other.id, playerId, effect.amount, 'card', { penalty: false });
      }
      return;
    case 'payEach':
      for (const other of others()) {
        charge(ctx, playerId, other.id, effect.amount, 'card', { penalty: true });
      }
      return;
    case 'advanceTo':
      moveForwardTo(ctx, playerId, effect.space);
      return;
    case 'advanceToNearest': {
      const target = nearestOfKind(state, findPlayer(state, playerId).position, effect.kind);
      if (target !== null) moveForwardTo(ctx, playerId, target);
      return;
    }
    case 'moveBy':
      moveSteps(ctx, playerId, effect.steps);
      return;
    case 'goToJail':
      sendToJail(ctx, playerId);
      return;
    case 'jailFree':
      return;
    case 'repairs': {
      let houses = 0;
      let hotels = 0;
      for (const index of ownedSpaces(state, playerId)) {
        const level = getProp(state, index).level;
        if (level === 5) hotels += 1;
        else houses += level;
      }
      const total = houses * effect.perHouse + hotels * effect.perHotel;
      charge(ctx, playerId, null, total, 'card', { penalty: true });
      return;
    }
    case 'choice':
      // Never nested: a choice card waits in drawCard.
      return;
    case 'collectFromAhead': {
      const ahead = nearestAhead(state, playerId);
      if (ahead) charge(ctx, ahead, playerId, effect.amount, 'card', { penalty: false });
      return;
    }
    case 'payToAhead': {
      const ahead = nearestAhead(state, playerId);
      if (ahead) charge(ctx, playerId, ahead, effect.amount, 'card', { penalty: true });
      return;
    }
    case 'receivePerProperty': {
      const total = ownedSpaces(state, playerId).length * effect.amount;
      if (total > 0) {
        credit(ctx, playerId, total);
        emit(ctx, { type: 'received', playerId, amount: total, reason: 'card' });
      }
      return;
    }
    case 'payPerProperty': {
      const total = ownedSpaces(state, playerId).length * effect.amount;
      if (total > 0) charge(ctx, playerId, null, total, 'card', { penalty: true });
      return;
    }
  }
}

function nearestOfKind(state: GameState, from: number, kind: 'transit' | 'utility'): number | null {
  const size = boardSize(state);
  for (let step = 1; step <= size; step++) {
    const index = (from + step) % size;
    if (getSpace(state, index).kind === kind) return index;
  }
  return null;
}
