// Voice chat: a mesh of PeerJS audio calls. Only players who joined the audio are connected;
// in each pair the one with the smaller peer id places the call, so no call is duplicated.
import type { MediaConnection, Peer } from 'peerjs';
import { ViewStore } from './session';

export type CallState = 'connecting' | 'connected' | 'failed';

export interface VoiceView {
  joined: boolean;
  muted: boolean;
  error: string | null;
  calls: Record<string, CallState>;
}

export interface VoiceParticipant {
  voiceId: string | null;
  inVoice: boolean;
}

const CALL_TIMEOUT_MS = 15_000;

export class VoiceMesh extends ViewStore<VoiceView> {
  private stream: MediaStream | null = null;
  private calls = new Map<string, MediaConnection>();
  private audios = new Map<string, HTMLAudioElement>();
  private readonly onCall = (call: MediaConnection) => this.handleIncoming(call);

  constructor(private readonly peer: Peer) {
    super({ joined: false, muted: false, error: null, calls: {} });
    peer.on('call', this.onCall);
  }

  async join(): Promise<boolean> {
    if (this.stream) return true;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this.update({ joined: true, muted: false, error: null });
      return true;
    } catch {
      this.update({ error: 'Não foi possível usar o microfone. Verifique a permissão do navegador.' });
      return false;
    }
  }

  leave(): void {
    for (const id of [...this.calls.keys()]) this.drop(id);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.update({ joined: false, muted: false, calls: {} });
  }

  setMuted(muted: boolean): void {
    this.stream?.getAudioTracks().forEach((t) => (t.enabled = !muted));
    this.update({ muted });
  }

  /** Called whenever the lobby changes: connects to new voice participants, drops the ones who left. */
  sync(participants: VoiceParticipant[], myVoiceId: string | null): void {
    if (!this.stream || !myVoiceId) return;
    const wanted = new Set(
      participants.filter((p) => p.inVoice && p.voiceId && p.voiceId !== myVoiceId).map((p) => p.voiceId as string),
    );
    for (const id of [...this.calls.keys()]) {
      if (!wanted.has(id)) this.drop(id);
    }
    for (const id of wanted) {
      if (this.calls.has(id) || myVoiceId > id) continue;
      this.attach(this.peer.call(id, this.stream));
    }
  }

  destroy(): void {
    this.leave();
    this.peer.off('call', this.onCall);
  }

  // -------------------------------------------------------------------------

  private handleIncoming(call: MediaConnection): void {
    if (!this.stream) {
      call.close();
      return;
    }
    this.calls.get(call.peer)?.close();
    call.answer(this.stream);
    this.attach(call);
  }

  private attach(call: MediaConnection): void {
    const id = call.peer;
    this.calls.set(id, call);
    this.setCallState(id, 'connecting');
    const timer = setTimeout(() => {
      if (this.getView().calls[id] === 'connecting') this.setCallState(id, 'failed');
    }, CALL_TIMEOUT_MS);

    call.on('stream', (remote) => {
      clearTimeout(timer);
      let audio = this.audios.get(id);
      if (!audio) {
        audio = new Audio();
        audio.autoplay = true;
        this.audios.set(id, audio);
      }
      audio.srcObject = remote;
      void audio.play().catch(() => undefined);
      this.setCallState(id, 'connected');
    });
    call.on('close', () => {
      clearTimeout(timer);
      if (this.calls.get(id) === call) this.drop(id);
    });
    call.on('error', () => {
      clearTimeout(timer);
      this.setCallState(id, 'failed');
    });
  }

  private drop(id: string): void {
    const call = this.calls.get(id);
    this.calls.delete(id);
    call?.close();
    const audio = this.audios.get(id);
    if (audio) {
      audio.srcObject = null;
      this.audios.delete(id);
    }
    const calls = { ...this.getView().calls };
    delete calls[id];
    this.update({ calls });
  }

  private setCallState(id: string, state: CallState): void {
    this.update({ calls: { ...this.getView().calls, [id]: state } });
  }

}
