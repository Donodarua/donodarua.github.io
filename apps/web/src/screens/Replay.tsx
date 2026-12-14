// Watches a recorded game again, step by step (the recording is replayed by game-core).
import { replayGame, ReplayError, type GameEvent, type ReplayStep } from '@dono-da-rua/game-core';
import { useEffect, useMemo, useState } from 'react';
import { Board } from '../components/board/Board';
import { EventText, eventRowClass } from '../components/game/EventText';
import { CityEventBanner } from '../components/game/Overtime';
import { PlayersBar } from '../components/game/PlayersBar';
import { Retrospective } from '../components/game/Retrospective';
import { playerLooks } from '../game/players';
import { useAnimatedGame } from '../hooks/useAnimatedGame';
import type { LobbyView } from '../net/protocol';
import type { GameRecording } from '../net/recording';

/** Time between steps when playing on its own. */
const AUTOPLAY_MS = 1_400;

interface ReplayProps {
  recording: GameRecording;
  onClose: () => void;
}

export function Replay({ recording, onClose }: ReplayProps) {
  const replay = useMemo((): { steps: ReplayStep[]; error: string | null } => {
    try {
      return { steps: replayGame(recording.initial, recording.actions), error: null };
    } catch (error) {
      if (error instanceof ReplayError) {
        // Show what could be replayed up to the broken action.
        const steps = replayGame(recording.initial, recording.actions.slice(0, error.index));
        return { steps, error: error.message };
      }
      return { steps: [{ action: null, state: recording.initial, events: [] }], error: 'Gravação com defeito.' };
    }
  }, [recording]);
  const { steps } = replay;
  const last = steps.length - 1;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  // Animate only single steps forward; jumps show the state as is.
  const [feed, setFeed] = useState<{ log: GameEvent[]; logSeq: number }>({ log: [], logSeq: 0 });

  const goTo = (next: number) => {
    const target = Math.max(0, Math.min(last, next));
    const events = target === index + 1 ? steps[target]!.events : [];
    setFeed((f) => ({ log: [...f.log, ...events].slice(-200), logSeq: f.logSeq + events.length }));
    setIndex(target);
  };

  const state = steps[index]!.state;
  const anim = useAnimatedGame({ game: state, log: feed.log, logSeq: feed.logSeq });
  const lobby = useMemo(
    (): LobbyView => ({
      code: '',
      config: recording.initial.config,
      started: true,
      takeoverSec: null,
      idleSec: null,
      players: recording.players.map((p) => ({
        id: p.id,
        profile: p.profile,
        online: true,
        isHost: false,
        voiceId: null,
        inVoice: false,
        bot: p.bot ? 'medium' : null,
        substitute: false,
        takeoverAt: null,
        idle: false,
      })),
    }),
    [recording],
  );
  const looks = useMemo(() => playerLooks(state, lobby), [state, lobby]);

  useEffect(() => {
    if (!playing) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    if (anim.animating) return;
    const timer = window.setTimeout(() => goTo(index + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, index, anim.animating, last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goTo(index + 1);
      else if (e.key === 'ArrowLeft') goTo(index - 1);
      else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const stepEvents = steps[index]!.events;
  const actor = steps[index]!.action?.playerId;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-3 px-3 py-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-amber-400">🎬 Gravação da partida</h1>
        <button type="button" onClick={onClose} className="min-h-11 rounded-xl bg-stone-700 px-4">
          Fechar
        </button>
      </header>
      {replay.error && <p className="rounded-xl bg-red-950 p-3 text-sm text-red-200">⚠️ {replay.error}</p>}
      <CityEventBanner state={state} />
      <PlayersBar state={state} myId="" looks={looks} pops={anim.pops} reactions={[]} onPick={() => undefined} />
      <Board state={state} looks={looks} positions={anim.positions} onSpaceTap={() => undefined} reserve={200}>
        <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center text-sm">
          <p className="font-bold text-amber-300">Rodada {state.round}</p>
          {actor && <p className="text-stone-300">Jogada de {looks.get(actor)?.name ?? '?'}</p>}
          {anim.dice && <p className="text-2xl">🎲 {anim.dice.values.join(' + ')}</p>}
        </div>
      </Board>

      <div className="flex flex-col gap-2 rounded-2xl bg-stone-800 p-3">
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          onChange={(e) => goTo(Number(e.target.value))}
          aria-label="Passo da gravação"
          className="w-full accent-amber-400"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-stone-400">
            Passo {index} de {last}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={() => goTo(0)} className="min-h-11 min-w-11 rounded-xl bg-stone-700" aria-label="Início">
              ⏮
            </button>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              className="min-h-11 min-w-11 rounded-xl bg-stone-700"
              aria-label="Voltar um passo"
            >
              ◀
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="min-h-11 min-w-14 rounded-xl bg-amber-400 font-bold text-stone-900"
              aria-label={playing ? 'Pausar' : 'Reproduzir'}
            >
              {playing ? '⏸' : '▶'}
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              className="min-h-11 min-w-11 rounded-xl bg-stone-700"
              aria-label="Avançar um passo"
            >
              ▶|
            </button>
            <button type="button" onClick={() => goTo(last)} className="min-h-11 min-w-11 rounded-xl bg-stone-700" aria-label="Fim">
              ⏭
            </button>
          </div>
        </div>
        <ol className="flex flex-col gap-1 text-sm">
          {stepEvents.length === 0 && (
            <li className="text-stone-400">{index === 0 ? 'Começo da partida.' : 'Nada aconteceu neste passo.'}</li>
          )}
          {stepEvents.map((event, i) => (
            <li key={i} className={`rounded-lg bg-stone-900/60 px-3 py-1.5 ${eventRowClass(state, event)}`}>
              <EventText state={state} event={event} />
            </li>
          ))}
        </ol>
      </div>
      {state.status === 'finished' && <Retrospective state={state} looks={looks} />}
    </main>
  );
}
