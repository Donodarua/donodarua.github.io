// Decisions taken ahead of time on this device (game sheet, "Neste aparelho"): buy by itself,
// and pass in auctions above a limit. The action goes to the host like a tap would.
import { getPhase, type ActionBody, type GameState } from '@dono-da-rua/game-core';
import { whyNot } from './dry-run';

export interface AutoPrefs {
  autoBuy: boolean;
  /** 0 = pass in every auction; null = off. */
  auctionLimit: number | null;
}

/** Wait a moment so the person sees what is happening before it is decided. */
export const AUTO_DECISION_MS = 900;

/** The action decided ahead of time for this moment, or null. */
export function autoDecision(state: GameState, myId: string, prefs: AutoPrefs): ActionBody | null {
  if (state.status !== 'playing') return null;
  const phase = getPhase(state);

  if (phase === 'buyDecision' && prefs.autoBuy && state.players[state.currentPlayer]?.id === myId) {
    const body: ActionBody = { type: 'buy' };
    return whyNot(state, myId, body) === null ? body : null;
  }

  const auction = state.auction;
  if (phase === 'auction' && prefs.auctionLimit !== null && auction && !auction.closed && auction.bidders[auction.turn] === myId) {
    const nextBid = Math.max(auction.minBid, auction.highBid + 1);
    if (nextBid > prefs.auctionLimit) return { type: 'passBid' };
  }
  return null;
}
