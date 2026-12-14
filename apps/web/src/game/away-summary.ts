// "Enquanto você estava fora": what changed for this player while the tab was hidden or the
// connection was down. Built from a snapshot taken when they left and the state when they come back.
import { ownedSpaces, type GameEvent, type GameState } from '@dono-da-rua/game-core';

/** Short absences (a quick look at another app) do not get a summary. */
export const AWAY_MIN_MS = 20_000;
export const AWAY_MAX_EVENTS = 12;

export interface AwaySnapshot {
  at: number;
  gameId: string;
  cash: number;
  owned: number[];
  logSeq: number;
}

export interface AwaySummary {
  cashDelta: number;
  gained: number[];
  lost: number[];
  /** The important events since they left (when this device still received them). */
  events: GameEvent[];
}

export function takeSnapshot(state: GameState, myId: string, logSeq: number, at: number): AwaySnapshot | null {
  const me = state.players.find((p) => p.id === myId);
  if (!me || state.status !== 'playing') return null;
  return { at, gameId: state.gameId, cash: me.cash, owned: ownedSpaces(state, myId), logSeq };
}

/** Events worth repeating: money that touched me, and the big moments of the game. */
export function isImportant(event: GameEvent, myId: string): boolean {
  switch (event.type) {
    case 'paid':
      return event.from === myId || event.to === myId;
    case 'received':
    case 'passedStart':
    case 'wentToJail':
      return event.playerId === myId;
    case 'propertyBought':
    case 'bankrupt':
    case 'tradeAccepted':
    case 'auctionEnded':
    case 'overtimeStarted':
    case 'gameOver':
    case 'debtForgiven':
      return true;
    case 'built':
      return true;
    default:
      return false;
  }
}

export function summarize(
  snapshot: AwaySnapshot,
  state: GameState,
  myId: string,
  log: readonly GameEvent[],
  logSeq: number,
  now: number,
): AwaySummary | null {
  if (snapshot.gameId !== state.gameId || now - snapshot.at < AWAY_MIN_MS) return null;
  const me = state.players.find((p) => p.id === myId);
  if (!me) return null;
  const owned = ownedSpaces(state, myId);
  const gained = owned.filter((s) => !snapshot.owned.includes(s));
  const lost = snapshot.owned.filter((s) => !owned.includes(s));
  const fresh = Math.min(Math.max(0, logSeq - snapshot.logSeq), log.length);
  const events = (fresh > 0 ? log.slice(-fresh) : []).filter((e) => isImportant(e, myId)).slice(-AWAY_MAX_EVENTS);
  const cashDelta = me.cash - snapshot.cash;
  if (cashDelta === 0 && gained.length === 0 && lost.length === 0 && events.length === 0) return null;
  return { cashDelta, gained, lost, events };
}
