import { ACHIEVEMENTS, GAME_NAME, type CareerRecord } from '@dono-da-rua/game-core';
import { useState } from 'react';
import { CityScene } from '../components/board/CityScene';
import { PlayerCard } from '../components/PlayerCard';
import { InstallCard } from '../pwa/InstallCard';
import { normalizeRoomCode, ROOM_CODE_LENGTH } from '../net/room-code';
import { parseRecording, type GameRecording } from '../net/recording';
import type { Profile } from '../profile/types';

interface HomeProps {
  profile: Profile;
  career: CareerRecord;
  initialCode: string;
  savedRoomCode: string | null;
  notice: string | null;
  onEditProfile: () => void;
  onCreate: () => void;
  onResume: () => void;
  onJoin: (code: string) => void;
  onReplay: (recording: GameRecording) => void;
}

export function Home({
  profile,
  career,
  initialCode,
  savedRoomCode,
  notice,
  onEditProfile,
  onCreate,
  onResume,
  onJoin,
  onReplay,
}: HomeProps) {
  const [code, setCode] = useState(initialCode);
  const [replayError, setReplayError] = useState<string | null>(null);

  const openRecording = async (file: File | undefined) => {
    if (!file) return;
    const recording = parseRecording(await file.text());
    if (recording) {
      setReplayError(null);
      onReplay(recording);
    } else {
      setReplayError('Este arquivo não é uma gravação do Dono da Rua.');
    }
  };
  const normalized = normalizeRoomCode(code);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-7 px-5 py-8">
      <header
        className="relative isolate overflow-hidden rounded-3xl px-4 pt-8 pb-16 text-center ring-1 ring-white/15 shadow-[0_20px_50px_-15px_rgba(0,0,0,.8)]"
        style={{ containerType: 'inline-size' }}
      >
        <CityScene />
        <div className="animate-float-slow relative">
          <h1 className="title-3d text-[13cqw] leading-none">{GAME_NAME}</h1>
          <p className="mt-3 text-[4.2cqw] font-medium text-stone-100 drop-shadow-[0_1px_2px_rgba(0,0,0,.8)]">
            Compre a cidade, cobre o aluguel e junte Dólas.
          </p>
        </div>
      </header>

      {notice && <p className="rounded-xl bg-red-950 p-3 text-center text-sm text-red-200">{notice}</p>}

      <section className="flex flex-col gap-3 rounded-2xl bg-stone-800 p-4">
        <PlayerCard profile={profile} />
        <button
          type="button"
          onClick={onEditProfile}
          className="flex justify-around rounded-xl bg-stone-900/60 py-2 text-sm text-stone-300"
        >
          <span>
            🏅 <b className="text-stone-100">{career.achievements.length}</b>/{ACHIEVEMENTS.length} conquistas
          </span>
          <span>
            🏆 <b className="text-stone-100">{career.stats.wins}</b> {career.stats.wins === 1 ? 'vitória' : 'vitórias'}
          </span>
        </button>
        <button type="button" onClick={onEditProfile} className="min-h-11 rounded-xl bg-stone-700 font-semibold">
          ✏️ Editar perfil
        </button>
      </section>

      <section className="flex flex-col gap-3">
        <button type="button" onClick={onCreate} className="min-h-16 rounded-2xl bg-amber-400 text-xl font-bold text-stone-900">
          🎲 Criar sala
        </button>
        {savedRoomCode && (
          <button type="button" onClick={onResume} className="min-h-12 rounded-xl border-2 border-amber-400 font-bold text-amber-300">
            Continuar a sala {savedRoomCode}
          </button>
        )}
      </section>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (normalized) onJoin(normalized);
        }}
      >
        <label htmlFor="room-code" className="text-sm font-bold tracking-wide text-stone-300 uppercase">
          Entrar numa sala
        </label>
        <div className="flex gap-2">
          <input
            id="room-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CÓDIGO"
            maxLength={ROOM_CODE_LENGTH + 2}
            autoCapitalize="characters"
            autoComplete="off"
            className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-stone-600 bg-stone-800 px-4 text-center font-mono text-xl tracking-[0.3em] outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={!normalized}
            className="min-h-12 rounded-xl border-2 border-stone-500 px-5 font-bold disabled:opacity-40"
          >
            Entrar
          </button>
        </div>
      </form>

      <section className="flex flex-col gap-2">
        <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-stone-800 text-sm font-semibold text-stone-200">
          🎬 Ver a gravação de uma partida
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              void openRecording(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {replayError && <p className="text-center text-sm text-red-300">{replayError}</p>}
      </section>

      <InstallCard />
    </main>
  );
}
