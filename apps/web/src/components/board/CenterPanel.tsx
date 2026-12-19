// Middle of the board: whose turn it is, the dice, the drawn card and the main action buttons.
import {
  baseRent,
  debtsOf,
  getPhase,
  JAIL_TURNS_BEFORE_FINE,
  liquidationValue,
  MAX_JAIL_ATTEMPTS,
  penaltyMultiplier,
  type ActionBody,
  type GameState,
} from '@dono-da-rua/game-core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AUTO_END_SECONDS, autoEndTurn, usePref } from '../../game/prefs';
import type { PlayerLook } from '../../game/players';
import { money, playerName, spaceName } from '../../game/text';
import type { AnimatedView } from '../../hooks/useAnimatedGame';
import { confirmThen } from '../ConfirmDialog';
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
  /** A sheet is open over the board: hold the automatic end of turn. */
  paused: boolean;
}

function Big({
  children,
  onClick,
  tone = 'default',
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: 'primary' | 'default' | 'danger';
}) {
  const style =
    tone === 'primary' ? 'bg-amber-400 text-stone-900' : tone === 'danger' ? 'bg-red-800 text-red-50' : 'bg-stone-600 text-stone-50';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[11cqw] rounded-[2cqw] px-[4cqw] text-[3.8cqw] font-bold active:scale-95 ${style}`}
    >
      {children}
    </button>
  );
}

export function CenterPanel({ state, myId, looks, anim, act, openSheet, paused }: CenterPanelProps) {
  if (anim.card) return <CardReveal state={state} card={anim.card} looks={looks} onClose={anim.dismissCard} />;

  const phase = getPhase(state);
  const current = state.players[state.currentPlayer];
  const me = state.players.find((p) => p.id === myId);
  const myTurn = current?.id === myId;
  const currentLook = current ? looks.get(current.id) : undefined;
  const name = (id: string | null) => playerName(state, id);

  let status: ReactNode = null;
  const buttons: ReactNode[] = [];
  const notes: string[] = [];
  const ready = !anim.animating;

  switch (phase) {
    case 'gameOver':
      status = `🏆 ${state.winners.map(name).join(' e ')} venceu!`;
      break;
    case 'debt': {
      const debtor = debtsOf(state, myId) > 0 ? myId : (state.debts[0]?.debtor ?? null);
      const owed = debtor ? debtsOf(state, debtor) : 0;
      status = debtor === myId ? `Você precisa pagar ${money(owed)}` : `${name(debtor)} precisa pagar ${money(owed)}`;
      if (debtor === myId && ready) {
        const canRaise = liquidationValue(state, myId);
        if ((me?.cash ?? 0) >= owed)
          buttons.push(
            <Big key="pay" tone="primary" onClick={() => act({ type: 'payDebt' })}>
              Pagar {money(owed)}
            </Big>,
          );
        else
          buttons.push(
            <Big key="props" tone="primary" onClick={() => openSheet('properties')}>
              Vender ou hipotecar
            </Big>,
          );
        buttons.push(
          <Big key="deal" onClick={() => openSheet('trade')}>
            🤝 Negociar ou leiloar
          </Big>,
        );
        buttons.push(
          <Big
            key="bk"
            tone="danger"
            onClick={() =>
              confirmThen(
                {
                  title: 'Declarar falência?',
                  message:
                    canRaise >= owed
                      ? `Você ainda consegue levantar até ${money(canRaise)}. Se falir, sai da partida.`
                      : 'Você sai da partida.',
                  confirmLabel: 'Falir',
                  tone: 'danger',
                },
                () => act({ type: 'declareBankruptcy' }),
              )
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
        status = auction.closed
          ? `🔨 ${name(auction.seller)} decide: ${money(auction.highBid)} de ${name(auction.highBidder)}`
          : `🔨 Leilão: ${spaceName(state, auction.space)} · ${auction.highBidder ? `${money(auction.highBid)} (${name(auction.highBidder)})` : 'sem lances'}`;
        buttons.push(
          <Big key="auction" tone="primary" onClick={() => openSheet('auction')}>
            Ver leilão
          </Big>,
        );
      }
      break;
    }
    case 'trade': {
      const trade = state.trade;
      if (trade) {
        status =
          trade.debtRelief !== undefined
            ? `🤝 ${name(trade.from)} quer abater ${money(trade.debtRelief)} da dívida com ${name(trade.to)}`
            : `🤝 ${name(trade.from)} fez uma proposta a ${name(trade.to)}`;
        if (trade.to === myId || trade.from === myId) {
          buttons.push(
            <Big key="trade" tone="primary" onClick={() => openSheet('trade')}>
              Ver proposta
            </Big>,
          );
        }
      }
      break;
    }
    case 'cardChoice': {
      const pending = state.pendingCard;
      const card = pending ? [...state.ruleset.decks.luck, ...state.ruleset.decks.setback].find((c) => c.id === pending.cardId) : undefined;
      status = !ready
        ? '...'
        : myTurn
          ? (card?.text ?? 'Escolha uma opção da carta.')
          : `${name(current?.id ?? null)} está escolhendo uma opção da carta`;
      if (myTurn && ready && card?.effect.type === 'choice') {
        card.effect.options.forEach((option, i) =>
          buttons.push(
            <Big key={`choice-${i}`} tone={i === 0 ? 'primary' : 'default'} onClick={() => act({ type: 'chooseCard', option: i as 0 | 1 })}>
              {option.label}
            </Big>,
          ),
        );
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
          <Big key="buy" tone="primary" onClick={() => act({ type: 'buy' })}>
            Comprar {money(price)}
          </Big>,
          <Big key="decline" onClick={() => act({ type: 'declineBuy' })}>
            Pagar aluguel {money(baseRent(price) * penaltyMultiplier(state))}
          </Big>,
        );
      }
      break;
    }
    case 'awaitingRoll':
      if (current?.inJail) {
        const attempt = current.jailAttempts + 1;
        status = `${myTurn ? 'Você está' : `${current.name} está`} na prisão (tentativa ${attempt} de ${MAX_JAIL_ATTEMPTS})`;
      } else {
        status = myTurn ? (state.turn.canRollAgain ? 'Dupla! Role de novo' : 'Sua vez!') : `Vez de ${current?.name ?? '?'}`;
      }
      if (myTurn && ready) {
        if (me?.inJail && !state.turn.hasRolled) {
          buttons.push(
            <Big key="roll" tone="primary" onClick={() => act({ type: 'roll' })}>
              🎲 Tentar dados iguais
            </Big>,
          );
          if (me.jailFreeCards.length > 0)
            buttons.push(
              <Big key="card" onClick={() => act({ type: 'useJailCard' })}>
                Usar carta
              </Big>,
            );
          if (me.jailAttempts >= JAIL_TURNS_BEFORE_FINE) {
            buttons.push(
              <Big key="fine" onClick={() => act({ type: 'payJailFine' })}>
                Fiança {money(state.config.jailFine * penaltyMultiplier(state))}
              </Big>,
            );
          } else {
            const left = JAIL_TURNS_BEFORE_FINE - me.jailAttempts;
            notes.push(`Fiança liberada daqui a ${left} ${left === 1 ? 'rodada' : 'rodadas'}.`);
          }
        } else {
          buttons.push(
            <Big key="roll" tone="primary" onClick={() => act({ type: 'roll' })}>
              🎲 Rolar dados
            </Big>,
          );
        }
      }
      break;
    case 'awaitingEndTurn':
      status = myTurn ? 'Algo mais antes de passar a vez?' : `Vez de ${current?.name ?? '?'}`;
      if (myTurn && ready) buttons.push(<EndTurn key="end" paused={paused} onEnd={() => act({ type: 'endTurn' })} />);
      break;
  }

  return (
    <div
      data-no-zoom
      data-bank-anchor
      className="flex max-w-[66cqw] min-w-[52cqw] flex-col items-center gap-[2cqw] rounded-[3cqw] px-[4cqw] py-[3cqw] text-center ring-1 ring-white/15 backdrop-blur-md"
      style={{
        background: 'linear-gradient(180deg, rgba(42,34,72,.82) 0%, rgba(17,13,31,.88) 100%)',
        boxShadow: '0 2cqw 5cqw -1cqw rgba(0,0,0,.7), inset 0 0.3cqw 0 rgba(255,255,255,.08)',
      }}
    >
      <span className="title-3d text-[3.4cqw] tracking-wide">Dono da Rua</span>
      <span className="text-[2.8cqw] text-stone-300">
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
      {notes.map((note) => (
        <span key={note} className="text-[2.8cqw] text-stone-400">
          {note}
        </span>
      ))}
      {myTurn && ready && phase === 'awaitingEndTurn' && <AutoEndToggle />}
      {myTurn && ready && (phase === 'awaitingRoll' || phase === 'awaitingEndTurn') && (
        <button type="button" onClick={() => openSheet('trade')} className="text-[3cqw] text-amber-300 underline">
          🤝 Negociar com alguém
        </button>
      )}
    </div>
  );
}

/** "Encerrar a vez" with a short countdown that ends the turn by itself (if enabled). */
function EndTurn({ paused, onEnd }: { paused: boolean; onEnd: () => void }) {
  const auto = usePref(autoEndTurn);
  const [left, setLeft] = useState(AUTO_END_SECONDS);
  const fired = useRef(false);
  const counting = auto && !paused;

  useEffect(() => {
    setLeft(AUTO_END_SECONDS);
    if (!counting) return;
    const id = window.setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(id);
  }, [counting]);

  useEffect(() => {
    if (counting && left <= 0 && !fired.current) {
      fired.current = true;
      onEnd();
    }
  }, [counting, left, onEnd]);

  return (
    <Big tone="primary" onClick={onEnd}>
      Encerrar a vez{counting && <span className="ml-[1.5cqw] tabular-nums opacity-70">{Math.max(left, 0)}</span>}
    </Big>
  );
}

function AutoEndToggle() {
  const auto = usePref(autoEndTurn);
  return (
    <label className="flex items-center gap-[1.5cqw] text-[2.8cqw] text-stone-300">
      <input
        type="checkbox"
        checked={auto}
        onChange={(e) => autoEndTurn.set(e.target.checked)}
        className="h-[3.4cqw] w-[3.4cqw] accent-amber-400"
      />
      Passar a vez sozinho em {AUTO_END_SECONDS} s
    </label>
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
      data-bank-anchor
      onClick={onClose}
      className={`animate-card-in flex w-[62cqw] flex-col items-center gap-[2cqw] rounded-[3cqw] border-[0.8cqw] p-[4cqw] text-center ${
        luck ? 'border-amber-300 bg-amber-100 text-amber-950' : 'border-violet-300 bg-violet-100 text-violet-950'
      }`}
      style={{
        backgroundImage: luck
          ? 'radial-gradient(circle at 50% 0%, #fffbeb 0%, #fde68a 100%)'
          : 'radial-gradient(circle at 50% 0%, #f5f3ff 0%, #c4b5fd 100%)',
        boxShadow: '0 3cqw 6cqw -1cqw rgba(0,0,0,.7), inset 0 0 0 0.6cqw rgba(255,255,255,.55)',
      }}
    >
      <span className="text-[7cqw]">{luck ? '❓' : '⚡'}</span>
      <span className="text-[4.6cqw] font-bold">{luck ? 'Sorte' : 'Revés'}</span>
      <span className="text-[3.6cqw] leading-snug">{text}</span>
      <span className="text-[2.6cqw] opacity-70">{look ? `${look.pawn} ${look.name}` : ''} · toque para fechar</span>
    </button>
  );
}
