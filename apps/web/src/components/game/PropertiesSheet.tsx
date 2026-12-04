// A player's properties, grouped by color. For your own: build, sell, mortgage and unmortgage.
import {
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
function grouped(state: GameState, owner: string): { key: string; color: string; label: string; spaces: number[] }[] {
  const mine = new Set(ownedSpaces(state, owner));
  const groups = new Map<string, { key: string; color: string; label: string; spaces: number[] }>();
  state.ruleset.board.spaces.forEach((space, index) => {
    if (!mine.has(index)) return;
    const key = space.kind === 'property' ? space.group : space.kind;
    if (!groups.has(key)) {
      const total = space.kind === 'property' ? groupSpaces(state, space.group).length : 0;
      const label =
        space.kind === 'property'
          ? `${GROUP_LABELS[key] ?? key} · ${[...mine].filter((i) => groupSpaces(state, space.group).includes(i)).length}/${total}`
          : space.kind === 'transit'
            ? 'Metrô'
            : 'Companhias';
      groups.set(key, { key, color: space.kind === 'property' ? groupColor(space.group) : '#78716c', label, spaces: [] });
    }
    groups.get(key)?.spaces.push(index);
  });
  return [...groups.values()];
}

export function PropertiesSheet({ state, myId, ownerId, looks, act, onClose }: PropertiesSheetProps) {
  const [hint, setHint] = useState<{ index: number; text: string } | null>(null);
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

        {groups.length === 0 && <p className="text-center text-stone-400">Nenhuma propriedade ainda.</p>}

        {groups.map((group) => (
          <div key={group.key} className="flex flex-col gap-1.5">
            <h3 className="flex items-center gap-2 text-xs font-bold tracking-wide text-stone-400 uppercase">
              <span className="h-3 w-3 rounded" style={{ background: group.color }} />
              {group.label}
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
                        <Small onClick={() => tryAct(index, { type: 'build', space: index })}>
                          {prop.level === 4 ? 'Hotel' : 'Construir'} ({money(space.buildCost)})
                        </Small>
                      )}
                      {space.kind === 'property' && prop.level > 0 && (
                        <Small onClick={() => tryAct(index, { type: 'sellBuilding', space: index })}>
                          Vender construção (+{money(Math.floor(space.buildCost / 2))})
                        </Small>
                      )}
                      {prop.mortgaged ? (
                        <Small onClick={() => tryAct(index, { type: 'unmortgage', space: index })}>
                          Desfazer hipoteca ({money(unmortgageCost(space.price))})
                        </Small>
                      ) : (
                        <Small onClick={() => tryAct(index, { type: 'mortgage', space: index })}>
                          Hipotecar (+{money(mortgageValue(space.price))})
                        </Small>
                      )}
                    </div>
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

function Small({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-10 rounded-lg bg-stone-700 px-3 text-sm active:scale-[0.98]">
      {children}
    </button>
  );
}
