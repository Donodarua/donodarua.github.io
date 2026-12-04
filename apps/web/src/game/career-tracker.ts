// Feeds every game update this device receives into its player's career (statistics and
// achievements). Lives as long as the room, so nothing is missed while the profile screen is open.
import { observeGame, type CareerRecord, type GameState } from '@dono-da-rua/game-core';
import type { Session } from '../net/session';

export interface TrackerCallbacks {
  getRecord: () => CareerRecord;
  onChange: (record: CareerRecord, unlocked: string[]) => void;
}

export function trackCareer(session: Session, callbacks: TrackerCallbacks): () => void {
  let seenSeq = session.getView().logSeq;
  let seenGame: GameState | null = null;

  const check = () => {
    const view = session.getView();
    if (!view.game || !view.myId) {
      seenGame = null;
      seenSeq = view.logSeq;
      return;
    }
    if (view.game === seenGame && view.logSeq === seenSeq) return;
    const fresh = Math.min(view.logSeq - seenSeq, view.log.length);
    const events = fresh > 0 ? view.log.slice(-fresh) : [];
    seenGame = view.game;
    seenSeq = view.logSeq;

    const before = callbacks.getRecord();
    const { record, unlocked } = observeGame(before, view.game, events, view.myId);
    if (record !== before) callbacks.onChange(record, unlocked);
  };

  check();
  return session.subscribe(check);
}
