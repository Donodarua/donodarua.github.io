import type { ConfigOverrides, GameConfig, HouseRules } from '@dono-da-rua/game-core';
import { useState, type ReactNode } from 'react';

const money = (value: number) => `D$ ${value.toLocaleString('pt-BR')}`;

function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled: boolean;
}) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3">
      <span className="text-sm">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-6 w-6 shrink-0 accent-amber-400"
      />
    </label>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3">
      <span className="text-sm">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e) => {
          const parsed = Number.parseInt(e.target.value, 10);
          if (Number.isFinite(parsed)) onChange(Math.min(max, Math.max(min, parsed)));
        }}
        className="w-28 rounded-lg border-2 border-stone-600 bg-stone-900 px-2 py-1 text-right disabled:opacity-60"
      />
    </label>
  );
}

const HOUSE_RULES: { key: Exclude<keyof HouseRules, 'shortModeRounds'>; label: string }[] = [
  { key: 'cityEvents', label: 'Eventos da cidade a cada 4 rodadas (festival, greve, apagão...)' },
  { key: 'freeParkingJackpot', label: 'Parada Livre acumula impostos e multas' },
  { key: 'doubleOnExactStart', label: 'Dobro ao parar exatamente na Largada' },
  { key: 'noRentWhileOwnerJailed', label: 'Sem aluguel enquanto o dono está preso' },
];

interface RoomSettingsProps {
  config: GameConfig;
  canEdit: boolean;
  onChange: (overrides: ConfigOverrides) => void;
}

export function RoomSettings({ config, canEdit, onChange }: RoomSettingsProps) {
  const [open, setOpen] = useState(false);
  const disabled = !canEdit;
  const rules = config.houseRules;

  return (
    <section className="rounded-2xl bg-stone-800">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center justify-between px-4 font-bold"
      >
        <span>⚙️ {canEdit ? 'Configurar partida' : 'Regras da partida'}</span>
        <span className="text-sm font-normal text-stone-400">
          {money(config.startingMoney)} · {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div className="flex flex-col gap-1 border-t border-stone-700 px-4 pt-2 pb-4">
          <NumberField
            label="Dinheiro inicial"
            value={config.startingMoney}
            min={1_000}
            max={100_000}
            step={1_000}
            disabled={disabled}
            onChange={(startingMoney) => onChange({ startingMoney })}
          />
          <div className="flex flex-wrap gap-2 pb-2">
            {[10_000, 15_000, 20_000, 25_000].map((value) => (
              <button
                key={value}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ startingMoney: value })}
                className={`min-h-9 rounded-full px-3 text-sm ${
                  config.startingMoney === value ? 'bg-amber-400 font-bold text-stone-900' : 'bg-stone-700'
                } disabled:opacity-60`}
              >
                {value / 1_000} mil
              </button>
            ))}
          </div>

          <h3 className="pt-2 text-xs font-bold tracking-wide text-stone-400 uppercase">Regras da casa</h3>
          {HOUSE_RULES.map(({ key, label }) => (
            <Toggle
              key={key}
              label={label}
              checked={rules[key] === true}
              disabled={disabled}
              onChange={(value) => onChange({ houseRules: { [key]: value } })}
            />
          ))}
          <Toggle
            label="Modo curto (limite de rodadas)"
            checked={rules.shortModeRounds !== null}
            disabled={disabled}
            onChange={(value) => onChange({ houseRules: { shortModeRounds: value ? 30 : null } })}
          />
          {rules.shortModeRounds !== null && (
            <NumberField
              label="Rodadas do modo curto"
              value={rules.shortModeRounds}
              min={5}
              max={200}
              step={5}
              disabled={disabled}
              onChange={(shortModeRounds) => onChange({ houseRules: { shortModeRounds } })}
            />
          )}

          <h3 className="pt-2 text-xs font-bold tracking-wide text-stone-400 uppercase">Hora Extra</h3>
          <Toggle
            label="Permitir propor a Hora Extra"
            checked={config.overtime.enabled}
            disabled={disabled}
            onChange={(enabled) => onChange({ overtime: { enabled } })}
          />
          {config.overtime.enabled && (
            <>
              <NumberField
                label="Rodadas até o fim"
                value={config.overtime.rounds}
                min={1}
                max={50}
                step={1}
                disabled={disabled}
                onChange={(rounds) => onChange({ overtime: { rounds } })}
              />
              <NumberField
                label="Multiplicador dos prejuízos"
                value={config.overtime.multiplier}
                min={2}
                max={5}
                step={1}
                disabled={disabled}
                onChange={(multiplier) => onChange({ overtime: { multiplier } })}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
}
