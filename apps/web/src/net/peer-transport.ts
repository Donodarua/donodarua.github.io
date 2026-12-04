// Real network: PeerJS with its free broker. Its default ICE config already includes
// Google's public STUN and PeerJS's free public TURN servers.
import Peer, { type DataConnection, type PeerError } from 'peerjs';
import { TransportError, type Connection, type Transport } from './transport';

const CONNECT_TIMEOUT_MS = 10_000;

class PeerConnection implements Connection {
  readonly remoteId: string;

  constructor(private readonly connection: DataConnection) {
    this.remoteId = connection.peer;
  }

  send(message: unknown): void {
    if (this.connection.open) void this.connection.send(message);
  }

  close(): void {
    this.connection.close();
  }

  onMessage(handler: (message: unknown) => void): void {
    this.connection.on('data', handler);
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

  open(id?: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const options = { debug: 1 as const };
      const peer = id ? new Peer(id, options) : new Peer(options);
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
