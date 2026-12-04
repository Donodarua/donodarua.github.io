import { CURRENCY_NAME_PLURAL, GAME_NAME } from '@dono-da-rua/game-core';

export function App() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-stone-900 px-6 py-12 text-stone-100">
      <header className="text-center">
        <h1 className="text-5xl font-black tracking-tight text-amber-400 sm:text-6xl">{GAME_NAME}</h1>
        <p className="mt-3 text-base text-stone-300 sm:text-lg">
          Compre a cidade, cobre o aluguel e junte {CURRENCY_NAME_PLURAL}.
        </p>
      </header>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <button
          type="button"
          disabled
          className="min-h-12 rounded-xl bg-amber-400 px-6 text-lg font-bold text-stone-900 disabled:opacity-50"
        >
          Criar sala
        </button>
        <button
          type="button"
          disabled
          className="min-h-12 rounded-xl border-2 border-stone-500 px-6 text-lg font-bold disabled:opacity-50"
        >
          Entrar na sala
        </button>
        <p className="text-center text-sm text-stone-400">Em breve</p>
      </div>
    </main>
  );
}
