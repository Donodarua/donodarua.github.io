import { describe, expect, it } from 'vitest';
import { ChunkAssembler, isChunk, splitMessage } from './chunking';

describe('chunking', () => {
  it('keeps small messages whole', () => {
    const message = { t: 'ping', at: 1 };
    expect(splitMessage(message, 'a')).toEqual([message]);
  });

  it('splits and joins a large message, even with accents and emoji', () => {
    const message = { t: 'hello', photo: 'data:image/jpeg;base64,' + 'A'.repeat(40_000), name: 'Zé 🎲 ação' };
    const chunks = splitMessage(message, 'm1');
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every(isChunk)).toBe(true);
    for (const chunk of chunks) expect(new TextEncoder().encode(JSON.stringify(chunk)).byteLength).toBeLessThan(16_300);

    const assembler = new ChunkAssembler();
    const results = chunks.map((c) => assembler.push(c));
    expect(results.slice(0, -1).every((r) => r === undefined)).toBe(true);
    expect(results.at(-1)).toEqual({ message });
  });

  it('passes plain messages through the assembler', () => {
    expect(new ChunkAssembler().push({ t: 'state' })).toEqual({ message: { t: 'state' } });
  });

  it('joins chunks of interleaved messages', () => {
    const a = splitMessage({ v: 'a'.repeat(12_000) }, 'a');
    const b = splitMessage({ v: 'b'.repeat(12_000) }, 'b');
    const assembler = new ChunkAssembler();
    const out: unknown[] = [];
    for (let i = 0; i < a.length; i += 1) {
      const ra = assembler.push(a[i]);
      const rb = assembler.push(b[i]);
      if (ra) out.push(ra.message);
      if (rb) out.push(rb.message);
    }
    expect(out).toEqual([{ v: 'a'.repeat(12_000) }, { v: 'b'.repeat(12_000) }]);
  });
});
