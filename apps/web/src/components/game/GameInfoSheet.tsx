// "Partida" sheet: Hora Extra, the rules of this room and the event log.
import type { ActionBody, GameEvent, GameState } from '@dono-da-rua/game-core';
import { money } from '../../game/text';
import {
  AUCTION_LIMIT_CHOICES,
  auctionLimit,
  autoBuy,
  autoEndTurn,
  tipsOn,
  tipsSeen,
  turnAlert,
  usePref,
  type Pref,
} from '../../game/prefs';
import { EventText, eventRowClass } from './EventText';
import { BottomSheet } from '../BottomSheet';
import { confirmThen } from '../ConfirmDialog';

interface GameInfoSheetProps {
  state: GameState;
  myId: string;
  log: GameEvent[];
  act: (body: ActionBody) => void;
  onClose: () => void;
  /** Host only: saves the recording of this game as a file. */
  onDownloadRecording?: (() => void) | undefined;
}

export function GameInfoSheet({ state, myId, log, act, onClose, onDownloadRecording }: GameInfoSheetProps) {
  const { config } = state;
  const rules = config.houseRules;
  const me = state.players.find((p) => p.id === myId);
  const canPropose = state.status === 'playing' && config.overtime.enabled && state.overtime.status === 'off' && me && !me.bankrupt;

  return (
    <BottomSheet title="📜 Partida" open onClose={onClose}>
      <div className="flex flex-col gap-4 text-sm">
        {config.overtime.enabled && (
          <section className="flex flex-col gap-2 rounded-xl bg-stone-800 p-3">
            <h3 className="font-bold">⏱️ Hora Extra</h3>
            <p className="text-stone-300">
              Prejuízos ×{config.overtime.multiplier} por {config.overtime.rounds} rodadas. No fim, vence o maior patrimônio. Começa só se
              todos aceitarem.
            </p>
            {state.overtime.status === 'active' && (
              <p className="font-bold text-red-300">Valendo até a rodada {state.overtime.endsAtRound}.</p>
            )}
            {state.overtime.status === 'voting' && <p className="text-amber-300">Votação em andamento.</p>}
            {canPropose && (
              <button
                type="button"
                onClick={() =>
                  confirmThen(
                    { title: 'Propor a Hora Extra para todos?', message: 'Ela só começa se todos aceitarem.', confirmLabel: 'Propor' },
                    () => act({ type: 'proposeOvertime' }),
                  )
                }
                className="min-h-11 rounded-xl bg-stone-700 font-semibold"
              >
                Propor Hora Extra
              </button>
            )}
          </section>
        )}

        <section className="flex flex-col gap-1 rounded-xl bg-stone-800 p-3 text-stone-300">
          <h3 className="font-bold text-stone-100">Regras desta sala</h3>
          <span>
            Largada: {money(config.passStartAmount)} · Fiança: {money(config.jailFine)}
          </span>
          {(config.exactStartBonus ?? 0) > 0 && <span>⭐ Parar na Largada: mais {money(config.exactStartBonus)} de bônus</span>}
          <span>
            {rules.freeParkingJackpot ? '✅' : '❌'} Prêmio na Parada Livre
            {rules.freeParkingJackpot && ` (acumulado: ${money(state.freeParkingPot)})`}
          </span>
          <span>{rules.doubleOnExactStart ? '✅' : '❌'} Bônus em dobro ao parar na Largada</span>
          <span>{rules.noRentWhileOwnerJailed ? '✅' : '❌'} Dono preso não cobra aluguel</span>
          <span>{rules.cityEvents ? '✅' : '❌'} Eventos da cidade a cada 4 rodadas</span>
          {rules.shortModeRounds !== null && <span>⏳ Modo curto: termina na rodada {rules.shortModeRounds}</span>}
        </section>

        <DevicePrefs />

        {onDownloadRecording && (
          <button type="button" onClick={onDownloadRecording} className="min-h-11 rounded-xl bg-stone-800 font-semibold">
            💾 Baixar a gravação da partida
          </button>
        )}

        <section className="flex flex-col gap-1">
          <h3 className="font-bold">Acontecimentos</h3>
          <ol className="flex flex-col gap-1 text-stone-300">
            {log.length === 0 && <li className="text-stone-500">Nada ainda.</li>}
            {log
              .slice(-60)
              .reverse()
              .map((event, i) => (
                <li key={`${log.length - i}`} className={`rounded-lg bg-stone-800/60 px-3 py-1.5 ${eventRowClass(state, event)}`}>
                  <EventText state={state} event={event} />
                </li>
              ))}
          </ol>
        </section>
      </div>
    </BottomSheet>
  );
}

function Toggle({ pref, label }: { pref: Pref<boolean>; label: string }) {
  const on = usePref(pref);
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" checked={on} onChange={(e) => pref.set(e.target.checked)} className="h-5 w-5 accent-amber-400" />
      <span>{label}</span>
    </label>
  );
}

/** Choices saved on this device only (they do not change the game for the others). */
function DevicePrefs() {
  const limit = usePref(auctionLimit);
  return (
    <section className="flex flex-col gap-1 rounded-xl bg-stone-800 p-3 text-stone-200">
      <h3 className="font-bold text-stone-100">📱 Neste aparelho</h3>
      <Toggle pref={turnAlert} label="Avisar quando for a minha vez (vibrar e piscar a aba)" />
      <Toggle pref={autoEndTurn} label="Passar a vez sozinho quando não houver mais nada a fazer" />
      <Toggle pref={autoBuy} label="Comprar sozinho o imóvel livre em que eu cair, se tiver dinheiro" />
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>Nos leilões, passar sozinho</span>
        <select
          value={limit === null ? 'off' : String(limit)}
          onChange={(e) => auctionLimit.set(e.target.value === 'off' ? null : Number(e.target.value))}
          className="min-h-10 rounded-lg bg-stone-700 px-2"
        >
          {AUCTION_LIMIT_CHOICES.map((choice) => (
            <option key={String(choice)} value={choice === null ? 'off' : String(choice)}>
              {choice === null ? 'nunca' : choice === 0 ? 'em todos' : `acima de ${money(choice)}`}
            </option>
          ))}
        </select>
      </label>
      <Toggle pref={tipsOn} label="Mostrar dicas para iniciantes" />
      <button
        type="button"
        onClick={() => {
          tipsSeen.set([]);
          tipsOn.set(true);
        }}
        className="min-h-10 self-start text-sm text-amber-300 underline"
      >
        Ver as dicas de novo
      </button>
    </section>
  );
}
