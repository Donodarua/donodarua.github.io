// A player's properties, grouped by color. For your own: build, sell buildings, mortgage,
// sell to the bank and put up for auction.
import {
  bankSaleValue,
  groupSpaces,
  mortgageValue,
  netWorth,
  ownedSpaces,
  rentFor,
  unmortgageCost,
  type ActionBody,
  type GameState,
} from '@dono-da-rua/game-core';
import { useState, type ReactNode } from 'react';
import { groupColor, GROUP_LABELS, spaceIcon } from '../../game/board-style';
import { whyNot } from '../../game/dry-run';
import type { PlayerLook } from '../../game/players';
import { money } from '../../game/text';
import { BottomSheet } from '../BottomSheet';

interface PropertiesSheetProps {
  state: GameState;
  myId: string;
  ownerId: string | null;
  looks: Map<string, PlayerLook>;
  act: (body: ActionBody) => void;
  onClose: () => void;
}

/** Owned spaces in board order, grouped: each color group, then metro lines, then companies. */
interface Group {
  key: string;
  color: string;
  label: string;
  /** For color groups: how many spaces are still missing to own the whole group. */
  missing: number | null;
  spaces: number[];
}

function grouped(state: GameState, owner: string): Group[] {
  const mine = new Set(ownedSpaces(state, owner));
  const groups = new Map<string, Group>();
  state.ruleset.board.spaces.forEach((space, index) => {
    if (!mine.has(index)) return;
    const key = space.kind === 'property' ? space.group : space.kind;
    if (!groups.has(key)) {
      const all = space.kind === 'property' ? groupSpaces(state, space.group) : [];
      const have = all.filter((i) => mine.has(i)).length;
      const label =
        space.kind === 'property'
          ? `${GROUP_LABELS[key] ?? key} · ${have}/${all.length}`
          : space.kind === 'transit'
            ? 'Metrô'
            : 'Companhias';
      groups.set(key, {
        key,
        color: space.kind === 'property' ? groupColor(space.group) : '#78716c',
        label,
        missing: space.kind === 'property' ? all.length - have : null,
        spaces: [],
      });
    }
    groups.get(key)?.spaces.push(index);
  });
  return [...groups.values()];
}

export function PropertiesSheet({ state, myId, ownerId, looks, act, onClose }: PropertiesSheetProps) {
  const [hint, setHint] = useState<{ index: number; text: string } | null>(null);
  /** The space whose auction form is open, and the typed minimum bid. */
  const [auctionForm, setAuctionForm] = useState<{ index: number; minBid: string } | null>(null);
  /** Selling to the bank takes a second tap. (No window.confirm: it would freeze the host's tab.) */
  const [confirmSale, setConfirmSale] = useState<number | null>(null);
  if (!ownerId) return null;
  const owner = state.players.find((p) => p.id === ownerId);
  const look = looks.get(ownerId);
  if (!owner) return null;
  const mine = ownerId === myId;
  const groups = grouped(state, ownerId);

  const tryAct = (index: number, body: ActionBody) => {
    const reason = whyNot(state, myId, body);
    if (reason) setHint({ index, text: reason });
    else {
      setHint(null);
      act(body);
    }
  };

  const title = (
    <span>
      {look?.pawn} {mine ? 'Minhas propriedades' : `Propriedades de ${owner.name}`}
    </span>
  );

  return (
    <BottomSheet title={title} open onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm">
        <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-stone-800 px-3 py-2">
          <span>
            Dinheiro: <b>{money(owner.cash)}</b>
          </span>
          <span>
            Patrimônio: <b>{money(netWorth(state, ownerId))}</b>
          </span>
          {owner.jailFreeCards.length > 0 && <span>🃏 {owner.jailFreeCards.length} carta(s) de saída livre</span>}
        </div>

        {mine && groups.length > 0 && (
          <p className="flex flex-wrap gap-x-3 text-xs text-stone-400">
            <span>
              <span className="text-emerald-400">●</span> dá para fazer agora
            </span>
            <span>
              <span className="text-red-400">●</span> ainda não (toque para ver o motivo)
            </span>
          </p>
        )}
        {groups.length === 0 && <p className="text-center text-stone-400">Nenhuma propriedade ainda.</p>}

        {groups.map((group) => (
          <div key={group.key} className="flex flex-col gap-1.5">
            <h3 className="flex items-center gap-2 text-xs font-bold tracking-wide text-stone-400 uppercase">
              <span className="h-3 w-3 rounded" style={{ background: group.color }} />
              {group.label}
              {group.missing === 0 && (
                <span className="rounded bg-emerald-900/70 px-1.5 text-emerald-300 normal-case">✓ grupo completo</span>
              )}
              {group.missing !== null && group.missing > 0 && (
                <span className="rounded bg-red-950/70 px-1.5 text-red-300 normal-case">
                  falta{group.missing > 1 ? 'm' : ''} {group.missing} para construir
                </span>
              )}
            </h3>
            {group.spaces.map((index) => {
              const space = state.ruleset.board.spaces[index];
              const prop = state.properties[index];
              if (!space || !prop || !('price' in space)) return null;
              return (
                <div key={index} className={`rounded-xl bg-stone-800 p-3 ${prop.mortgaged ? 'opacity-70' : ''}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">
                      {spaceIcon(space)} {space.name}
                    </span>
                    <span className="shrink-0 text-xs text-stone-400">
                      {prop.mortgaged
                        ? 'hipotecada'
                        : space.kind === 'utility'
                          ? 'aluguel pelos dados'
                          : `aluguel ${money(rentFor(state, index, 0))}`}
                    </span>
                  </div>
                  {space.kind === 'property' && prop.level > 0 && (
                    <p className="text-xs text-stone-300">{prop.level === 5 ? '🏨 Hotel' : `🏠 ${prop.level} casa(s)`}</p>
                  )}
                  {mine && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {space.kind === 'property' && prop.level < 5 && !prop.mortgaged && (
                        <Small
                          blocked={whyNot(state, myId, { type: 'build', space: index }) !== null}
                          onClick={() => tryAct(index, { type: 'build', space: index })}
                        >
                          {prop.level === 4 ? 'Hotel' : 'Construir'} ({money(space.buildCost)})
                        </Small>
                      )}
                      {space.kind === 'property' && prop.level > 0 && (
                        <Small
                          blocked={whyNot(state, myId, { type: 'sellBuilding', space: index }) !== null}
                          onClick={() => tryAct(index, { type: 'sellBuilding', space: index })}
                        >
                          Vender construção (+{money(Math.floor(space.buildCost / 2))})
                        </Small>
                      )}
                      {prop.mortgaged ? (
                        <Small
                          blocked={whyNot(state, myId, { type: 'unmortgage', space: index }) !== null}
                          onClick={() => tryAct(index, { type: 'unmortgage', space: index })}
                        >
                          Desfazer hipoteca ({money(unmortgageCost(space.price))})
                        </Small>
                      ) : (
                        <Small
                          blocked={whyNot(state, myId, { type: 'mortgage', space: index }) !== null}
                          onClick={() => tryAct(index, { type: 'mortgage', space: index })}
                        >
                          Hipotecar (+{money(mortgageValue(space.price))})
                        </Small>
                      )}
                      <Small
                        blocked={whyNot(state, myId, { type: 'sellToBank', space: index }) !== null}
                        onClick={() => {
                          const reason = whyNot(state, myId, { type: 'sellToBank', space: index });
                          if (reason) return setHint({ index, text: reason });
                          if (confirmSale !== index) return setConfirmSale(index);
                          setConfirmSale(null);
                          tryAct(index, { type: 'sellToBank', space: index });
                        }}
                      >
                        {confirmSale === index ? '✅ Confirmar venda' : '🏦 Vender ao banco'} (+
                        {money(bankSaleValue(space.price, prop.mortgaged))})
                      </Small>
                      {!prop.mortgaged && (
                        <Small
                          blocked={whyNot(state, myId, { type: 'startAuction', space: index, minBid: 1 }) !== null}
                          onClick={() => {
                            const reason = whyNot(state, myId, { type: 'startAuction', space: index, minBid: 1 });
                            if (reason) return setHint({ index, text: reason });
                            setHint(null);
                            setAuctionForm(auctionForm?.index === index ? null : { index, minBid: String(space.price) });
                          }}
                        >
                          🔨 Leiloar
                        </Small>
                      )}
                    </div>
                  )}
                  {mine && auctionForm?.index === index && (
                    <form
                      className="mt-2 flex flex-col gap-2 rounded-lg bg-stone-900 p-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        tryAct(index, { type: 'startAuction', space: index, minBid: Number(auctionForm.minBid) });
                      }}
                    >
                      <label className="flex items-center gap-2">
                        <span className="shrink-0">Lance mínimo D$</span>
                        <input
                          value={auctionForm.minBid}
                          onChange={(e) => setAuctionForm({ index, minBid: e.target.value.replace(/\D/g, '') })}
                          inputMode="numeric"
                          className="min-h-10 min-w-0 flex-1 rounded-lg border-2 border-stone-600 bg-stone-800 px-3 outline-none focus:border-amber-400"
                        />
                      </label>
                      <p className="text-xs text-stone-400">Os outros jogadores dão lances. No fim, você aceita ou recusa o maior lance.</p>
                      <button type="submit" className="min-h-10 rounded-lg bg-amber-400 font-bold text-stone-900">
                        Abrir leilão
                      </button>
                    </form>
                  )}
                  {hint?.index === index && <p className="mt-2 text-xs text-amber-300">⚠️ {hint.text}</p>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </BottomSheet>
  );
}

/** Green when the engine would accept the action now; muted red when not (tap shows why). */
function Small({ children, onClick, blocked }: { children: ReactNode; onClick: () => void; blocked: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-10 rounded-lg px-3 text-sm active:scale-[0.98] ${
        blocked ? 'bg-red-950/40 text-red-300/60 ring-1 ring-red-900/50' : 'bg-emerald-600 font-semibold text-white shadow'
      }`}
    >
      {children}
    </button>
  );
}
