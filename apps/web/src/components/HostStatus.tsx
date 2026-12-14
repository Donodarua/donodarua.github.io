import { useWakeLock } from '../hooks/useWakeLock';

/** Host-only banner: keeps the screen awake and reminds the host to keep the tab visible. */
export function HostStatus() {
  const { status, hidden } = useWakeLock(true);

  const lock =
    status === 'active'
      ? { text: '🔆 Tela mantida ativa', style: 'bg-green-950 text-green-200' }
      : status === 'unsupported'
        ? {
            text: '⚠️ Este navegador não consegue manter a tela ligada. Desative o descanso de tela.',
            style: 'bg-amber-950 text-amber-200',
          }
        : status === 'off'
          ? null
          : { text: '⚠️ Não foi possível manter a tela ligada. Toque na tela de vez em quando.', style: 'bg-amber-950 text-amber-200' };

  return (
    <div className="flex flex-col gap-1 text-xs">
      {lock && <p className={`rounded-lg px-3 py-2 ${lock.style}`}>{lock.text}</p>}
      <p className="rounded-lg bg-stone-800 px-3 py-2 text-stone-300">
        Você é o anfitrião: mantenha esta aba aberta e visível. Abas em segundo plano deixam o jogo lento
        {hidden ? ' (a aba está oculta agora).' : '.'}
      </p>
    </div>
  );
}
