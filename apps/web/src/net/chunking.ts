// PeerJS refuses JSON messages of 16,300 bytes or more ("message-too-big") and drops them.
// A lobby with profile photos, or a long game state, easily passes that. Large messages are
// split into string chunks here and joined back on the other side.

/** UTF-16 code units per chunk: at most 3 UTF-8 bytes each, so a chunk stays under ~15 KB. */
export const CHUNK_CHARS = 5_000;

export interface ChunkMessage {
  __chunk: string;
  i: number;
  n: number;
  d: string;
}

export function isChunk(message: unknown): message is ChunkMessage {
  if (typeof message !== 'object' || message === null) return false;
  const m = message as Record<string, unknown>;
  return typeof m['__chunk'] === 'string' && typeof m['i'] === 'number' && typeof m['n'] === 'number' && typeof m['d'] === 'string';
}

/** Returns the message itself when it is small, or the chunks to send in order. */
export function splitMessage(message: unknown, id: string, size = CHUNK_CHARS): unknown[] {
  const text = JSON.stringify(message);
  if (text.length <= size) return [message];
  const n = Math.ceil(text.length / size);
  const chunks: ChunkMessage[] = [];
  for (let i = 0; i < n; i += 1) chunks.push({ __chunk: id, i, n, d: text.slice(i * size, (i + 1) * size) });
  return chunks;
}

/** Joins chunks back. Messages that are not chunks pass straight through. */
export class ChunkAssembler {
  private readonly parts = new Map<string, string[]>();

  /** Returns the whole message when it is complete, or undefined while parts are missing. */
  push(message: unknown): { message: unknown } | undefined {
    if (!isChunk(message)) return { message };
    const { __chunk: id, i, n, d } = message;
    if (n < 1 || n > 10_000 || i < 0 || i >= n) return undefined;
    let parts = this.parts.get(id);
    if (!parts) {
      parts = new Array<string>(n);
      this.parts.set(id, parts);
    }
    parts[i] = d;
    for (let k = 0; k < n; k += 1) if (parts[k] === undefined) return undefined;
    this.parts.delete(id);
    try {
      return { message: JSON.parse(parts.join('')) as unknown };
    } catch {
      return undefined;
    }
  }
}
