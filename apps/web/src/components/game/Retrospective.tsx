// End-of-game retrospective: net worth round by round and the notable moments of the game.
import { highlights, type GameState, type Highlight } from '@dono-da-rua/game-core';
import { useState } from 'react';
import type { PlayerLook } from '../../game/players';
import { money } from '../../game/text';

const W = 320;
const H = 170;
const PAD = { left: 34, right: 52, top: 10, bottom: 20 };

function compact(value: number): string {
  if (Math.abs(value) >= 1000) return `${(value / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`;
  return String(value);
}

function WorthChart({ state, looks }: { state: GameState; looks: Map<string, PlayerLook> }) {
  const worth = state.chronicle?.worth ?? {};
  const series = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    color: looks.get(p.id)?.color ?? '#a8a29e',
    points: worth[p.id] ?? [],
  }));
  const length = Math.max(0, ...series.map((s) => s.points.length));
  const [hover, setHover] = useState<number | null>(null);
  if (length < 2) return null;

  const max = Math.max(1, ...series.flatMap((s) => s.points));
  const x = (i: number) => PAD.left + (i / (length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - v / max) * (H - PAD.top - PAD.bottom);
  const ticks = [0, max / 2, max];
  // End labels, pushed apart so names never overlap.
  const ends = series.map((s) => ({ ...s, end: y(s.points.at(-1) ?? 0) })).sort((a, b) => a.end - b.end);
  for (let i = 1; i < ends.length; i++) ends[i]!.end = Math.max(ends[i]!.end, ends[i - 1]!.end + 11);

  const pick = (clientX: number, rect: DOMRect) => {
    const px = ((clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - PAD.left) / (W - PAD.left - PAD.right)) * (length - 1));
    setHover(Math.max(0, Math.min(length - 1, i)));
  };
  const label = (i: number) => (i === length - 1 && state.status === 'finished' ? 'Fim' : `Rodada ${i + 1}`);

  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-left text-sm font-semibold text-stone-200">Patrimônio por rodada</figcaption>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full touch-none select-none"
          role="img"
          aria-label="Gráfico do patrimônio de cada jogador por rodada"
          onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#44403c" strokeWidth={0.6} />
              <text x={PAD.left - 4} y={y(t) + 3} textAnchor="end" fontSize={8} fill="#a8a29e">
                {compact(Math.round(t))}
              </text>
            </g>
          ))}
          <text x={PAD.left} y={H - 6} fontSize={8} fill="#a8a29e">
            1
          </text>
          <text x={W - PAD.right} y={H - 6} fontSize={8} fill="#a8a29e" textAnchor="end">
            {state.status === 'finished' ? 'fim' : length}
          </text>
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="#a8a29e" strokeWidth={0.8} />}
          {series.map((s) => (
            <polyline
              key={s.id}
              points={s.points.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {hover !== null &&
            series.map((s) =>
              s.points[hover] !== undefined ? (
                <circle key={s.id} cx={x(hover)} cy={y(s.points[hover]!)} r={3.5} fill={s.color} stroke="#1c1917" strokeWidth={2} />
              ) : null,
            )}
          {ends.map((s) => (
            <g key={s.id}>
              <circle cx={W - PAD.right + 4} cy={s.end} r={2.5} fill={s.color} />
              <text x={W - PAD.right + 9} y={s.end + 3} fontSize={8.5} fill="#e7e5e4">
                {s.name.slice(0, 9)}
              </text>
            </g>
          ))}
        </svg>
        {hover !== null && (
          <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 rounded-lg bg-stone-950/95 px-2 py-1 text-left text-xs shadow ring-1 ring-stone-700">
            <p className="font-semibold text-stone-200">{label(hover)}</p>
            {[...series]
              .sort((a, b) => (b.points[hover] ?? 0) - (a.points[hover] ?? 0))
              .map((s) => (
                <p key={s.id} className="flex items-center gap-1 text-stone-300">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
                  {s.name}: {money(s.points[hover] ?? 0)}
                </p>
              ))}
          </div>
        )}
      </div>
    </figure>
  );
}

function highlightText(h: Highlight, name: (id: string | undefined) => string): { icon: string; title: string; text: string } {
  switch (h.id) {
    case 'biggestRent':
      return { icon: '💰', title: 'Maior aluguel', text: `${name(h.otherId)} pagou ${money(h.amount)} a ${name(h.playerId)}` };
    case 'bestDeal':
      return {
        icon: '🤝',
        title: 'Melhor negócio',
        text: `${name(h.playerId)} levou ${money(h.amount)} a mais na troca com ${name(h.otherId)}`,
      };
    case 'landlord':
      return { icon: '🏘️', title: 'Rei do aluguel', text: `${name(h.playerId)} recebeu ${money(h.amount)} de aluguel` };
    case 'unlucky':
      return {
        icon: '🥲',
        title: 'Azarado da noite',
        text: `${name(h.playerId)} pagou ${money(h.amount)} entre aluguéis, impostos e cartas`,
      };
    case 'doubles':
      return {
        icon: '🎲',
        title: 'Mão boa nos dados',
        text: `${name(h.playerId)} tirou ${h.amount} ${h.amount === 1 ? 'dupla' : 'duplas'}`,
      };
    case 'jailbird':
      return {
        icon: '🚔',
        title: 'Freguês da prisão',
        text: `${name(h.playerId)} foi preso ${h.amount} ${h.amount === 1 ? 'vez' : 'vezes'}`,
      };
  }
}

export function Retrospective({ state, looks }: { state: GameState; looks: Map<string, PlayerLook> }) {
  if (!state.chronicle) return null;
  const name = (id: string | undefined) => (id ? (looks.get(id)?.name ?? state.players.find((p) => p.id === id)?.name ?? '?') : '?');
  const items = highlights(state);
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-stone-800/70 p-3 text-left">
      <h3 className="font-bold text-amber-300">📊 Retrospectiva</h3>
      <WorthChart state={state} looks={looks} />
      {items.length > 0 && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map((h) => {
            const t = highlightText(h, name);
            return (
              <li key={h.id} className="flex gap-2 rounded-xl bg-stone-900/70 px-3 py-2 text-sm">
                <span aria-hidden className="text-xl">
                  {t.icon}
                </span>
                <span>
                  <b className="block text-stone-100">{t.title}</b>
                  <span className="text-stone-300">{t.text}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
