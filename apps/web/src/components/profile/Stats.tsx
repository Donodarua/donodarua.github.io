// Career numbers of this device's player.
import type { CareerStats } from '@dono-da-rua/game-core';
import type { ReactNode } from 'react';
import { money } from '../../game/text';

function Tile({ label, value, big }: { label: string; value: ReactNode; big?: boolean }) {
  return (
    <div className={`flex flex-col justify-center rounded-xl bg-stone-800 px-3 py-2 ${big ? 'col-span-1' : ''}`}>
      <span className={`font-bold tabular-nums ${big ? 'text-2xl text-amber-300' : 'text-lg'}`}>{value}</span>
      <span className="text-xs leading-tight text-stone-400">{label}</span>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-bold tracking-wide text-stone-300 uppercase">{title}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{children}</div>
    </section>
  );
}

export function Stats({ stats }: { stats: CareerStats }) {
  const rate = stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;
  const n = (value: number) => value.toLocaleString('pt-BR');
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-3 gap-2">
        <Tile big label="partidas" value={n(stats.gamesPlayed)} />
        <Tile big label="vitórias" value={n(stats.wins)} />
        <Tile big label="de vitórias" value={`${rate}%`} />
      </div>
      {stats.gamesPlayed === 0 && (
        <p className="rounded-xl bg-stone-800 p-3 text-center text-sm text-stone-300">
          Termine uma partida para começar as suas estatísticas.
        </p>
      )}
      <Group title="Resultados">
        <Tile label="vitórias seguidas agora" value={n(stats.winStreak)} />
        <Tile label="melhor sequência de vitórias" value={n(stats.bestWinStreak)} />
        <Tile label="falências" value={n(stats.bankruptcies)} />
        <Tile label="rivais levados à falência" value={n(stats.playersBankrupted)} />
        <Tile label="partidas com Hora Extra" value={n(stats.overtimeGames)} />
        <Tile label="maior patrimônio" value={money(stats.bestNetWorth)} />
      </Group>
      <Group title="Imóveis">
        <Tile label="comprados" value={n(stats.propertiesBought)} />
        <Tile label="leilões vencidos" value={n(stats.auctionsWon)} />
        <Tile label="casas construídas" value={n(stats.housesBuilt)} />
        <Tile label="hotéis construídos" value={n(stats.hotelsBuilt)} />
        <Tile label="negociações fechadas" value={n(stats.tradesDone)} />
      </Group>
      <Group title="Dinheiro">
        <Tile label="aluguel recebido" value={money(stats.rentReceived)} />
        <Tile label="aluguel pago" value={money(stats.rentPaid)} />
        <Tile label="maior aluguel recebido" value={money(stats.biggestRent)} />
      </Group>
      <Group title="Pelo tabuleiro">
        <Tile label="dados iguais" value={n(stats.doubles)} />
        <Tile label="cartas tiradas" value={n(stats.cardsDrawn)} />
        <Tile label="voltas pela Largada" value={n(stats.passedStart)} />
        <Tile label="idas à prisão" value={n(stats.jailVisits)} />
      </Group>
    </div>
  );
}
