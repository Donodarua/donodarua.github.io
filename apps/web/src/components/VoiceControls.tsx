import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { SessionView, Session } from '../net/session';
import { VoiceMesh } from '../net/voice';
import type { PeerTransport } from '../net/peer-transport';

interface VoiceControlsProps {
  view: SessionView;
  session: Session;
  transport: PeerTransport;
}

export function VoiceControls({ view, session, transport }: VoiceControlsProps) {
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

  if (!mesh) return null;

  const states = Object.values(voice.calls);
  const failed = states.filter((s) => s === 'failed').length;
  const connected = states.filter((s) => s === 'connected').length;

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
