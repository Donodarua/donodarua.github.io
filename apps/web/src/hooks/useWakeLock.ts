// Keeps the host's screen on while it hosts a room (Screen Wake Lock API).
// The browser drops the lock when the tab is hidden, so it is requested again on return.
import { useEffect, useState } from 'react';

export type WakeLockStatus = 'off' | 'active' | 'unsupported' | 'failed' | 'released';

export function useWakeLock(enabled: boolean): { status: WakeLockStatus; hidden: boolean } {
  const [status, setStatus] = useState<WakeLockStatus>('off');
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);

  useEffect(() => {
    if (!enabled) {
      setStatus('off');
      return;
    }
    if (!('wakeLock' in navigator)) {
      setStatus('unsupported');
      return;
    }

    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = async () => {
      if (document.hidden) return;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void lock.release();
          return;
        }
        sentinel = lock;
        setStatus('active');
        lock.addEventListener('release', () => {
          if (!cancelled) setStatus('released');
        });
      } catch {
        if (!cancelled) setStatus('failed');
      }
    };

    const onVisibility = () => {
      setHidden(document.hidden);
      if (!document.hidden && (sentinel === null || sentinel.released)) void request();
    };

    void request();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel && !sentinel.released) void sentinel.release();
    };
  }, [enabled]);

  return { status, hidden };
}
