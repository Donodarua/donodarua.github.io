// Trades: make a proposal on your turn, answer one (accept, refuse, counter), or watch one.
import { getPhase, type ActionBody, type GameState, type Trade, type TradeAssets } from '@dono-da-rua/game-core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { groupColor, spaceIcon } from '../../game/board-style';
import { whyNot } from '../../game/dry-run';
import type { PlayerLook } from '../../game/players';
import { money, playerName } from '../../game/text';
import {
  counterForm,
  EMPTY_FORM,
  formToOffer,
  isEmptyForm,
  toggle,
  tradableSpaces,
  type TradeForm,
} from '../../game/trade-form';
import { BottomSheet } from '../BottomSheet';

interface TradeSheetProps {
  state: GameState;
  myId: string;
  looks: Map<string, PlayerLook>;
  act: (body: ActionBody) => void;
  onClose: () => void;
}

export function TradeSheet({ state, myId, looks, act, onClose }: TradeSheetProps) {
  const trade = state.trade;
  const [form, setForm] = useState<TradeForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unmortgage, setUnmortgage] = useState<number[]>([]);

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
  if (editing) {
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
    const mortgagedForMe = trade.give.properties.filter((i) => state.properties[i]?.mortgaged);
    content = (
      <div className="flex flex-col gap-3">
        <TradeSummary state={state} trade={trade} myId={myId} looks={looks} />
        {forMe && mortgagedForMe.length > 0 && (
          <MortgageChoice state={state} spaces={mortgagedForMe} chosen={unmortgage} onChange={setUnmortgage} />
        )}
        {forMe ? (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                const reason = whyNot(state, myId, { type: 'acceptTrade', unmortgage });
                if (reason) setError(reason);
                else act({ type: 'acceptTrade', unmortgage });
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
          <p className="text-center text-sm text-stone-400">Negociação entre outros jogadores.</p>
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
  const mortgagedAsk = form.ask.filter((i) => state.properties[i]?.mortgaged);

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
                  onClick={() => set({ ...EMPTY_FORM, partner: p.id, give: form.give, giveMoney: form.giveMoney, giveCards: form.giveCards })}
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

      {mortgagedAsk.length > 0 && (
        <MortgageChoice state={state} spaces={mortgagedAsk} chosen={form.unmortgage} onChange={(unmortgage) => set({ unmortgage })} />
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
          <select
            value={pickedCards}
            onChange={(e) => onCards(Number(e.target.value))}
            className="min-h-9 rounded-lg bg-stone-900 px-2"
          >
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

function MortgageChoice({ state, spaces, chosen, onChange }: { state: GameState; spaces: number[]; chosen: number[]; onChange: (list: number[]) => void }) {
  return (
    <section className="flex flex-col gap-1 rounded-xl bg-stone-800 p-3 text-sm">
      <h3 className="font-bold">Propriedades hipotecadas que você recebe</h3>
      <p className="text-stone-400">Marque para desfazer a hipoteca já. As outras pagam só os juros de 10% agora.</p>
      {spaces.map((index) => (
        <label key={index} className="flex min-h-9 items-center gap-2">
          <input type="checkbox" checked={chosen.includes(index)} onChange={() => onChange(toggle(chosen, index))} className="h-5 w-5" />
          {state.ruleset.board.spaces[index]?.name}
        </label>
      ))}
    </section>
  );
}

function TradeSummary({ state, trade, myId, looks }: { state: GameState; trade: Trade; myId: string; looks: Map<string, PlayerLook> }) {
  const who = (id: string) => (id === myId ? 'Você' : playerName(state, id));
  const from = looks.get(trade.from);
  const to = looks.get(trade.to);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-center">
        <b style={{ color: from?.color }}>{from?.pawn} {who(trade.from)}</b> propõe a <b style={{ color: to?.color }}>{to?.pawn} {who(trade.to)}</b>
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
        {space?.kind === 'property' ? <span className="h-3 w-3 rounded-sm" style={{ background: groupColor(space.group) }} /> : space && spaceIcon(space)}
        {space?.name}
        {state.properties[i]?.mortgaged && <span className="text-xs text-red-300">(hipotecada)</span>}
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
