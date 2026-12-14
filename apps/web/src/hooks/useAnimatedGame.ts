// Plays the animation queue of each new batch of game events. The official state is already
// in place; this only delays what the board shows (pawn positions, dice, card, money pops).
import { jailIndex, type DeckKind, type GameState } from '@dono-da-rua/game-core';
import { useEffect, useRef, useState } from 'react';
import { buildSteps, type AnimStep } from '../game/animation';
import { playSound } from '../game/sound';
import type { SessionView } from '../net/session';

export interface MoneyPop {
  key: number;
  playerId: string;
  amount: number;
}

export interface MoneyFlight {
  key: number;
  from: string | null;
  to: string | null;
  amount: number;
}

export interface ShownCard {
  key: number;
  playerId: string;
  deck: DeckKind;
  cardId: string;
}

export interface AnimatedView {
  positions: Record<string, number>;
  dice: { values: [number, number]; rolling: boolean; playerId: string } | null;
  card: ShownCard | null;
  pops: MoneyPop[];
  flights: MoneyFlight[];
  animating: boolean;
  dismissCard: () => void;
}

const CARD_MS = 4500;
const POP_MS = 1500;
export const FLIGHT_MS = 900;

function realPositions(state: GameState | null): Record<string, number> {
  return Object.fromEntries((state?.players ?? []).map((p) => [p.id, p.position]));
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

export function useAnimatedGame(view: Pick<SessionView, 'game' | 'log' | 'logSeq'>): AnimatedView {
  const state = view.game;
  const [positions, setPositions] = useState(() => realPositions(state));
  const [dice, setDice] = useState<AnimatedView['dice']>(null);
  const [card, setCard] = useState<ShownCard | null>(null);
  const [pops, setPops] = useState<MoneyPop[]>([]);
  const [flights, setFlights] = useState<MoneyFlight[]>([]);
  const [animating, setAnimating] = useState(false);
  const seenSeq = useRef<number | null>(null);
  const run = useRef(0);
  const keys = useRef(0);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const latest = useRef(state);
  latest.current = state;
  const busy = useRef(false);

  useEffect(() => {
    if (!state) return;
    const firstLook = seenSeq.current === null;
    const fresh = firstLook ? 0 : Math.min(view.logSeq - (seenSeq.current ?? 0), view.log.length);
    seenSeq.current = view.logSeq;

    const events = fresh > 0 ? view.log.slice(-fresh) : [];
    const steps = buildSteps(events, {
      boardSize: state.ruleset.board.spaces.length,
      jail: jailIndex(state),
      reducedMotion: reducedMotion(),
    });
    if (steps.length === 0) {
      // A state with nothing to animate (reload, reconnect, a build...): show it as is,
      // unless a batch is still playing; that batch ends on the latest state anyway.
      if (!busy.current) setPositions(realPositions(state));
      return;
    }

    // A new batch replaces whatever is still playing.
    const runId = ++run.current;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    busy.current = true;
    setAnimating(true);
    let index = 0;
    const next = () => {
      if (run.current !== runId) return;
      const step = steps[index++];
      if (!step) {
        busy.current = false;
        setPositions(realPositions(latest.current));
        setDice((d) => (d ? { ...d, rolling: false } : d));
        setAnimating(false);
        return;
      }
      apply(step);
      if (step.ms > 0) later(next, step.ms);
      else next();
    };

    const apply = (step: AnimStep) => {
      switch (step.kind) {
        case 'dice':
          playSound('dice');
          setDice({ values: step.dice, rolling: step.ms > 0, playerId: step.playerId });
          if (step.ms > 0) later(() => setDice({ values: step.dice, rolling: false, playerId: step.playerId }), step.ms);
          break;
        case 'move':
          if (step.sound) playSound(step.sound);
          setPositions((p) => ({ ...p, [step.playerId]: step.to }));
          break;
        case 'card': {
          const shown = { key: ++keys.current, playerId: step.playerId, deck: step.deck, cardId: step.cardId };
          setCard(shown);
          // Outlives the batch on purpose: the card stays up to be read.
          window.setTimeout(() => setCard((c) => (c?.key === shown.key ? null : c)), CARD_MS);
          break;
        }
        case 'money': {
          const pop = { key: ++keys.current, playerId: step.playerId, amount: step.amount };
          setPops((list) => [...list, pop]);
          window.setTimeout(() => setPops((list) => list.filter((p) => p.key !== pop.key)), POP_MS);
          break;
        }
        case 'transfer': {
          const flight = { key: ++keys.current, from: step.from, to: step.to, amount: step.amount };
          setFlights((list) => [...list, flight]);
          window.setTimeout(() => setFlights((list) => list.filter((f) => f.key !== flight.key)), FLIGHT_MS + 100);
          break;
        }
        case 'sound':
          playSound(step.sound);
          break;
      }
    };

    next();
    // The log and logSeq always change together with the state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.logSeq, state]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  return { positions, dice, card, pops, flights, animating, dismissCard: () => setCard(null) };
}
