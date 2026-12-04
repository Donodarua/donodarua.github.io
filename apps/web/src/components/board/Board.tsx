// The board: 40 spaces on the border of an 11x11 grid, pawns on top, an animated city in the
// middle. On a portrait phone the board stretches vertically to use the free height.
import type { GameState, PropertyState, Space } from '@dono-da-rua/game-core';
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { cellOf, compactMoney, groupColor, shortName, spaceIcon, type Cell } from '../../game/board-style';
import type { PlayerLook } from '../../game/players';
import { usePinchZoom } from '../../hooks/usePinchZoom';
import { CityScene } from './CityScene';

const CORNER = 1.6;
const UNITS = CORNER * 2 + 9;
const TEMPLATE = `${CORNER}fr repeat(9, 1fr) ${CORNER}fr`;
/** How much taller than wide the board may get on a phone. */
const MAX_STRETCH = 1.6;

/** Left/top edge and size of a grid line, in % of the board (same proportions on both axes). */
function span(line: number): { start: number; size: number } {
  const start = line === 0 ? 0 : CORNER + (line - 1);
  const size = line === 0 || line === 10 ? CORNER : 1;
  return { start: (start / UNITS) * 100, size: (size / UNITS) * 100 };
}

/**
 * Board height in px: square on wide screens; on a portrait phone, as tall as the screen allows
 * (keeping `reserve` px free below it), up to MAX_STRETCH times the width.
 */
function useBoardHeight(outer: RefObject<HTMLDivElement | null>, reserve: number): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = outer.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const portrait = window.innerHeight > window.innerWidth * 1.15 && window.innerWidth < 1024;
      let next = rect.width;
      if (portrait) {
        const free = window.innerHeight - (rect.top + window.scrollY) - reserve;
        next = Math.max(rect.width, Math.min(free, rect.width * MAX_STRETCH));
      }
      next = Math.round(next);
      setHeight((prev) => (prev !== null && Math.abs(prev - next) < 2 ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (outer.current) observer.observe(outer.current);
    // Things above the board (players bar, banners) can change size too.
    if (outer.current?.parentElement) observer.observe(outer.current.parentElement);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [outer, reserve]);
  return height;
}

interface BoardProps {
  state: GameState;
  looks: Map<string, PlayerLook>;
  /** Where each pawn is drawn (may lag behind the real state while animating). */
  positions: Record<string, number>;
  highlight?: number | null | undefined;
  onSpaceTap: (index: number) => void;
  /** Pixels to keep free below the board on a phone (bottom bar, event feed). */
  reserve?: number;
  children?: ReactNode;
}

export function Board({ state, looks, positions, highlight, onSpaceTap, reserve = 0, children }: BoardProps) {
  const { zoom, box, handlers, zoomIn, zoomOut, reset } = usePinchZoom();
  const outer = useRef<HTMLDivElement | null>(null);
  const height = useBoardHeight(outer, reserve);
  const zoomed = zoom.scale > 1.01;
  const current = state.status === 'playing' ? state.players[state.currentPlayer]?.id : undefined;

  return (
    <div ref={outer} className="relative w-full select-none">
      <div
        ref={box}
        className={`relative w-full overflow-hidden rounded-2xl shadow-2xl shadow-black/50 ${height === null ? 'aspect-square' : ''}`}
        style={{ touchAction: zoomed ? 'none' : 'pan-y', height: height ?? undefined }}
        {...handlers}
      >
        <div
          className="absolute inset-0 origin-top-left"
          style={{
            transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`,
            containerType: 'inline-size',
          }}
        >
          <div
            className="grid h-full w-full gap-[0.35cqw] bg-[#0f3b32] p-[0.6cqw]"
            style={{ gridTemplateColumns: TEMPLATE, gridTemplateRows: TEMPLATE }}
          >
            {state.ruleset.board.spaces.map((space, index) => (
              <SpaceCell
                key={index}
                space={space}
                cell={cellOf(index)}
                prop={state.properties[index] ?? null}
                owner={ownerColor(state, index, looks)}
                highlight={highlight === index}
                onTap={() => onSpaceTap(index)}
              />
            ))}
            <div
              className="relative flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden rounded-[1.5cqw] p-[2cqw]"
              style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
            >
              <CityScene />
              <div className="relative z-10 flex w-full flex-col items-center">{children}</div>
            </div>
          </div>
          <Pawns positions={positions} looks={looks} state={state} current={current} />
        </div>
      </div>
      <div className="absolute right-[15%] bottom-[15%] flex gap-1">
        {zoomed && (
          <button type="button" onClick={reset} className="h-9 rounded-lg bg-stone-950/80 px-2 text-xs" aria-label="Ver tabuleiro inteiro">
            ⤢
          </button>
        )}
        <button type="button" onClick={zoomOut} className="h-9 w-9 rounded-lg bg-stone-950/70 text-lg" aria-label="Diminuir zoom">
          −
        </button>
        <button type="button" onClick={zoomIn} className="h-9 w-9 rounded-lg bg-stone-950/70 text-lg" aria-label="Aumentar zoom">
          +
        </button>
      </div>
    </div>
  );
}

function ownerColor(state: GameState, index: number, looks: Map<string, PlayerLook>): string | null {
  const owner = state.properties[index]?.owner;
  return owner ? (looks.get(owner)?.color ?? null) : null;
}

/** Inner edge (facing the center) of a border cell, where the color stripe goes. */
const INNER: Record<Cell['side'], 'top' | 'bottom' | 'left' | 'right' | null> = {
  bottom: 'top',
  top: 'bottom',
  left: 'right',
  right: 'left',
  corner: null,
};

const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;

const FLEX_DIR: Record<string, CSSProperties['flexDirection']> = {
  top: 'column',
  bottom: 'column-reverse',
  left: 'row',
  right: 'row-reverse',
};

interface SpaceCellProps {
  space: Space;
  cell: Cell;
  prop: PropertyState | null;
  owner: string | null;
  highlight: boolean;
  onTap: () => void;
}

function SpaceCell({ space, cell, prop, owner, highlight, onTap }: SpaceCellProps) {
  const inner = INNER[cell.side];
  const icon = spaceIcon(space);
  const price = 'price' in space ? compactMoney(space.price) : space.kind === 'tax' ? compactMoney(space.amount) : null;
  const horizontal = inner === 'left' || inner === 'right';
  const corner = cell.side === 'corner';
  const outer = inner ? OPPOSITE[inner] : null;

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={space.name}
      className={`font-board relative flex min-h-0 min-w-0 overflow-hidden rounded-[0.8cqw] bg-[#fbf5e6] text-[#2a2118] ${
        highlight ? 'z-10 ring-[0.7cqw] ring-amber-400' : ''
      } ${prop?.mortgaged ? 'opacity-50 grayscale' : ''}`}
      style={{
        gridRow: cell.row + 1,
        gridColumn: cell.col + 1,
        flexDirection: inner ? FLEX_DIR[inner] : 'column',
      }}
    >
      {space.kind === 'property' && (
        <span
          className="flex shrink-0 items-center justify-center text-[2.2cqw] leading-none font-bold text-white"
          style={{
            background: groupColor(space.group),
            [horizontal ? 'width' : 'height']: '24%',
            textShadow: '0 0 2px rgba(0,0,0,.8)',
          }}
        >
          {prop && prop.level > 0 && (prop.level === 5 ? '🏨' : `${prop.level}🏠`)}
        </span>
      )}
      <span
        className={`flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-[0.4cqw] p-[0.35cqw] text-center leading-[0.95] font-semibold uppercase ${
          corner ? 'text-[2.4cqw] font-bold' : 'text-[1.95cqw]'
        }`}
      >
        {icon && <span className={`leading-none ${corner ? 'text-[5cqw]' : 'text-[3.2cqw]'}`}>{icon}</span>}
        <span className="line-clamp-3 break-words">{shortName(space)}</span>
        {price && !corner && <span className="text-[2.1cqw] font-bold text-[#9a3412]">{price}</span>}
        {prop?.mortgaged && <span className="font-bold text-red-700">hipot.</span>}
      </span>
      {owner && outer && (
        <span
          className="absolute"
          style={{
            background: owner,
            [outer]: 0,
            ...(horizontal ? { top: 0, bottom: 0, width: '9%' } : { left: 0, right: 0, height: '9%' }),
            boxShadow: '0 0 0 0.15cqw rgba(0,0,0,.35)',
          }}
        />
      )}
    </button>
  );
}

function Pawns({
  positions,
  looks,
  state,
  current,
}: {
  positions: Record<string, number>;
  looks: Map<string, PlayerLook>;
  state: GameState;
  current: string | undefined;
}) {
  const groups = new Map<number, string[]>();
  for (const player of state.players) {
    if (player.bankrupt) continue;
    const at = positions[player.id] ?? player.position;
    groups.set(at, [...(groups.get(at) ?? []), player.id]);
  }

  return (
    <div className="pointer-events-none absolute inset-0">
      {[...groups.entries()].flatMap(([index, ids]) =>
        ids.map((id, k) => {
          const look = looks.get(id);
          const cell = cellOf(index);
          const col = span(cell.col);
          const row = span(cell.row);
          // Spread pawns that share a space around its center.
          const angle = (k / ids.length) * Math.PI * 2;
          const radius = ids.length > 1 ? 2 : 0;
          const left = col.start + col.size / 2 + Math.cos(angle) * radius;
          const top = row.start + row.size / 2 + Math.sin(angle) * radius;
          const jailed = state.players.find((p) => p.id === id)?.inJail;
          return (
            <span
              key={id}
              className={`absolute z-20 flex h-[5.6cqw] w-[5.6cqw] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[0.5cqw] border-white text-[3cqw] leading-none transition-[left,top] duration-100 ease-out ${
                id === current ? 'animate-turn-glow z-30' : ''
              }`}
              style={{
                left: `${left}%`,
                top: `${top}%`,
                background: look?.color ?? '#a8a29e',
                boxShadow: id === current ? undefined : '0 0 0 0.3cqw rgba(0,0,0,.55), 0 0.8cqw 1.2cqw rgba(0,0,0,.5)',
              }}
              title={look?.name}
            >
              {look?.pawn ?? '●'}
              {jailed && <span className="absolute -right-[1.2cqw] -bottom-[1.2cqw] text-[2.4cqw]">🔒</span>}
            </span>
          );
        }),
      )}
    </div>
  );
}
