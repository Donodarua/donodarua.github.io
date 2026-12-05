import { useState } from 'react';
import { promptInstall } from './pwa';
import { usePwa } from './usePwa';

/** Home screen card that offers to install the game as an app. */
export function InstallCard() {
  const { install } = usePwa();
  const [showSteps, setShowSteps] = useState(false);

  if (install === 'prompt') {
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-stone-600 font-semibold text-stone-200"
      >
        📲 Instalar o jogo
      </button>
    );
  }

  if (install === 'ios') {
    return (
      <div className="rounded-xl border-2 border-stone-700 p-3 text-sm text-stone-300">
        <button type="button" onClick={() => setShowSteps((open) => !open)} className="w-full font-semibold text-stone-200">
          📲 Instalar o jogo no iPhone
        </button>
        {showSteps && (
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>
              Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).
            </li>
            <li>
              Escolha <b>Adicionar à Tela de Início</b>.
            </li>
            <li>Abra o Dono da Rua pelo ícone novo.</li>
          </ol>
        )}
      </div>
    );
  }

  return null;
}
