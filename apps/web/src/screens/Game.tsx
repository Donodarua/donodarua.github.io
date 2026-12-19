// The game screen: players on top, the board with the turn panel in the middle, and the sheets
// (properties, trade, auction, game info) opened from the bottom bar or by the game itself.
import type { ActionBody } from '@dono-da-rua/game-core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Board } from '../components/board/Board';
import { CenterPanel, type GameSheet } from '../components/board/CenterPanel';
import { SpaceSheet } from '../components/board/SpaceSheet';
import { AuctionSheet } from '../components/game/AuctionSheet';
import { EventFeed } from '../components/game/EventFeed';
import { GameInfoSheet } from '../components/game/GameInfoSheet';
import { GameOver } from '../components/game/GameOver';
import { CityEventBanner, OvertimeBanner, OvertimeVote } from '../components/game/Overtime';
import { PlayersBar } from '../components/game/PlayersBar';
import { TakeoverBanner } from '../components/game/TakeoverBanner';
import { PropertiesSheet } from '../components/game/PropertiesSheet';
import { ReactionFloats } from '../components/game/Reactions';
import { TradeSheet } from '../components/game/TradeSheet';
import { playerLooks } from '../game/players';
import { setMusicWanted, unlockAudio } from '../game/sound';
import { EventText, eventRowClass } from '../components/game/EventText';
import { useAnimatedGame } from '../hooks/useAnimatedGame';
import { useLiveReactions } from '../hooks/useLiveReactions';
import { useTurnAlert } from '../hooks/useTurnAlert';
import { useDiceHaptics } from '../hooks/useDiceHaptics';
import { useAwaySummary } from '../hooks/useAwaySummary';
import { AwaySummaryCard } from '../components/game/AwaySummaryCard';
import { TipBanner } from '../components/game/TipBanner';
import { MoneyFlights } from '../components/game/MoneyFlights';
import { AUTO_DECISION_MS, autoDecision } from '../game/auto-decisions';
import { auctionLimit, autoBuy, usePref } from '../game/prefs';
import { isTyping, SHORTCUTS, shortcutFor } from '../game/shortcuts';
import type { HostSession } from '../net/host-session';
import { downloadRecording } from '../net/recording';
import type { Session, SessionView } from '../net/session';

/** Space kept free under the board on a phone: event feed, gaps and the bottom bar. */
const BOTTOM_RESERVE = 64 + 12 + 72 + 12;

interface GameProps {
  view: SessionView;
  session: Session;
  host: HostSession | null;
  sheet: GameSheet | null;
  setSheet: (sheet: GameSheet | null) => void;
  onLeave: () => void;
}

export function Game({ view, session, host, sheet, setSheet, onLeave }: GameProps) {
  const state = view.game;
  const myId = view.myId;
  const looks = useMemo(() => (state ? playerLooks(state, view.lobby) : new Map()), [state, view.lobby]);
  const anim = useAnimatedGame(view);
  const reactions = useLiveReactions(view.reactions);
  const [space, setSpace] = useState<number | null>(null);
  const [owner, setOwner] = useState<string | null>(null);

  useTurnAlert(state, myId, anim.animating);
  useDiceHaptics(anim.dice, myId);
  const [away, closeAway] = useAwaySummary(view);
  const buyAlone = usePref(autoBuy);
  const limit = usePref(auctionLimit);

  useEffect(() => {
    setMusicWanted(true);
    return () => setMusicWanted(false);
  }, []);

  const saveRecording = host
    ? () => {
        const recording = host.getRecording();
        if (recording) downloadRecording(recording);
      }
    : undefined;

  const act = (body: ActionBody) => {
    unlockAudio();
    session.act(body);
  };

  // Open the auction for everyone when one starts (after the pawn arrives), once per auction.
  const auctionKey = state?.auction ? String(state.auction.id) : null;
  const openedAuction = useRef<string | null>(null);
  useEffect(() => {
    if (auctionKey && !anim.animating && openedAuction.current !== auctionKey) {
      openedAuction.current = auctionKey;
      setSheet('auction');
    }
    if (!auctionKey && sheet === 'auction') setSheet(null);
  }, [auctionKey, anim.animating, sheet, setSheet]);

  // Show a trade proposal to the player it is for, once per proposal.
  const trade = state?.trade ?? null;
  const tradeKey = trade ? JSON.stringify(trade) : null;
  const openedTrade = useRef<string | null>(null);
  useEffect(() => {
    if (tradeKey && trade?.to === myId && openedTrade.current !== tradeKey) {
      openedTrade.current = tradeKey;
      setSheet('trade');
    }
  }, [tradeKey, trade?.to, myId, setSheet]);

  // Decisions taken ahead of time on this device (buy alone, pass in auctions above a limit).
  useEffect(() => {
    if (!state || !myId || anim.animating) return;
    const body = autoDecision(state, myId, { autoBuy: buyAlone, auctionLimit: limit });
    if (!body) return;
    const timer = window.setTimeout(() => act(body), AUTO_DECISION_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, myId, anim.animating, buyAlone, limit]);

  // Keyboard shortcuts on a computer (game/shortcuts.ts).
  const keyState = useRef({ state, myId, sheet, space, animating: anim.animating, act, setSheet });
  keyState.current = { state, myId, sheet, space, animating: anim.animating, act, setSheet };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyState.current;
      if (!k.state || !k.myId || e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping(e.target)) return;
      // Enter and Space on a focused button already press it.
      if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLElement && e.target.closest('button, a, summary')) return;
      const result = shortcutFor(e.key, k.state, k.myId);
      if (!result) return;
      if (result.kind === 'sheet') {
        e.preventDefault();
        k.setSheet(k.sheet === result.sheet ? null : result.sheet);
        return;
      }
      if (k.sheet !== null || k.space !== null || k.animating) return;
      e.preventDefault();
      k.act(result.body);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!state || !myId) return null;

  const players = (vertical: boolean) => (
    <PlayersBar
      state={state}
      myId={myId}
      looks={looks}
      pops={anim.pops}
      reactions={reactions}
      vertical={vertical}
      onPick={(id) => {
        setOwner(id);
        setSheet('properties');
      }}
    />
  );

  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
      <div className="mx-auto flex w-full flex-col gap-3 lg:max-w-[calc(100dvh-10rem)]">
        {/* On a computer the players move to the side column, so the board can grow. */}
        <div className="lg:hidden">{players(false)}</div>
        <OvertimeBanner state={state} />
        <CityEventBanner state={state} />
        <TipBanner state={state} myId={myId} hidden={anim.animating || anim.card !== null} />
        <TakeoverBanner
          state={state}
          myId={myId}
          looks={looks}
          takeoverSec={view.lobby?.takeoverSec ?? null}
          idleSec={view.lobby?.idleSec ?? null}
        />
        {trade && trade.from !== myId && trade.to !== myId && sheet !== 'trade' && (
          <button
            type="button"
            onClick={() => setSheet('trade')}
            className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-emerald-950 px-3 py-2 text-left text-sm text-emerald-100"
          >
            <span>
              🤝 {looks.get(trade.from)?.name ?? '?'} está negociando com {looks.get(trade.to)?.name ?? '?'}
            </span>
            <span className="shrink-0 rounded-lg bg-emerald-700 px-2 py-1 font-semibold">👀 Acompanhar</span>
          </button>
        )}
        {view.error && (
          <button
            type="button"
            onClick={() => session.clearError()}
            className="rounded-xl bg-red-950 px-3 py-2 text-left text-sm text-red-200"
          >
            ⚠️ {view.error} <span className="text-red-400">(tocar para fechar)</span>
          </button>
        )}
        <div className="relative">
          <ReactionFloats live={reactions} looks={looks} />
          <Board state={state} looks={looks} positions={anim.positions} highlight={space} onSpaceTap={setSpace} reserve={BOTTOM_RESERVE}>
            <CenterPanel
              state={state}
              myId={myId}
              looks={looks}
              anim={anim}
              act={act}
              openSheet={setSheet}
              paused={sheet !== null || space !== null}
            />
          </Board>
        </div>
        <EventFeed state={state} log={view.log} logSeq={view.logSeq} onOpen={() => setSheet('log')} />
      </div>

      <aside className="hidden flex-col gap-1 lg:flex">
        <h2 className="text-sm font-bold tracking-wide text-stone-300 uppercase">Jogadores</h2>
        <div className="-mt-3 mb-3">{players(true)}</div>
        <h2 className="text-sm font-bold tracking-wide text-stone-300 uppercase">Acontecimentos</h2>
        <ol className="flex max-h-[calc(100dvh-24rem)] min-h-40 flex-col gap-1 overflow-y-auto text-sm text-stone-300">
          {view.log
            .slice(-40)
            .reverse()
            .map((event, i) => (
              <li key={`${view.logSeq - i}`} className={`rounded-lg bg-stone-800/60 px-3 py-1.5 ${eventRowClass(state, event)}`}>
                <EventText state={state} event={event} />
              </li>
            ))}
        </ol>
        <details className="mt-2 rounded-lg bg-stone-800/60 px-3 py-2 text-xs text-stone-400">
          <summary className="cursor-pointer font-semibold text-stone-300">⌨️ Atalhos do teclado</summary>
          <ul className="mt-1 flex flex-col gap-0.5">
            {SHORTCUTS.map((s) => (
              <li key={s.label}>
                {s.keys.map((key) => (
                  <kbd key={key} className="mr-1 rounded bg-stone-700 px-1 font-mono text-stone-200">
                    {key}
                  </kbd>
                ))}
                {s.label}
              </li>
            ))}
          </ul>
        </details>
      </aside>

      <SpaceSheet state={state} index={space} looks={looks} onClose={() => setSpace(null)} />
      {sheet === 'properties' && (
        <PropertiesSheet
          state={state}
          myId={myId}
          ownerId={owner ?? myId}
          looks={looks}
          act={act}
          onClose={() => {
            setSheet(null);
            setOwner(null);
          }}
        />
      )}
      {sheet === 'auction' && <AuctionSheet state={state} myId={myId} looks={looks} act={act} onClose={() => setSheet(null)} />}
      {sheet === 'trade' && (
        <TradeSheet
          state={state}
          myId={myId}
          looks={looks}
          act={act}
          onClose={() => setSheet(null)}
          onAuction={() => {
            setOwner(null);
            setSheet('properties');
          }}
        />
      )}
      {sheet === 'log' && (
        <GameInfoSheet
          state={state}
          myId={myId}
          log={view.log}
          act={act}
          onClose={() => setSheet(null)}
          onDownloadRecording={saveRecording}
        />
      )}

      <MoneyFlights flights={anim.flights} />
      <OvertimeVote state={state} myId={myId} act={act} />
      {away && state.status === 'playing' && <AwaySummaryCard state={state} summary={away} onClose={closeAway} />}
      {!anim.animating && (
        <GameOver
          state={state}
          looks={looks}
          isHost={host !== null}
          onBackToLobby={() => host?.backToLobby()}
          onLeave={onLeave}
          onDownloadRecording={saveRecording}
        />
      )}
    </div>
  );
}
