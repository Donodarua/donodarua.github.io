import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { confirmThen } from '../components/ConfirmDialog';
import type { GameSheet } from '../components/board/CenterPanel';
import { ChatPanel } from '../components/Chat';
import { ReactionTray } from '../components/game/Reactions';
import { VoiceControls } from '../components/VoiceControls';
import { usePref } from '../game/prefs';
import { hasMusic, isMuted, musicOn, setMuted, subscribeMuted, unlockAudio } from '../game/sound';
import { useSession } from '../hooks/useSession';
import type { HostSession } from '../net/host-session';
import { hasRelay } from '../net/ice';
import type { PeerTransport } from '../net/peer-transport';
import type { Session } from '../net/session';
import { Game } from './Game';
import { Lobby } from './Lobby';

/** This build has a TURN relay for networks that block direct connections (net/ice.ts). */
const RELAY = hasRelay(import.meta.env);

interface RoomProps {
  session: Session;
  host: HostSession | null;
  transport: PeerTransport;
  onLeave: () => void;
  onEditProfile: () => void;
}

function NavButton({
  icon,
  label,
  onClick,
  active,
  badge,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  active?: boolean;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] leading-tight font-medium transition-colors ${
        active ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40' : 'text-stone-300'
      }`}
    >
      <span className={`text-xl leading-none transition-transform ${active ? '-translate-y-0.5 scale-110' : ''}`}>{icon}</span>
      {label}
      {badge !== undefined && badge > 0 && (
        <span className="absolute top-0 right-1 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{badge}</span>
      )}
    </button>
  );
}

export function Room({ session, host, transport, onLeave, onEditProfile }: RoomProps) {
  const view = useSession(session);
  const [chatOpen, setChatOpen] = useState(false);
  const [sheet, setSheetState] = useState<GameSheet | null>(null);
  const [seen, setSeen] = useState(0);
  const [reacting, setReacting] = useState(false);
  const muted = useSyncExternalStore(subscribeMuted, isMuted);
  const music = usePref(musicOn);
  useEffect(() => {
    if (chatOpen) setSeen(view.chat.length);
  }, [chatOpen, view.chat.length]);
  const unread = chatOpen ? 0 : Math.max(0, view.chat.length - seen);
  // Any touch during the game tells the host this person is playing (REGRAS.md 12.2).
  const playing = view.game !== null;
  useEffect(() => {
    if (!playing) return;
    const active = () => session.markActive();
    window.addEventListener('pointerdown', active);
    window.addEventListener('keydown', active);
    return () => {
      window.removeEventListener('pointerdown', active);
      window.removeEventListener('keydown', active);
    };
  }, [playing, session]);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (view.status !== 'connecting') return;
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 15_000);
    return () => clearTimeout(timer);
  }, [view.status]);

  // Only one panel at a time: chat and game sheets share the bottom of the screen.
  const setSheet = (next: GameSheet | null) => {
    setSheetState(next);
    if (next) {
      setChatOpen(false);
      setReacting(false);
    }
  };
  const toggleChat = () => {
    setChatOpen((open) => !open);
    setSheetState(null);
    setReacting(false);
  };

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
    const message = host ? 'Encerrar a sala? A partida acaba para todos.' : 'Sair da sala? Você pode voltar depois com o mesmo código.';
    confirmThen({ title: message, confirmLabel: host ? 'Encerrar' : 'Sair', tone: 'danger' }, onLeave);
  };

  const inGame = view.game !== null && view.myId !== null;
  let nav: ReactNode;
  if (inGame) {
    const toggle = (s: GameSheet) => setSheet(sheet === s ? null : s);
    const trade = view.game?.trade;
    const watchingTrade = trade !== null && trade !== undefined && trade.from !== view.myId && trade.to !== view.myId;
    nav = (
      <>
        <NavButton icon="🏠" label="Propriedades" active={sheet === 'properties'} onClick={() => toggle('properties')} />
        <NavButton
          icon={watchingTrade ? '👀' : '🤝'}
          label={watchingTrade ? 'Acompanhar' : 'Negociar'}
          active={sheet === 'trade'}
          onClick={() => toggle('trade')}
        />
        <NavButton icon="📜" label="Partida" active={sheet === 'log'} onClick={() => toggle('log')} />
        <NavButton icon="💬" label="Chat" active={chatOpen} badge={unread} onClick={toggleChat} />
        <NavButton icon="😀" label="Reagir" active={reacting} onClick={() => setReacting((open) => !open)} />
        <VoiceControls view={view} session={session} transport={transport} compact />
      </>
    );
  } else {
    nav = (
      <>
        <button type="button" onClick={toggleChat} className="relative min-h-11 rounded-xl bg-stone-700 px-4 font-semibold">
          💬 Chat
          {unread > 0 && <span className="absolute -top-1 -right-1 rounded-full bg-red-600 px-1.5 text-xs font-bold">{unread}</span>}
        </button>
        <VoiceControls view={view} session={session} transport={transport} />
      </>
    );
  }

  return (
    <main
      className={`mx-auto flex min-h-dvh w-full flex-col gap-3 pt-3 pb-24 ${inGame ? 'max-w-lg px-2 sm:px-4 lg:max-w-6xl' : 'max-w-lg px-4'}`}
      onPointerDown={unlockAudio}
    >
      <header className="flex items-center justify-between gap-2">
        <button type="button" onClick={leave} className="min-h-11 rounded-xl px-2 text-stone-300">
          ← {host ? 'Encerrar' : 'Sair'}
        </button>
        <span className="font-mono text-sm text-stone-400">Sala {view.code}</span>
        <span className="flex items-center">
          {hasMusic && inGame && (
            <button
              type="button"
              onClick={() => musicOn.set(!music)}
              className={`min-h-11 rounded-xl px-2 text-lg ${music ? '' : 'opacity-40'}`}
              aria-label={music ? 'Desligar a música' : 'Ligar a música'}
              title={music ? 'Música ligada' : 'Música desligada'}
            >
              🎵
            </button>
          )}
          <button
            type="button"
            onClick={() => setMuted(!muted)}
            className="min-h-11 rounded-xl px-2 text-lg"
            aria-label={muted ? 'Ligar sons do jogo' : 'Silenciar sons do jogo'}
            title={muted ? 'Sons desligados' : 'Sons ligados'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button type="button" onClick={onEditProfile} className="min-h-11 rounded-xl px-2 text-stone-300">
            ✏️ Perfil
          </button>
        </span>
      </header>

      {view.status === 'connecting' && (
        <div className="rounded-xl bg-stone-800 p-3 text-center text-stone-300">
          <p>Conectando à sala...</p>
          {slow && (
            <p className="mt-2 text-sm text-stone-400">
              Está demorando. Confira o código da sala e peça ao anfitrião para deixar a aba do jogo aberta e visível.
              {!RELAY && ' Se você estiver nos dados móveis (4G/5G), tente pelo Wi-Fi: algumas redes bloqueiam a conexão direta.'}
            </p>
          )}
        </div>
      )}
      {view.status === 'hostLost' && (
        <p className="rounded-xl bg-red-950 p-3 text-center text-red-200">⚠️ Anfitrião desconectado. Tentando reconectar...</p>
      )}

      {inGame ? (
        <Game view={view} session={session} host={host} sheet={sheet} setSheet={setSheet} onLeave={leave} />
      ) : (
        view.status !== 'connecting' && <Lobby view={view} host={host} />
      )}

      {inGame && reacting && (
        <ReactionTray
          onClose={() => setReacting(false)}
          onPick={(emoji) => {
            session.react(emoji);
            setReacting(false);
          }}
        />
      )}
      <ChatPanel view={view} session={session} open={chatOpen} onClose={() => setChatOpen(false)} />
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-gradient-to-b from-stone-900/85 to-stone-950/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-10px_rgba(0,0,0,.6)] backdrop-blur-lg">
        <div className={`mx-auto flex h-16 max-w-lg items-center gap-2 px-3 ${inGame ? 'justify-around' : 'justify-between'}`}>{nav}</div>
      </nav>
    </main>
  );
}
