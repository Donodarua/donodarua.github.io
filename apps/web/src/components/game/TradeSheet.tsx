// Trades: make a proposal on your turn, answer one (accept, refuse, counter), or watch one.
import { debtsOf, getPhase, type ActionBody, type GameState, type Trade, type TradeAssets } from '@dono-da-rua/game-core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { groupColor, spaceIcon } from '../../game/board-style';
import { whyNot } from '../../game/dry-run';
import type { PlayerLook } from '../../game/players';
import { money, playerName } from '../../game/text';
import { counterForm, EMPTY_FORM, formToOffer, isEmptyForm, toggle, tradableSpaces, type TradeForm } from '../../game/trade-form';
import { BottomSheet } from '../BottomSheet';

interface TradeSheetProps {
  state: GameState;
  myId: string;
  looks: Map<string, PlayerLook>;
  act: (body: ActionBody) => void;
  onClose: () => void;
  /** Opens "Minhas propriedades", where a debtor can auction a property. */
  onAuction: () => void;
}

export function TradeSheet({ state, myId, looks, act, onClose, onAuction }: TradeSheetProps) {
  const trade = state.trade;
  const [form, setForm] = useState<TradeForm | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Close once the proposal on screen is settled (accepted, refused or cancelled).
  const hadTrade = useRef(trade !== null);
  useEffect(() => {
    if (hadTrade.current && trade === null) onClose();
    hadTrade.current = trade !== null;
  }, [trade, onClose]);

  const current = state.players[state.currentPlayer];
  const phase = getPhase(state);
  const canPropose = !trade && current?.id === myId && (phase === 'awaitingRoll' || phase === 'awaitingEndTurn');
  const editing = form ?? (canPropose ? EMPTY_FORM : null);
  const countering = form !== null && trade?.to === myId;
  const inDebt = !trade && phase === 'debt' && debtsOf(state, myId) > 0;

  const submit = (f: TradeForm) => {
    if (!f.partner) return setError('Escolha com quem negociar.');
    if (isEmptyForm(f)) return setError('A proposta está vazia.');
    const offer = formToOffer(f);
    const body: ActionBody = countering ? { type: 'counterTrade', ...offer } : { type: 'proposeTrade', to: f.partner, ...offer };
    const reason = whyNot(state, myId, body);
    if (reason) return setError(reason);
    setError(null);
    setForm(null);
    act(body);
  };

  let content: ReactNode;
  if (inDebt) {
    content = <DebtDeal state={state} myId={myId} looks={looks} act={act} onAuction={onAuction} />;
  } else if (editing) {
    content = (
      <Composer
        state={state}
        myId={myId}
        looks={looks}
        form={editing}
        fixedPartner={countering}
        onChange={(f) => {
          setForm(f);
          setError(null);
        }}
        onSubmit={submit}
        onCancel={countering ? () => setForm(null) : onClose}
        submitLabel={countering ? 'Enviar contraproposta' : 'Enviar proposta'}
        error={error}
      />
    );
  } else if (trade) {
    const forMe = trade.to === myId;
    content = (
      <div className="flex flex-col gap-3">
        <TradeSummary state={state} trade={trade} myId={myId} looks={looks} />
        {forMe && trade.debtRelief !== undefined ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const reason = whyNot(state, myId, { type: 'acceptTrade' });
                if (reason) setError(reason);
                else act({ type: 'acceptTrade' });
              }}
              className="min-h-11 rounded-xl bg-amber-400 font-bold text-stone-900"
            >
              Aceitar
            </button>
            <button type="button" onClick={() => act({ type: 'rejectTrade' })} className="min-h-11 rounded-xl bg-red-900 font-semibold">
              Recusar
            </button>
          </div>
        ) : forMe ? (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                const reason = whyNot(state, myId, { type: 'acceptTrade' });
                if (reason) setError(reason);
                else act({ type: 'acceptTrade' });
              }}
              className="min-h-11 rounded-xl bg-amber-400 font-bold text-stone-900"
            >
              Aceitar
            </button>
            <button type="button" onClick={() => setForm(counterForm(trade))} className="min-h-11 rounded-xl bg-stone-700 font-semibold">
              Contrapropor
            </button>
            <button type="button" onClick={() => act({ type: 'rejectTrade' })} className="min-h-11 rounded-xl bg-red-900 font-semibold">
              Recusar
            </button>
          </div>
        ) : trade.from === myId ? (
          <div className="flex flex-col gap-2">
            <p className="text-center text-sm text-stone-400">Esperando a resposta de {playerName(state, trade.to)}...</p>
            <button type="button" onClick={() => act({ type: 'cancelTrade' })} className="min-h-11 rounded-xl bg-stone-700">
              Cancelar proposta
            </button>
          </div>
        ) : (
          <p className="text-center text-sm text-stone-400">
            👀 Você está acompanhando. O resultado aparece no chat quando o negócio fechar.
          </p>
        )}
        {error && <p className="text-sm text-amber-300">⚠️ {error}</p>}
      </div>
    );
  } else {
    content = <p className="text-center text-stone-400">Você pode propor uma negociação na sua vez, antes ou depois de rolar os dados.</p>;
  }

  return (
    <BottomSheet title="🤝 Negociação" open onClose={onClose}>
      {content}
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------

interface ComposerProps {
  state: GameState;
  myId: string;
  looks: Map<string, PlayerLook>;
  form: TradeForm;
  fixedPartner: boolean;
  onChange: (form: TradeForm) => void;
  onSubmit: (form: TradeForm) => void;
  onCancel: () => void;
  submitLabel: string;
  error: string | null;
}

function Composer({ state, myId, looks, form, fixedPartner, onChange, onSubmit, onCancel, submitLabel, error }: ComposerProps) {
  const me = state.players.find((p) => p.id === myId);
  const partner = state.players.find((p) => p.id === form.partner);
  const others = state.players.filter((p) => p.id !== myId && !p.bankrupt);
  const set = (patch: Partial<TradeForm>) => onChange({ ...form, ...patch });

  return (
    <div className="flex flex-col gap-4 text-sm">
      {!fixedPartner && (
        <div className="flex flex-col gap-2">
          <span className="font-semibold">Negociar com</span>
          <div className="flex flex-wrap gap-2">
            {others.map((p) => {
              const look = looks.get(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    set({ ...EMPTY_FORM, partner: p.id, give: form.give, giveMoney: form.giveMoney, giveCards: form.giveCards })
                  }
                  className={`min-h-10 rounded-full px-3 ${form.partner === p.id ? 'bg-amber-400 font-bold text-stone-900' : 'bg-stone-700'}`}
                >
                  {look?.pawn} {p.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {me && (
        <Side
          title="Você dá"
          state={state}
          ownerId={myId}
          cash={me.cash}
          cards={me.jailFreeCards.length}
          money={form.giveMoney}
          picked={form.give}
          pickedCards={form.giveCards}
          onMoney={(giveMoney) => set({ giveMoney })}
          onToggle={(i) => set({ give: toggle(form.give, i) })}
          onCards={(giveCards) => set({ giveCards })}
        />
      )}
      {partner ? (
        <Side
          title={`Você pede a ${partner.name}`}
          state={state}
          ownerId={partner.id}
          cash={partner.cash}
          cards={partner.jailFreeCards.length}
          money={form.askMoney}
          picked={form.ask}
          pickedCards={form.askCards}
          onMoney={(askMoney) => set({ askMoney })}
          onToggle={(i) => set({ ask: toggle(form.ask, i) })}
          onCards={(askCards) => set({ askCards })}
        />
      ) : (
        <p className="text-stone-400">Escolha um jogador para ver o que ele tem.</p>
      )}

      {error && <p className="text-amber-300">⚠️ {error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => onSubmit(form)} className="min-h-11 flex-1 rounded-xl bg-amber-400 font-bold text-stone-900">
          {submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-xl bg-stone-700 px-4">
          Voltar
        </button>
      </div>
    </div>
  );
}

interface SideProps {
  title: string;
  state: GameState;
  ownerId: string;
  cash: number;
  cards: number;
  money: string;
  picked: number[];
  pickedCards: number;
  onMoney: (text: string) => void;
  onToggle: (index: number) => void;
  onCards: (count: number) => void;
}

function Side({ title, state, ownerId, cash, cards, money: typed, picked, pickedCards, onMoney, onToggle, onCards }: SideProps) {
  const spaces = tradableSpaces(state, ownerId);
  return (
    <section className="flex flex-col gap-2 rounded-xl bg-stone-800 p-3">
      <h3 className="font-bold">{title}</h3>
      <label className="flex items-center gap-2">
        <span className="shrink-0">D$</span>
        <input
          value={typed}
          onChange={(e) => onMoney(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric"
          placeholder={`0 (tem ${money(cash)})`}
          className="min-h-10 min-w-0 flex-1 rounded-lg border-2 border-stone-600 bg-stone-900 px-3 outline-none focus:border-amber-400"
        />
      </label>
      {spaces.length === 0 && <span className="text-stone-500">Sem propriedades.</span>}
      <div className="flex flex-wrap gap-1.5">
        {spaces.map(({ index, reason }) => {
          const space = state.ruleset.board.spaces[index];
          if (!space) return null;
          const on = picked.includes(index);
          const mortgaged = state.properties[index]?.mortgaged;
          return (
            <button
              key={index}
              type="button"
              disabled={reason !== null}
              title={reason ?? undefined}
              onClick={() => onToggle(index)}
              className={`flex min-h-9 items-center gap-1.5 rounded-lg border-2 px-2 text-left disabled:opacity-35 ${
                on ? 'border-amber-400 bg-amber-400/15' : 'border-stone-600'
              }`}
            >
              {space.kind === 'property' ? (
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: groupColor(space.group) }} />
              ) : (
                <span>{spaceIcon(space)}</span>
              )}
              <span>{space.name}</span>
              {mortgaged && <span className="text-xs text-red-300">hipot.</span>}
            </button>
          );
        })}
      </div>
      {cards > 0 && (
        <label className="flex items-center gap-2">
          🃏 Cartas de saída livre:
          <select value={pickedCards} onChange={(e) => onCards(Number(e.target.value))} className="min-h-9 rounded-lg bg-stone-900 px-2">
            {Array.from({ length: cards + 1 }, (_, n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
    </section>
  );
}

function TradeSummary({ state, trade, myId, looks }: { state: GameState; trade: Trade; myId: string; looks: Map<string, PlayerLook> }) {
  const who = (id: string) => (id === myId ? 'Você' : playerName(state, id));
  const from = looks.get(trade.from);
  const to = looks.get(trade.to);
  if (trade.debtRelief !== undefined) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-center">
          <b style={{ color: from?.color }}>
            {from?.pawn} {who(trade.from)}
          </b>{' '}
          deve a{' '}
          <b style={{ color: to?.color }}>
            {to?.pawn} {who(trade.to)}
          </b>{' '}
          e propõe um acordo
        </p>
        <Assets title={`${who(trade.from)} dá`} state={state} assets={trade.give} />
        <section className="rounded-xl bg-stone-800 p-3 text-sm">
          <h3 className="mb-1 font-bold">Em troca, {trade.to === myId ? 'você abate' : `${who(trade.to)} abate`}</h3>
          <p>
            💸 {money(trade.debtRelief)} da dívida de {money(debtsOf(state, trade.from))}
          </p>
        </section>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-center">
        <b style={{ color: from?.color }}>
          {from?.pawn} {who(trade.from)}
        </b>{' '}
        propõe a{' '}
        <b style={{ color: to?.color }}>
          {to?.pawn} {who(trade.to)}
        </b>
      </p>
      <Assets title={`${who(trade.from)} dá`} state={state} assets={trade.give} />
      <Assets title={`${who(trade.to)} dá`} state={state} assets={trade.receive} />
    </div>
  );
}

function Assets({ title, state, assets }: { title: string; state: GameState; assets: TradeAssets }) {
  const items: ReactNode[] = [];
  if (assets.money > 0) items.push(<li key="m">💰 {money(assets.money)}</li>);
  for (const i of assets.properties) {
    const space = state.ruleset.board.spaces[i];
    items.push(
      <li key={i} className="flex items-center gap-1.5">
        {space?.kind === 'property' ? (
          <span className="h-3 w-3 rounded-sm" style={{ background: groupColor(space.group) }} />
        ) : (
          space && spaceIcon(space)
        )}
        {space?.name}
      </li>,
    );
  }
  if (assets.jailFreeCards > 0) items.push(<li key="c">🃏 {assets.jailFreeCards} carta(s) de saída livre</li>);
  return (
    <section className="rounded-xl bg-stone-800 p-3 text-sm">
      <h3 className="mb-1 font-bold">{title}</h3>
      {items.length > 0 ? <ul className="flex flex-col gap-1">{items}</ul> : <p className="text-stone-500">Nada</p>}
    </section>
  );
}

// ---------------------------------------------------------------------------

/**
 * A player in debt (REGRAS.md 11.1): offer properties or cards to a creditor for a relief of
 * their choice, or go auction a property.
 */
function DebtDeal({
  state,
  myId,
  looks,
  act,
  onAuction,
}: {
  state: GameState;
  myId: string;
  looks: Map<string, PlayerLook>;
  act: (body: ActionBody) => void;
  onAuction: () => void;
}) {
  const creditors = [...new Set(state.debts.filter((d) => d.debtor === myId && d.creditor !== null).map((d) => d.creditor as string))];
  const [creditor, setCreditor] = useState<string | null>(creditors[0] ?? null);
  const [picked, setPicked] = useState<number[]>([]);
  const [cards, setCards] = useState(0);
  const [relief, setRelief] = useState('');
  const [error, setError] = useState<string | null>(null);
  const me = state.players.find((p) => p.id === myId);
  const owedTo = (id: string) => state.debts.filter((d) => d.debtor === myId && d.creditor === id).reduce((sum, d) => sum + d.amount, 0);
  const spaces = tradableSpaces(state, myId);
  const offeredValue = picked.reduce((sum, i) => {
    const space = state.ruleset.board.spaces[i];
    return sum + (space && 'price' in space ? space.price : 0);
  }, 0);

  const send = () => {
    if (!creditor) return;
    const body: ActionBody = {
      type: 'proposeDebtDeal',
      to: creditor,
      properties: picked,
      jailFreeCards: cards,
      relief: Number.parseInt(relief, 10) || 0,
    };
    const reason = whyNot(state, myId, body);
    if (reason) return setError(reason);
    setError(null);
    act(body);
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      <p className="text-stone-300">
        Você deve {money(debtsOf(state, myId))} e tem {money(me?.cash ?? 0)}. Ofereça imóveis a quem você deve para abater parte da dívida,
        ou leiloe um imóvel para todos.
      </p>
      <button type="button" onClick={onAuction} className="min-h-11 rounded-xl bg-stone-700 font-semibold">
        🔨 Leiloar um imóvel
      </button>

      {creditors.length === 0 ? (
        <p className="text-stone-400">Sua dívida é com o banco: não dá para negociar, mas você pode leiloar um imóvel.</p>
      ) : (
        <>
          {creditors.length > 1 && (
            <div className="flex flex-col gap-2">
              <span className="font-semibold">Negociar com</span>
              <div className="flex flex-wrap gap-2">
                {creditors.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCreditor(id)}
                    className={`min-h-10 rounded-full px-3 ${creditor === id ? 'bg-amber-400 font-bold text-stone-900' : 'bg-stone-700'}`}
                  >
                    {looks.get(id)?.pawn} {playerName(state, id)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {creditor && (
            <section className="flex flex-col gap-2 rounded-xl bg-stone-800 p-3">
              <h3 className="font-bold">
                Você oferece a {playerName(state, creditor)} (dívida de {money(owedTo(creditor))})
              </h3>
              {spaces.length === 0 && <span className="text-stone-500">Sem propriedades para oferecer.</span>}
              <div className="flex flex-wrap gap-1.5">
                {spaces.map(({ index, reason }) => {
                  const space = state.ruleset.board.spaces[index];
                  if (!space) return null;
                  const on = picked.includes(index);
                  return (
                    <button
                      key={index}
                      type="button"
                      disabled={reason !== null}
                      title={reason ?? undefined}
                      onClick={() => {
                        setPicked(toggle(picked, index));
                        setError(null);
                      }}
                      className={`flex min-h-9 items-center gap-1.5 rounded-lg border-2 px-2 text-left disabled:opacity-35 ${
                        on ? 'border-amber-400 bg-amber-400/15' : 'border-stone-600'
                      }`}
                    >
                      {space.kind === 'property' ? (
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: groupColor(space.group) }} />
                      ) : (
                        <span>{spaceIcon(space)}</span>
                      )}
                      <span>{space.name}</span>
                    </button>
                  );
                })}
              </div>
              {(me?.jailFreeCards.length ?? 0) > 0 && (
                <label className="flex items-center gap-2">
                  🃏 Cartas de saída livre:
                  <select value={cards} onChange={(e) => setCards(Number(e.target.value))} className="min-h-9 rounded-lg bg-stone-900 px-2">
                    {Array.from({ length: (me?.jailFreeCards.length ?? 0) + 1 }, (_, n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {picked.length > 0 && <span className="text-stone-400">Valor de tabela do que você oferece: {money(offeredValue)}</span>}
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Quanto quer abater da dívida?</span>
                <span className="flex items-center gap-2">
                  <span className="shrink-0">D$</span>
                  <input
                    value={relief}
                    onChange={(e) => {
                      setRelief(e.target.value.replace(/\D/g, ''));
                      setError(null);
                    }}
                    inputMode="numeric"
                    placeholder={`até ${money(owedTo(creditor))}`}
                    className="min-h-10 min-w-0 flex-1 rounded-lg border-2 border-stone-600 bg-stone-900 px-3 outline-none focus:border-amber-400"
                  />
                </span>
              </label>
              {error && <p className="text-amber-300">⚠️ {error}</p>}
              <button type="button" onClick={send} className="min-h-11 rounded-xl bg-amber-400 font-bold text-stone-900">
                Enviar proposta a {playerName(state, creditor)}
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
