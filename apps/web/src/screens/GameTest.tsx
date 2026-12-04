// Simple game screen to test the network end to end. Phase 4 replaces it with the real board.
import {
  getPhase,
  mortgageValue,
  unmortgageCost,
  type ActionBody,
  type GameState,
} from '@dono-da-rua/game-core';
import { useState, type ReactNode } from 'react';
import { Board } from '../components/board/Board';
import { SpaceSheet } from '../components/board/SpaceSheet';
import { PlayerCard } from '../components/PlayerCard';
import { playerLooks } from '../game/players';
import { describeEvent, money, PHASE_LABEL, spaceName } from '../game/text';
import type { Session, SessionView } from '../net/session';

function Btn({ children, onClick, tone = 'default' }: { children: ReactNode; onClick: () => void; tone?: 'primary' | 'default' | 'danger' }) {
  const style =
    tone === 'primary'
      ? 'bg-amber-400 text-stone-900 font-bold'
      : tone === 'danger'
        ? 'bg-red-800 text-red-50'
        : 'bg-stone-700';
  return (
    <button type="button" onClick={onClick} className={`min-h-11 rounded-xl px-4 ${style} active:scale-[0.98]`}>
      {children}
    </button>
  );
}

function BoardPreview({ view }: { view: SessionView }) {
  const [space, setSpace] = useState<number | null>(null);
  const state = view.game;
  if (!state) return null;
  const looks = playerLooks(state, view.lobby);
  const positions = Object.fromEntries(state.players.map((p) => [p.id, p.position]));
  return (
    <>
      <Board state={state} looks={looks} positions={positions} highlight={space} onSpaceTap={setSpace}>
        <span className="text-[3cqw] font-bold">Rodada {state.round}</span>
      </Board>
      <SpaceSheet state={state} index={space} looks={looks} onClose={() => setSpace(null)} />
    </>
  );
}

function ownedBy(state: GameState, id: string): number[] {
  return state.properties.flatMap((p, i) => (p?.owner === id ? [i] : []));
}

export function GameTest({ view, session }: { view: SessionView; session: Session }) {
  const state = view.game;
  const [bid, setBid] = useState('');
  if (!state || !view.myId) return null;

  const me = state.players.find((p) => p.id === view.myId);
  const current = state.players[state.currentPlayer];
  const phase = getPhase(state);
  const myTurn = current?.id === view.myId;
  const act = (body: ActionBody) => session.act(body);
  const profileOf = (id: string) => view.lobby?.players.find((p) => p.id === id)?.profile;

  const myDebt = state.debts.filter((d) => d.debtor === view.myId).reduce((s, d) => s + d.amount, 0);
  const auction = state.auction;
  const myBidTurn = auction?.bidders[auction.turn] === view.myId;
  const overtime = state.overtime;
  const iVoted = overtime.status === 'voting' && overtime.votes.includes(view.myId);

  const actions: ReactNode[] = [];
  if (phase === 'gameOver') {
    // nothing
  } else if (phase === 'debt' && myDebt > 0) {
    actions.push(
      <Btn key="pay" tone="primary" onClick={() => act({ type: 'payDebt' })}>Pagar dívida ({money(myDebt)})</Btn>,
      <Btn key="bk" tone="danger" onClick={() => window.confirm('Declarar falência?') && act({ type: 'declareBankruptcy' })}>Declarar falência</Btn>,
    );
  } else if (phase === 'auction' && auction && myBidTurn) {
    actions.push(
      <input
        key="bid-input"
        value={bid}
        onChange={(e) => setBid(e.target.value.replace(/\D/g, ''))}
        inputMode="numeric"
        placeholder={`Mais que ${auction.highBid}`}
        className="min-h-11 w-32 rounded-xl border-2 border-stone-600 bg-stone-900 px-3"
      />,
      <Btn key="bid" tone="primary" onClick={() => act({ type: 'bid', amount: Number(bid) })}>Dar lance</Btn>,
      <Btn key="pass" onClick={() => act({ type: 'passBid' })}>Desistir</Btn>,
    );
  } else if (phase === 'trade' && state.trade?.to === view.myId) {
    actions.push(
      <Btn key="acc" tone="primary" onClick={() => act({ type: 'acceptTrade', unmortgage: [] })}>Aceitar proposta</Btn>,
      <Btn key="rej" onClick={() => act({ type: 'rejectTrade' })}>Recusar proposta</Btn>,
    );
  } else if (myTurn && phase === 'buyDecision' && state.pendingBuy !== null) {
    const space = state.ruleset.board.spaces[state.pendingBuy];
    const price = space && 'price' in space ? space.price : 0;
    actions.push(
      <Btn key="buy" tone="primary" onClick={() => act({ type: 'buy' })}>Comprar por {money(price)}</Btn>,
      <Btn key="decline" onClick={() => act({ type: 'declineBuy' })}>Não comprar</Btn>,
    );
  } else if (myTurn && phase === 'awaitingRoll') {
    actions.push(<Btn key="roll" tone="primary" onClick={() => act({ type: 'roll' })}>🎲 Rolar dados</Btn>);
    if (me?.inJail && !state.turn.hasRolled) {
      actions.push(<Btn key="fine" onClick={() => act({ type: 'payJailFine' })}>Pagar fiança</Btn>);
      if (me.jailFreeCards.length > 0) actions.push(<Btn key="card" onClick={() => act({ type: 'useJailCard' })}>Usar carta</Btn>);
    }
  } else if (myTurn && phase === 'awaitingEndTurn') {
    actions.push(<Btn key="end" tone="primary" onClick={() => act({ type: 'endTurn' })}>Encerrar a vez</Btn>);
  }

  if (state.status === 'playing' && state.config.overtime.enabled && !me?.bankrupt) {
    if (overtime.status === 'off') {
      actions.push(<Btn key="ot" onClick={() => act({ type: 'proposeOvertime' })}>⏱️ Propor Hora Extra</Btn>);
    } else if (overtime.status === 'voting' && !iVoted) {
      actions.push(
        <Btn key="ot-yes" tone="primary" onClick={() => act({ type: 'voteOvertime', accept: true })}>Aceitar Hora Extra</Btn>,
        <Btn key="ot-no" onClick={() => act({ type: 'voteOvertime', accept: false })}>Recusar Hora Extra</Btn>,
      );
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <BoardPreview view={view} />
      <section className="rounded-2xl bg-stone-800 p-4">
        <div className="flex items-center justify-between text-sm text-stone-400">
          <span>Rodada {state.round}</span>
          {overtime.status === 'active' && <span className="font-bold text-red-400">⏱️ Hora Extra até a rodada {overtime.endsAtRound}</span>}
          {overtime.status === 'voting' && <span className="text-amber-300">Votação da Hora Extra</span>}
        </div>
        <p className="mt-1 text-lg font-bold">
          {state.status === 'finished'
            ? `🏆 ${state.winners.map((id) => state.players.find((p) => p.id === id)?.name).join(' e ')} venceu!`
            : `${PHASE_LABEL[phase]} · vez de ${current?.name ?? '?'}`}
        </p>
        {auction && (
          <p className="text-sm text-stone-300">
            Leilão: {spaceName(state, auction.space)} · lance atual {money(auction.highBid)} · agora:{' '}
            {state.players.find((p) => p.id === auction.bidders[auction.turn])?.name}
          </p>
        )}
        <p className="mt-2 text-xs text-stone-500">Tela provisória para testar a conexão. O tabuleiro vem na próxima fase.</p>
      </section>

      {view.error && (
        <button type="button" onClick={() => session.clearError()} className="rounded-xl bg-red-950 p-3 text-left text-sm text-red-200">
          {view.error} <span className="text-red-400">(tocar para fechar)</span>
        </button>
      )}

      {actions.length > 0 && <section className="flex flex-wrap gap-2">{actions}</section>}

      <section className="flex flex-col gap-2">
        {state.players.map((player) => {
          const profile = profileOf(player.id);
          const online = view.lobby?.players.find((p) => p.id === player.id)?.online;
          return (
            <div
              key={player.id}
              className={`rounded-2xl p-3 ${player.id === current?.id ? 'bg-stone-700 ring-2 ring-amber-400' : 'bg-stone-800'} ${player.bankrupt ? 'opacity-50' : ''}`}
            >
              {profile ? <PlayerCard profile={profile} size="sm" online={online} isMe={player.id === view.myId} /> : <p>{player.name}</p>}
              <p className="mt-2 text-sm text-stone-300">
                {money(player.cash)} · {spaceName(state, player.position)}
                {player.inJail && ' · 🚔 preso'}
                {player.bankrupt && ' · falido'}
                {player.jailFreeCards.length > 0 && ` · 🃏 ${player.jailFreeCards.length}`}
              </p>
            </div>
          );
        })}
      </section>

      {me && ownedBy(state, me.id).length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-bold tracking-wide text-stone-300 uppercase">Minhas propriedades</h2>
          {ownedBy(state, me.id).map((index) => {
            const space = state.ruleset.board.spaces[index];
            const prop = state.properties[index];
            if (!space || !prop || !('price' in space)) return null;
            return (
              <div key={index} className="flex flex-col gap-2 rounded-xl bg-stone-800 p-3 text-sm">
                <span>
                  {space.name}
                  {prop.level > 0 && ` · ${prop.level === 5 ? 'hotel' : `${prop.level} casa(s)`}`}
                  {prop.mortgaged && ' · hipotecada'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {space.kind === 'property' && <Btn onClick={() => act({ type: 'build', space: index })}>Construir ({money(space.buildCost)})</Btn>}
                  {prop.level > 0 && <Btn onClick={() => act({ type: 'sellBuilding', space: index })}>Vender construção</Btn>}
                  {prop.mortgaged ? (
                    <Btn onClick={() => act({ type: 'unmortgage', space: index })}>Desfazer hipoteca ({money(unmortgageCost(space.price))})</Btn>
                  ) : (
                    <Btn onClick={() => act({ type: 'mortgage', space: index })}>Hipotecar (+{money(mortgageValue(space.price))})</Btn>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <section className="flex flex-col gap-1">
        <h2 className="text-sm font-bold tracking-wide text-stone-300 uppercase">Acontecimentos</h2>
        <ol className="flex flex-col gap-1 text-sm text-stone-300">
          {view.log
            .slice(-30)
            .reverse()
            .map((event, i) => (
              <li key={`${view.log.length - i}`} className="rounded-lg bg-stone-800/60 px-3 py-1.5">
                {describeEvent(state, event)}
              </li>
            ))}
        </ol>
      </section>
    </div>
  );
}
