// Real network: PeerJS with its free broker, and our own ICE servers (net/ice.ts): PeerJS's
// default TURN relays no longer exist.
import type { DataConnection, Peer, PeerError } from 'peerjs';
import { ChunkAssembler, splitMessage } from './chunking';
import { iceServers } from './ice';
import { TransportError, type Connection, type Transport } from './transport';

const CONNECT_TIMEOUT_MS = 10_000;
let nextChunkId = 0;

class PeerConnection implements Connection {
  readonly remoteId: string;
  private readonly assembler = new ChunkAssembler();
  private readonly handlers: ((message: unknown) => void)[] = [];

  constructor(private readonly connection: DataConnection) {
    this.remoteId = connection.peer;
  }

  send(message: unknown): void {
    if (!this.connection.open) return;
    nextChunkId += 1;
    // Big messages (photos, long games) go in pieces: PeerJS drops JSON messages over ~16 KB.
    for (const part of splitMessage(message, `${Date.now().toString(36)}-${nextChunkId}`)) void this.connection.send(part);
  }

  close(): void {
    this.connection.close();
  }

  onMessage(handler: (message: unknown) => void): void {
    if (this.handlers.length === 0) {
      this.connection.on('data', (data) => {
        const whole = this.assembler.push(data);
        if (whole) this.handlers.forEach((h) => h(whole.message));
      });
    }
    this.handlers.push(handler);
  }

  onClose(handler: () => void): void {
    let done = false;
    const once = () => {
      if (done) return;
      done = true;
      handler();
    };
    this.connection.on('close', once);
    this.connection.on('error', once);
  }
}

export class PeerTransport implements Transport {
  peer: Peer | null = null;
  private destroyed = false;
  private connectionHandlers: ((connection: Connection) => void)[] = [];
  private pending = new Map<string, (error: TransportError) => void>();

  async open(id?: string): Promise<string> {
    // PeerJS is loaded only when a room opens, so the home screen loads faster.
    const { Peer: PeerClass } = await import('peerjs');
    return new Promise((resolve, reject) => {
      // The same config is used by the voice calls, which go through this Peer too.
      const options = { debug: 1 as const, config: { iceServers: iceServers(import.meta.env) } };
      const peer = id ? new PeerClass(id, options) : new PeerClass(options);
      this.peer = peer;
      let opened = false;

      peer.on('open', (openedId) => {
        opened = true;
        resolve(openedId);
      });
      peer.on('error', (error: PeerError<string>) => {
        if (!opened) {
          peer.destroy();
          reject(
            error.type === 'unavailable-id'
              ? new TransportError('id-taken', 'Peer id already in use')
              : new TransportError('network', error.message),
          );
          return;
        }
        if (error.type === 'peer-unavailable') {
          // PeerJS reports a missing remote peer on the Peer object, not on the connection.
          for (const [remoteId, fail] of this.pending) {
            if (error.message.includes(remoteId)) fail(new TransportError('unreachable', error.message));
          }
        }
      });
      peer.on('disconnected', () => {
        // Lost the broker (not the game connections): try to register again.
        if (!this.destroyed && !peer.destroyed) peer.reconnect();
      });
      peer.on('connection', (dataConnection) => {
        dataConnection.on('open', () => {
          const connection = new PeerConnection(dataConnection);
          this.connectionHandlers.forEach((handler) => handler(connection));
        });
      });
    });
  }

  onConnection(handler: (connection: Connection) => void): void {
    this.connectionHandlers.push(handler);
  }

  connect(remoteId: string): Promise<Connection> {
    const peer = this.peer;
    if (!peer || peer.destroyed) return Promise.reject(new TransportError('network', 'Not open'));
    if (peer.disconnected) peer.reconnect();

    return new Promise((resolve, reject) => {
      const dataConnection = peer.connect(remoteId, { reliable: true, serialization: 'json' });
      const finish = (error: TransportError | null) => {
        clearTimeout(timer);
        this.pending.delete(remoteId);
        if (error) {
          dataConnection.close();
          reject(error);
        } else {
          resolve(new PeerConnection(dataConnection));
        }
      };
      const timer = setTimeout(() => finish(new TransportError('unreachable', 'Timed out')), CONNECT_TIMEOUT_MS);
      this.pending.set(remoteId, (error) => finish(error));
      dataConnection.on('open', () => finish(null));
      dataConnection.on('error', (error) => finish(new TransportError('unreachable', error.message)));
    });
  }

  destroy(): void {
    this.destroyed = true;
    this.peer?.destroy();
  }
}
