// Export and import a whole profile (look, statistics and achievements) as a text code,
// to move it to another device. Format: "DDR1." + base64url(deflate(JSON)).
import { normalizeCareer, type CareerRecord } from '@dono-da-rua/game-core';
import type { Profile } from './types';
import { validateProfile } from './validate';

const PREFIX = 'DDR1.';

export interface SharedProfile {
  profile: Profile;
  career: CareerRecord;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const output = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(output).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export async function exportProfile(profile: Profile, career: CareerRecord): Promise<string> {
  // The game in progress stays on this device.
  const json = JSON.stringify({ profile, career: { ...career, game: null } });
  const packed = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return PREFIX + toBase64Url(packed);
}

export type ImportResult = ({ ok: true } & SharedProfile) | { ok: false; message: string };

export async function importProfile(code: string): Promise<ImportResult> {
  const clean = code.replace(/\s+/g, '');
  if (!clean.startsWith(PREFIX)) return { ok: false, message: 'Esse não é um código de perfil do Dono da Rua.' };
  let data: unknown;
  try {
    const bytes = await pipe(fromBase64Url(clean.slice(PREFIX.length)), new DecompressionStream('deflate-raw'));
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return { ok: false, message: 'Código incompleto ou corrompido. Copie de novo, inteiro.' };
  }
  const raw = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const career = normalizeCareer(raw['career']);
  career.game = null;
  const result = validateProfile(raw['profile'], career.achievements);
  if (!result.ok) return { ok: false, message: `Perfil inválido: ${result.message}` };
  return { ok: true, profile: result.profile, career };
}
