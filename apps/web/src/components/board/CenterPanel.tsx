// Middle of the board: whose turn it is, the dice, the drawn card and the main action buttons.
import { debtsOf, getPhase, liquidationValue, type ActionBody, type GameState } from '@dono-da-rua/game-core';
import type { ReactNode } from 'react';
import type { PlayerLook } from '../../game/players';
import { money, playerName, spaceName } from '../../game/text';
import type { AnimatedView } from '../../hooks/useAnimatedGame';
import { Avatar } from '../PlayerCard';
import { Dice } from './Dice';

export type GameSheet = 'properties' | 'trade' | 'auction' | 'log';

interface CenterPanelProps {
  state: GameState;
  myId: string;
  looks: Map<string, PlayerLook>;
  anim: AnimatedView;
  act: (body: ActionBody) => void;
  openSheet: (sheet: GameSheet) => void;
}

function Big({ children, onClick, tone = 'default' }: { children: ReactNode; onClick: () => void; tone?: 'primary' | 'default' | 'danger' }) {
  const style =
    tone === 'primary' ? 'bg-amber-400 text-stone-900' : tone === 'danger' ? 'bg-red-800 text-red-50' : 'bg-stone-600 text-stone-50';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[11cqw] rounded-[2cqw] px-[4cqw] text-[3.8cqw] font-bold shadow active:scale-95 ${style}`}
    >
      {children}
    </button>
  );
}

export function CenterPanel({ state, myId, looks, anim, act, openSheet }: CenterPanelProps) {
  if (anim.card) return <CardReveal state={state} card={anim.card} looks={looks} onClose={anim.dismissCard} />;

  const phase = getPhase(state);
  const current = state.players[state.currentPlayer];
  const me = state.players.find((p) => p.id === myId);
  const myTurn = current?.id === myId;
  const currentLook = current ? looks.get(current.id) : undefined;
  const name = (id: string | null) => playerName(state, id);

  let status: ReactNode = null;
  const buttons: ReactNode[] = [];
  const ready = !anim.animating;

  switch (phase) {
    case 'gameOver':
      status = `🏆 ${state.winners.map(name).join(' e ')} venceu!`;
      break;
    case 'debt': {
      const debtor = state.debts[0]?.debtor ?? null;
      const owed = debtor ? debtsOf(state, debtor) : 0;
      status = debtor === myId ? `Você precisa pagar ${money(owed)}` : `${name(debtor)} precisa pagar ${money(owed)}`;
      if (debtor === myId && ready) {
        const canRaise = liquidationValue(state, myId);
        if ((me?.cash ?? 0) >= owed) buttons.push(<Big key="pay" tone="primary" onClick={() => act({ type: 'payDebt' })}>Pagar {money(owed)}</Big>);
        else buttons.push(<Big key="props" tone="primary" onClick={() => openSheet('properties')}>Vender ou hipotecar</Big>);
        buttons.push(
          <Big
            key="bk"
            tone="danger"
            onClick={() =>
              window.confirm(
                canRaise >= owed
                  ? `Você ainda consegue levantar até ${money(canRaise)}. Declarar falência mesmo assim?`
                  : 'Declarar falência? Você sai da partida.',
              ) && act({ type: 'declareBankruptcy' })
            }
          >
            Falir
          </Big>,
        );
      }
      break;
    }
    case 'auction': {
      const auction = state.auction;
      if (auction) {
        status = `🔨 Leilão: ${spaceName(state, auction.space)} · ${auction.highBidder ? `${money(auction.highBid)} (${name(auction.highBidder)})` : 'sem lances'}`;
        buttons.push(<Big key="auction" tone="primary" onClick={() => openSheet('auction')}>Ver leilão</Big>);
      }
      break;
    }
    case 'trade': {
      const trade = state.trade;
      if (trade) {
        status = `🤝 ${name(trade.from)} fez uma proposta a ${name(trade.to)}`;
        if (trade.to === myId || trade.from === myId) {
          buttons.push(<Big key="trade" tone="primary" onClick={() => openSheet('trade')}>Ver proposta</Big>);
        }
      }
      break;
    }
    case 'buyDecision': {
      const index = state.pendingBuy ?? 0;
      const space = state.ruleset.board.spaces[index];
      const price = space && 'price' in space ? space.price : 0;
      status = ready ? `${myTurn ? 'Você caiu' : `${name(current?.id ?? null)} caiu`} em ${spaceName(state, index)}` : '...';
      if (myTurn && ready) {
        buttons.push(
          <Big key="buy" tone="primary" onClick={() => act({ type: 'buy' })}>Comprar {money(price)}</Big>,
          <Big key="decline" onClick={() => act({ type: 'declineBuy' })}>{state.config.houseRules.auctionOnDecline ? 'Leiloar' : 'Não comprar'}</Big>,
        );
      }
      break;
    }
    case 'awaitingRoll':
      status = myTurn ? (state.turn.canRollAgain ? 'Dupla! Role de novo' : 'Sua vez!') : `Vez de ${current?.name ?? '?'}`;
      if (myTurn && ready) {
        buttons.push(<Big key="roll" tone="primary" onClick={() => act({ type: 'roll' })}>🎲 Rolar dados</Big>);
        if (me?.inJail && !state.turn.hasRolled) {
          buttons.push(<Big key="fine" onClick={() => act({ type: 'payJailFine' })}>Fiança {money(state.config.jailFine)}</Big>);
          if (me.jailFreeCards.length > 0) buttons.push(<Big key="card" onClick={() => act({ type: 'useJailCard' })}>Usar carta</Big>);
        }
      }
      break;
    case 'awaitingEndTurn':
      status = myTurn ? 'Algo mais antes de passar a vez?' : `Vez de ${current?.name ?? '?'}`;
      if (myTurn && ready) buttons.push(<Big key="end" tone="primary" onClick={() => act({ type: 'endTurn' })}>Encerrar a vez</Big>);
      break;
  }

  return (
    <div data-no-zoom className="flex w-full flex-col items-center gap-[2.2cqw] text-center">
      <span className="text-[2.8cqw] text-stone-400">
        Rodada {state.round}
        {state.overtime.status === 'active' && <span className="font-bold text-red-400"> · ⏱️ Hora Extra</span>}
      </span>
      {current && currentLook && (
        <span className="flex items-center gap-[1.5cqw]">
          {currentLook.profile ? (
            <Avatar profile={currentLook.profile} size={28} />
          ) : (
            <span className="text-[5cqw]">{currentLook.pawn}</span>
          )}
          <span className="text-[4.4cqw] font-bold" style={{ color: currentLook.color }}>
            {current.name}
          </span>
        </span>
      )}
      {anim.dice && <Dice values={anim.dice.values} rolling={anim.dice.rolling} />}
      {status && <p className="max-w-[60cqw] text-[3.4cqw] leading-tight text-stone-200">{status}</p>}
      {buttons.length > 0 && <div className="flex flex-wrap justify-center gap-[2cqw]">{buttons}</div>}
      {myTurn && ready && (phase === 'awaitingRoll' || phase === 'awaitingEndTurn') && (
        <button type="button" onClick={() => openSheet('trade')} className="text-[3cqw] text-amber-300 underline">
          🤝 Negociar com alguém
        </button>
      )}
    </div>
  );
}

function CardReveal({
  state,
  card,
  looks,
  onClose,
}: {
  state: GameState;
  card: NonNullable<AnimatedView['card']>;
  looks: Map<string, PlayerLook>;
  onClose: () => void;
}) {
  const text = state.ruleset.decks[card.deck].find((c) => c.id === card.cardId)?.text ?? '';
  const luck = card.deck === 'luck';
  const look = looks.get(card.playerId);
  return (
    <button
      type="button"
      data-no-zoom
      onClick={onClose}
      className={`animate-card-in flex w-[62cqw] flex-col items-center gap-[2cqw] rounded-[3cqw] border-[0.8cqw] p-[4cqw] text-center shadow-2xl ${
        luck ? 'border-amber-300 bg-amber-100 text-amber-950' : 'border-violet-300 bg-violet-100 text-violet-950'
      }`}
    >
      <span className="text-[7cqw]">{luck ? '❓' : '⚡'}</span>
      <span className="text-[4.6cqw] font-bold">{luck ? 'Sorte' : 'Revés'}</span>
      <span className="text-[3.6cqw] leading-snug">{text}</span>
      <span className="text-[2.6cqw] opacity-70">
        {look ? `${look.pawn} ${look.name}` : ''} · toque para fechar
      </span>
    </button>
  );
}
