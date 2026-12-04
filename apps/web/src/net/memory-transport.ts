// In-memory transport for tests: every peer lives in the same MemoryNetwork.
import { TransportError, type Connection, type Transport } from './transport';

class MemoryConnection implements Connection {
  other: MemoryConnection | null = null;
  closed = false;
  private messageHandlers: ((message: unknown) => void)[] = [];
  private closeHandlers: (() => void)[] = [];

  constructor(readonly remoteId: string) {}

  send(message: unknown): void {
    if (this.closed || !this.other) return;
    const target = this.other;
    const copy: unknown = JSON.parse(JSON.stringify(message));
    queueMicrotask(() => {
      if (!target.closed) target.messageHandlers.forEach((h) => h(copy));
    });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.closeHandlers.forEach((h) => h());
    this.other?.close();
  }

  onMessage(handler: (message: unknown) => void): void {
    this.messageHandlers.push(handler);
  }

  onClose(handler: () => void): void {
    this.closeHandlers.push(handler);
  }
}

export class MemoryNetwork {
  readonly peers = new Map<string, MemoryTransport>();
  private counter = 0;

  transport(): MemoryTransport {
    return new MemoryTransport(this);
  }

  nextId(): string {
    this.counter += 1;
    return `peer-${this.counter}`;
  }
}

export class MemoryTransport implements Transport {
  id: string | null = null;
  readonly connections: MemoryConnection[] = [];
  private connectionHandlers: ((connection: Connection) => void)[] = [];

  constructor(private readonly network: MemoryNetwork) {}

  open(id?: string): Promise<string> {
    const wanted = id ?? this.network.nextId();
    if (this.network.peers.has(wanted)) {
      return Promise.reject(new TransportError('id-taken', 'id taken'));
    }
    this.id = wanted;
    this.network.peers.set(wanted, this);
    return Promise.resolve(wanted);
  }

  onConnection(handler: (connection: Connection) => void): void {
    this.connectionHandlers.push(handler);
  }

  connect(remoteId: string): Promise<Connection> {
    const remote = this.network.peers.get(remoteId);
    if (!remote || !this.id) return Promise.reject(new TransportError('unreachable', 'unreachable'));
    const local = new MemoryConnection(remoteId);
    const far = new MemoryConnection(this.id);
    local.other = far;
    far.other = local;
    this.connections.push(local);
    remote.connections.push(far);
    remote.connectionHandlers.forEach((h) => h(far));
    return Promise.resolve(local);
  }

  destroy(): void {
    for (const connection of this.connections) connection.close();
    if (this.id) this.network.peers.delete(this.id);
    this.id = null;
  }
}
