// Network abstraction: the room logic only talks to these interfaces, so it can be tested
// with the in-memory transport. The PeerJS adapter lives in peer-transport.ts.

export interface Connection {
  /** Peer id of the other side. */
  readonly remoteId: string;
  send(message: unknown): void;
  close(): void;
  onMessage(handler: (message: unknown) => void): void;
  onClose(handler: () => void): void;
}

export interface Transport {
  /** Registers on the network. Rejects with code 'id-taken' if the requested id is in use. */
  open(id?: string): Promise<string>;
  onConnection(handler: (connection: Connection) => void): void;
  connect(remoteId: string): Promise<Connection>;
  destroy(): void;
}

export class TransportError extends Error {
  constructor(
    readonly code: 'id-taken' | 'unreachable' | 'network',
    message: string,
  ) {
    super(message);
  }
}
