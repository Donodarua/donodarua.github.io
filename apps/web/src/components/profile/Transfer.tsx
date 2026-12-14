// Move the profile to another device: export it as a code, or import a code.
import type { CareerRecord } from '@dono-da-rua/game-core';
import { useState } from 'react';
import { exportProfile, importProfile } from '../../profile/share';
import type { Profile } from '../../profile/types';
import { askConfirm } from '../ConfirmDialog';

interface TransferProps {
  profile: Profile;
  career: CareerRecord;
  /** False on the first visit, before a profile is saved. */
  canExport: boolean;
  onImport: (profile: Profile, career: CareerRecord) => void;
}

export function Transfer({ profile, career, canExport, onImport }: TransferProps) {
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [input, setInput] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      setCode(await exportProfile(profile, career));
      setCopied(false);
    } catch {
      setMessage('Este navegador não conseguiu gerar o código.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
      setMessage('Não deu para copiar sozinho: selecione o código e copie.');
    }
  };

  const share = async () => {
    if (!code) return;
    try {
      await navigator.share({ title: 'Meu perfil do Dono da Rua', text: code });
    } catch {
      // Cancelled by the user.
    }
  };

  const load = async () => {
    setBusy(true);
    setMessage(null);
    const result = await importProfile(input);
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    const ok = await askConfirm({
      title: `Trocar o perfil deste aparelho pelo de "${result.profile.name}"?`,
      message:
        `Vêm junto ${result.career.achievements.length} conquistas e ${result.career.stats.gamesPlayed} partidas. ` +
        'O perfil atual deste aparelho será substituído.',
      confirmLabel: 'Trocar',
      tone: 'danger',
    });
    if (ok) onImport(result.profile, result.career);
  };

  return (
    <div className="flex flex-col gap-6">
      {canExport && (
        <section className="flex flex-col gap-2 rounded-2xl bg-stone-800 p-4">
          <h2 className="font-bold">📤 Levar para outro aparelho</h2>
          <p className="text-sm text-stone-300">
            Gere um código com o seu visual, estatísticas e conquistas. No outro aparelho, abra Meu perfil, vá em Levar e cole o código.
          </p>
          {!code ? (
            <button
              type="button"
              onClick={() => void generate()}
              disabled={busy}
              className="min-h-11 rounded-xl bg-amber-400 font-bold text-stone-900"
            >
              Gerar código do perfil
            </button>
          ) : (
            <>
              <textarea
                readOnly
                value={code}
                onFocus={(e) => e.currentTarget.select()}
                rows={4}
                className="rounded-xl border-2 border-stone-600 bg-stone-900 p-2 font-mono text-xs break-all text-stone-300"
              />
              <p className="text-xs text-stone-400">{code.length.toLocaleString('pt-BR')} caracteres. Com foto, o código fica maior.</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void copy()}
                  className="min-h-11 flex-1 rounded-xl bg-amber-400 font-bold text-stone-900"
                >
                  {copied ? '✅ Copiado' : '📋 Copiar'}
                </button>
                {'share' in navigator && (
                  <button type="button" onClick={() => void share()} className="min-h-11 flex-1 rounded-xl bg-stone-700 font-semibold">
                    📲 Enviar
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2 rounded-2xl bg-stone-800 p-4">
        <h2 className="font-bold">📥 Trazer um perfil</h2>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Cole aqui o código (começa com DDR1.)"
          rows={4}
          autoComplete="off"
          spellCheck={false}
          className="rounded-xl border-2 border-stone-600 bg-stone-900 p-2 font-mono text-xs outline-none focus:border-amber-400"
        />
        <button
          type="button"
          onClick={() => void load()}
          disabled={busy || input.trim().length === 0}
          className="min-h-11 rounded-xl border-2 border-amber-400 font-bold text-amber-300 disabled:opacity-40"
        >
          Importar perfil
        </button>
      </section>

      {message && <p className="rounded-xl bg-red-950 p-3 text-center text-sm text-red-200">{message}</p>}
    </div>
  );
}
