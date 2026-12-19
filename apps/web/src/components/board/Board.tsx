// The board: 40 spaces on the border of an 11x11 grid, pawns on top, an animated city in the
// middle. On a portrait phone the board stretches vertically to use the free height.
import type { GameState, PropertyState, Space } from '@dono-da-rua/game-core';
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { cellOf, compactMoney, groupColor, propertyIcon, shortName, spaceIcon, type Cell } from '../../game/board-style';
import type { PlayerLook } from '../../game/players';
import { usePinchZoom } from '../../hooks/usePinchZoom';
import { CityScene } from './CityScene';

const CORNER = 1.6;
const UNITS = CORNER * 2 + 9;
const TEMPLATE = `${CORNER}fr repeat(9, 1fr) ${CORNER}fr`;
/** How much taller than wide the board may get on a phone. */
const MAX_STRETCH = 1.6;
/** Green felt under the spaces, lighter in the middle like a lamp over the table. */
const FELT = 'radial-gradient(ellipse at 50% 45%, #1a6a56 0%, #11473b 55%, #0b2f28 100%)';
const ZOOM_BUTTON = 'h-9 rounded-xl bg-stone-950/60 ring-1 ring-white/15 backdrop-blur-sm';
/** Paper of the spaces: warm cream with a light fold at the bottom; corners a little golden. */
const PAPER = 'linear-gradient(180deg, #fffaf0 0%, #f6eedb 100%)';
const CORNER_PAPER = 'linear-gradient(145deg, #fff6d6 0%, #f8e3a3 100%)';
/** Shine laid over a group's color band. */
const GLOSS = 'linear-gradient(180deg, rgba(255,255,255,.38) 0%, rgba(255,255,255,0) 50%, rgba(0,0,0,.14) 100%)';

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
        className={`relative w-full overflow-hidden rounded-[1.4rem] ring-1 ring-white/15 ${height === null ? 'aspect-square' : ''}`}
        style={{
          touchAction: zoomed ? 'none' : 'pan-y',
          height: height ?? undefined,
          boxShadow:
            '0 0 0 5px #0a2621, 0 0 0 6px rgba(255,255,255,.08), 0 24px 60px -12px rgba(0,0,0,.75), 0 0 80px -20px rgba(124,58,237,.45)',
        }}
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
            className="grid h-full w-full gap-[0.4cqw] p-[0.7cqw]"
            style={{ gridTemplateColumns: TEMPLATE, gridTemplateRows: TEMPLATE, background: FELT }}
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
              style={{
                gridRow: '2 / 11',
                gridColumn: '2 / 11',
                boxShadow: 'inset 0 0 0 0.3cqw rgba(0,0,0,.35), inset 0 0.8cqw 2.5cqw rgba(0,0,0,.45)',
              }}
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
          <button type="button" onClick={reset} className={`${ZOOM_BUTTON} px-2 text-xs`} aria-label="Ver tabuleiro inteiro">
            ⤢
          </button>
        )}
        <button type="button" onClick={zoomOut} className={`${ZOOM_BUTTON} w-9 text-lg`} aria-label="Diminuir zoom">
          −
        </button>
        <button type="button" onClick={zoomIn} className={`${ZOOM_BUTTON} w-9 text-lg`} aria-label="Aumentar zoom">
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
  const street = propertyIcon(space);
  const price = 'price' in space ? compactMoney(space.price) : space.kind === 'tax' ? compactMoney(space.amount) : null;
  const horizontal = inner === 'left' || inner === 'right';
  const corner = cell.side === 'corner';
  const outer = inner ? OPPOSITE[inner] : null;

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={space.name}
      className={`font-board relative flex min-h-0 min-w-0 overflow-hidden rounded-[0.8cqw] text-[#2a2118] ${
        highlight ? 'z-10 ring-[0.7cqw] ring-amber-400' : ''
      } ${prop?.mortgaged ? 'opacity-50 grayscale' : ''}`}
      style={{
        gridRow: cell.row + 1,
        gridColumn: cell.col + 1,
        flexDirection: inner ? FLEX_DIR[inner] : 'column',
        background: corner ? CORNER_PAPER : PAPER,
        boxShadow: 'inset 0 -0.35cqw 0 rgba(120,90,40,.16), 0 0.25cqw 0.5cqw rgba(0,0,0,.35)',
      }}
    >
      {space.kind === 'property' && (
        <span
          className={`flex shrink-0 items-center justify-center gap-[0.15cqw] ${horizontal ? 'flex-col' : ''}`}
          style={{
            background: `${GLOSS}, ${groupColor(space.group)}`,
            [horizontal ? 'width' : 'height']: '24%',
          }}
        >
          {prop && prop.level > 0 && <Buildings level={prop.level} />}
        </span>
      )}
      {street && (
        <span
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-[6.5cqw] leading-none opacity-[0.3]"
          aria-hidden
        >
          {street}
        </span>
      )}
      <span
        className={`relative flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-[0.4cqw] p-[0.35cqw] text-center leading-[0.95] font-semibold uppercase ${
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

/** Little green houses (levels 1-4) or one red hotel (level 5) on a street's color band. */
function Buildings({ level }: { level: number }) {
  const label = level === 5 ? 'hotel' : `${level} ${level === 1 ? 'casa' : 'casas'}`;
  if (level === 5) {
    return (
      <svg
        viewBox="0 0 20 10"
        className="h-[2.4cqw] w-[4.4cqw] drop-shadow-[0_0.15cqw_0.1cqw_rgba(0,0,0,.5)]"
        role="img"
        aria-label={label}
      >
        <path d="M1 9.5V3.5L10 0.8L19 3.5V9.5Z" fill="#dc2626" stroke="#fff" strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M4 5h2v2H4zM9 5h2v2H9zM14 5h2v2h-2z" fill="#fde68a" />
      </svg>
    );
  }
  return (
    <span className="contents" role="img" aria-label={label}>
      {Array.from({ length: level }, (_, i) => (
        <svg key={i} viewBox="0 0 10 10" className="h-[1.9cqw] w-[1.9cqw] drop-shadow-[0_0.15cqw_0.1cqw_rgba(0,0,0,.5)]" aria-hidden>
          <path d="M1 9.4V4.6L5 1L9 4.6V9.4Z" fill="#16a34a" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
          <rect x="4" y="6" width="2" height="3.4" fill="#bbf7d0" />
        </svg>
      ))}
    </span>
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
              className={`absolute z-20 h-[5.8cqw] w-[5.8cqw] -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-100 ease-out ${
                id === current ? 'z-30' : ''
              }`}
              style={{ left: `${left}%`, top: `${top}%` }}
              title={look?.name}
            >
              {/* The shadow stays on the board while the pawn hops. */}
              <span className="absolute inset-x-[10%] -bottom-[0.9cqw] h-[1.4cqw] rounded-full bg-black/45 blur-[0.4cqw]" />
              {/* Remounted on every space it reaches, so the hop replays at each step. */}
              <span
                key={index}
                className={`animate-pawn-hop absolute inset-0 flex items-center justify-center rounded-full border-[0.5cqw] border-white text-[3cqw] leading-none ${
                  id === current ? 'animate-turn-glow' : ''
                }`}
                style={{
                  background: `radial-gradient(circle at 34% 28%, rgba(255,255,255,.65) 0%, rgba(255,255,255,0) 42%), ${look?.color ?? '#a8a29e'}`,
                  boxShadow: id === current ? undefined : '0 0 0 0.3cqw rgba(0,0,0,.5), inset 0 -0.6cqw 0.8cqw rgba(0,0,0,.3)',
                }}
              >
                <span className="drop-shadow-[0_0.2cqw_0.1cqw_rgba(0,0,0,.45)]">{look?.pawn ?? '●'}</span>
              </span>
              {jailed && <span className="absolute -right-[1.2cqw] -bottom-[1.2cqw] z-10 text-[2.4cqw]">🔒</span>}
            </span>
          );
        }),
      )}
    </div>
  );
}
