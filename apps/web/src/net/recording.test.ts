import { createGame } from '@dono-da-rua/game-core';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE } from '../profile/catalog';
import { parseRecording, recordingFileName, startRecording } from './recording';

const game = () =>
  createGame({
    players: [
      { id: 'a', name: 'Ana', isBot: false },
      { id: 'b', name: 'Beto', isBot: true },
    ],
    seed: 3,
    id: 'g',
  });

describe('recording', () => {
  it('drops photos and reads back what it wrote', () => {
    const photo = { ...DEFAULT_PROFILE, avatar: { kind: 'photo' as const, dataUrl: 'data:image/jpeg;base64,AAAA' } };
    const recording = startRecording(
      game(),
      [
        { id: 'a', profile: photo, bot: false },
        { id: 'b', profile: DEFAULT_PROFILE, bot: true },
      ],
      0,
    );
    expect(recording.players[0]!.profile.avatar.kind).toBe('preset');
    expect(parseRecording(JSON.stringify(recording))).toEqual(recording);
  });

  it('refuses files that are not recordings', () => {
    expect(parseRecording('not json')).toBeNull();
    expect(parseRecording('{"format":"other"}')).toBeNull();
    expect(parseRecording(JSON.stringify({ format: 'dono-da-rua-gravacao', version: 1 }))).toBeNull();
  });

  it('names the file after the date', () => {
    const recording = startRecording(game(), [], new Date(2026, 11, 14, 20, 5).getTime());
    expect(recordingFileName(recording)).toBe('dono-da-rua-2026-12-14-2005.json');
  });
});
