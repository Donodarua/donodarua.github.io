import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { SessionView, Session } from '../net/session';
import { VoiceMesh } from '../net/voice';
import type { PeerTransport } from '../net/peer-transport';

interface VoiceControlsProps {
  view: SessionView;
  session: Session;
  transport: PeerTransport;
  /** Small icon button for the game's bottom bar; the options open in a little menu. */
  compact?: boolean;
}

export function VoiceControls({ view, session, transport, compact = false }: VoiceControlsProps) {
  const peer = view.myPeerId ? transport.peer : null;
  const mesh = useMemo(() => (peer ? new VoiceMesh(peer) : null), [peer]);
  useEffect(() => () => mesh?.destroy(), [mesh]);

  const empty = useMemo(() => ({ joined: false, muted: false, error: null, calls: {} }), []);
  const voice = useSyncExternalStore(
    mesh?.subscribe ?? (() => () => undefined),
    mesh?.getView ?? (() => empty),
  );

  const participants = view.lobby?.players;
  useEffect(() => {
    if (mesh && participants) mesh.sync(participants, view.myPeerId);
  }, [mesh, participants, view.myPeerId, voice.joined]);

  // Rejoining after a reconnect: tell the host again that we are in the audio.
  useEffect(() => {
    if (voice.joined && view.status === 'open') session.setInVoice(true);
  }, [voice.joined, view.status, session]);

  const [menu, setMenu] = useState(false);
  if (!mesh) return null;

  const states = Object.values(voice.calls);
  const failed = states.filter((s) => s === 'failed').length;
  const connected = states.filter((s) => s === 'connected').length;

  if (compact) {
    const icon = !voice.joined ? '🎙️' : voice.muted ? '🔇' : '🗣️';
    const label = !voice.joined ? 'Áudio' : voice.muted ? 'Mudo' : 'Falando';
    return (
      <div className="relative flex min-w-0 flex-1">
        <button
          type="button"
          onClick={() => {
            if (voice.joined || voice.error) setMenu((m) => !m);
            else void mesh.join().then((ok) => !ok && setMenu(true));
          }}
          className={`relative flex min-h-12 w-full flex-col items-center justify-center rounded-xl text-[11px] leading-tight ${
            voice.joined && !voice.muted ? 'text-green-400' : 'text-stone-300'
          }`}
        >
          <span className="text-lg leading-none">{icon}</span>
          {label}
          {(failed > 0 || voice.error) && <span className="absolute top-1 right-2 h-2 w-2 rounded-full bg-red-500" />}
        </button>
        {menu && (
          <div className="absolute right-0 bottom-14 z-40 flex w-56 flex-col gap-2 rounded-xl border border-stone-700 bg-stone-900 p-3 text-sm shadow-2xl">
            {voice.error && <p className="text-red-400">{voice.error}</p>}
            {voice.joined && (
              <>
                <p className="text-stone-400">
                  {connected} na chamada
                  {failed > 0 && <span className="text-red-400"> · voz falhou com {failed}</span>}
                </p>
                <button
                  type="button"
                  onClick={() => mesh.setMuted(!voice.muted)}
                  className={`min-h-10 rounded-lg font-semibold ${voice.muted ? 'bg-green-700' : 'bg-red-800'}`}
                >
                  {voice.muted ? 'Ligar microfone' : 'Silenciar microfone'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    mesh.leave();
                    session.setInVoice(false);
                    setMenu(false);
                  }}
                  className="min-h-10 rounded-lg bg-stone-700"
                >
                  Sair do áudio
                </button>
              </>
            )}
            {!voice.joined && (
              <button
                type="button"
                onClick={() => void mesh.join().then((ok) => ok && setMenu(false))}
                className="min-h-10 rounded-lg bg-stone-700"
              >
                Tentar de novo
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (!voice.joined) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void mesh.join()}
          className="min-h-11 rounded-xl bg-stone-700 px-3 text-sm font-semibold"
        >
          🎙️ Entrar no áudio
        </button>
        {voice.error && <span className="text-xs text-red-400">{voice.error}</span>}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => mesh.setMuted(!voice.muted)}
        className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${voice.muted ? 'bg-red-800' : 'bg-green-700'}`}
      >
        {voice.muted ? '🔇 Mudo' : '🎙️ Falando'}
      </button>
      <button
        type="button"
        onClick={() => {
          mesh.leave();
          session.setInVoice(false);
        }}
        className="min-h-11 rounded-xl bg-stone-700 px-3 text-sm"
      >
        Sair do áudio
      </button>
      <span className="text-xs text-stone-400">
        {connected} na chamada
        {failed > 0 && <span className="text-red-400"> · voz falhou com {failed}</span>}
      </span>
    </div>
  );
}
