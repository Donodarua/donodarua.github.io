// Tells the person the game is waiting for them: a sound, a short vibration on phones and,
// while the tab is in the background, a blinking tab title.
import { pendingVoters, waitingFor, type GameState } from '@dono-da-rua/game-core';
import { useEffect, useRef } from 'react';
import { turnAlert, usePref } from '../game/prefs';
import { playSound } from '../game/sound';

const BLINK_MS = 1_000;
export const TURN_TITLE = '🎲 Sua vez! · Dono da Rua';

/** True when the game is waiting for this player (turn, bid, decision, answer or vote). */
export function isWaitingForMe(state: GameState | null, myId: string | null): boolean {
  if (!state || !myId || state.status !== 'playing') return false;
  return waitingFor(state).includes(myId) || pendingVoters(state).includes(myId);
}

export function useTurnAlert(state: GameState | null, myId: string | null, animating: boolean): void {
  const enabled = usePref(turnAlert);
  const mine = isWaitingForMe(state, myId) && !animating;
  const was = useRef(false);

  useEffect(() => {
    const started = mine && !was.current;
    was.current = mine;
    if (!started || !enabled) return;
    playSound('notify');
    try {
      navigator.vibrate?.([120, 60, 120]);
    } catch {
      // Not supported (iPhone, desktop): the sound and the title are enough.
    }
  }, [mine, enabled]);

  useEffect(() => {
    if (!mine || !enabled) return;
    const original = document.title;
    let on = false;
    const tick = () => {
      if (!document.hidden) {
        on = false;
        document.title = original;
        return;
      }
      on = !on;
      document.title = on ? TURN_TITLE : original;
    };
    const id = window.setInterval(tick, BLINK_MS);
    return () => {
      window.clearInterval(id);
      document.title = original;
    };
  }, [mine, enabled]);
}
