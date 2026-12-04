import { useEffect, useState } from 'react';
import { ChatPanel } from '../components/Chat';
import { VoiceControls } from '../components/VoiceControls';
import { useSession } from '../hooks/useSession';
import type { HostSession } from '../net/host-session';
import type { PeerTransport } from '../net/peer-transport';
import type { Session } from '../net/session';
import { GameTest } from './GameTest';
import { Lobby } from './Lobby';

interface RoomProps {
  session: Session;
  host: HostSession | null;
  transport: PeerTransport;
  onLeave: () => void;
  onEditProfile: () => void;
}

export function Room({ session, host, transport, onLeave, onEditProfile }: RoomProps) {
  const view = useSession(session);
  const [chatOpen, setChatOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    if (chatOpen) setSeen(view.chat.length);
  }, [chatOpen, view.chat.length]);
  const unread = chatOpen ? 0 : Math.max(0, view.chat.length - seen);

  if (view.status === 'failed' || view.status === 'rejected') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg text-stone-200">{view.notice ?? 'Não foi possível entrar na sala.'}</p>
        <button type="button" onClick={onLeave} className="min-h-12 rounded-xl bg-amber-400 px-6 font-bold text-stone-900">
          Voltar ao início
        </button>
      </main>
    );
  }

  const leave = () => {
    const message = host
      ? 'Encerrar a sala? A partida acaba para todos.'
      : 'Sair da sala? Você pode voltar depois com o mesmo código.';
    if (window.confirm(message)) onLeave();
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-4 px-4 pt-4 pb-24">
      <header className="flex items-center justify-between gap-2">
        <button type="button" onClick={leave} className="min-h-11 rounded-xl px-3 text-stone-300">
          ← {host ? 'Encerrar' : 'Sair'}
        </button>
        <span className="font-mono text-sm text-stone-400">Sala {view.code}</span>
        <button type="button" onClick={onEditProfile} className="min-h-11 rounded-xl px-3 text-stone-300">
          ✏️ Perfil
        </button>
      </header>

      {view.status === 'connecting' && (
        <p className="rounded-xl bg-stone-800 p-3 text-center text-stone-300">Conectando à sala...</p>
      )}
      {view.status === 'hostLost' && (
        <p className="rounded-xl bg-red-950 p-3 text-center text-red-200">
          ⚠️ Anfitrião desconectado. Tentando reconectar...
        </p>
      )}

      {view.game ? <GameTest view={view} session={session} /> : view.status !== 'connecting' && <Lobby view={view} host={host} />}

      <ChatPanel view={view} session={session} open={chatOpen} onClose={() => setChatOpen(false)} />
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-800 bg-stone-900/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-between gap-2 px-4">
          <button
            type="button"
            onClick={() => setChatOpen((o) => !o)}
            className="relative min-h-11 rounded-xl bg-stone-700 px-4 font-semibold"
          >
            💬 Chat
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 rounded-full bg-red-600 px-1.5 text-xs font-bold">{unread}</span>
            )}
          </button>
          <VoiceControls view={view} session={session} transport={transport} />
        </div>
      </nav>
    </main>
  );
}
