// Reactions that are on screen right now. Timed by when this device received them (clocks differ
// between devices), and the ones already in the view when the game screen opens are not replayed.
import { useEffect, useRef, useState } from 'react';
import { playSound } from '../game/sound';
import { REACTION_SHOW_MS, type Reaction } from '../net/protocol';

export function useLiveReactions(reactions: Reaction[]): Reaction[] {
  const seen = useRef<Set<string> | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const [live, setLive] = useState<Reaction[]>([]);

  if (seen.current === null) seen.current = new Set(reactions.map((r) => r.id));

  useEffect(() => {
    const known = seen.current;
    if (!known) return;
    const fresh = reactions.filter((r) => !known.has(r.id));
    if (fresh.length === 0) return;
    fresh.forEach((r) => known.add(r.id));
    setLive((list) => [...list, ...fresh]);
    playSound('pop');
    const ids = new Set(fresh.map((r) => r.id));
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setLive((list) => list.filter((r) => !ids.has(r.id)));
    }, REACTION_SHOW_MS);
    timers.current.add(timer);
  }, [reactions]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  return live;
}
