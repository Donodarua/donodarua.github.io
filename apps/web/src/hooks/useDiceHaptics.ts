// A short rattle in the hand when this player's dice are thrown, and a tap when they land.
// Phones only (navigator.vibrate); silent when the game sound is off.
import { useEffect, useRef } from 'react';
import { isMuted } from '../game/sound';
import type { AnimatedView } from './useAnimatedGame';

export const ROLL_PATTERN = [18, 40, 18, 40, 18];
export const LAND_PATTERN = [35];

function buzz(pattern: number[]): void {
  if (isMuted()) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not supported (iPhone, desktop): nothing to do.
  }
}

export function useDiceHaptics(dice: AnimatedView['dice'], myId: string | null): void {
  const wasRolling = useRef(false);
  const rolling = dice?.rolling === true;
  const mine = dice !== null && dice.playerId === myId;
  useEffect(() => {
    if (mine && rolling && !wasRolling.current) buzz(ROLL_PATTERN);
    if (mine && !rolling && wasRolling.current) buzz(LAND_PATTERN);
    wasRolling.current = rolling;
  }, [rolling, mine]);
}
