// Takes a snapshot when this player leaves (tab hidden, connection lost) and builds the
// "Enquanto você estava fora" summary when they are back.
import { useEffect, useRef, useState } from 'react';
import { summarize, takeSnapshot, type AwaySnapshot, type AwaySummary } from '../game/away-summary';
import type { SessionView } from '../net/session';

export function useAwaySummary(view: SessionView): [AwaySummary | null, () => void] {
  const [summary, setSummary] = useState<AwaySummary | null>(null);
  const snapshot = useRef<AwaySnapshot | null>(null);
  const latest = useRef(view);
  latest.current = view;

  useEffect(() => {
    const leave = () => {
      const v = latest.current;
      if (snapshot.current || !v.game || !v.myId) return;
      snapshot.current = takeSnapshot(v.game, v.myId, v.logSeq, Date.now());
    };
    const back = () => {
      const v = latest.current;
      const snap = snapshot.current;
      if (!snap || document.hidden || v.status !== 'open' || !v.game || !v.myId) return;
      snapshot.current = null;
      const result = summarize(snap, v.game, v.myId, v.log, v.logSeq, Date.now());
      if (result) setSummary(result);
    };
    const onVisibility = () => (document.hidden ? leave() : back());
    if (view.status === 'hostLost') leave();
    else if (view.status === 'open') back();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [view.status]);

  return [summary, () => setSummary(null)];
}
