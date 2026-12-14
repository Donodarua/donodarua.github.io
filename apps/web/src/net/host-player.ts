// A player as the host keeps it: profile, connection and who is playing for them.
import type { BotLevel } from '@dono-da-rua/game-core';
import type { Profile } from '../profile/types';
import { randomId } from './storage';
import type { Connection } from './transport';

export interface HostPlayer {
  id: string;
  token: string;
  profile: Profile;
  isHost: boolean;
  connection: Connection | null;
  voiceId: string | null;
  inVoice: boolean;
  /** Bot added by the host. null = a person. */
  bot: BotLevel | null;
  /** A person who dropped and is being played by a bot. */
  substitute: boolean;
  takeoverAt: number | null;
  /** A connected person who took too long to play: a bot plays until they touch the screen. */
  idle: boolean;
  /** Last time the person acted or touched the screen. */
  lastActive: number;
  /** The guest understands state patches (newer app). Old guests get the whole state. */
  patches: boolean;
}

export function newHostPlayer(profile: Profile, extra: Partial<HostPlayer> = {}): HostPlayer {
  return {
    id: randomId(8),
    token: randomId(),
    profile,
    isHost: false,
    connection: null,
    voiceId: null,
    inVoice: false,
    bot: null,
    substitute: false,
    takeoverAt: null,
    idle: false,
    lastActive: 0,
    patches: false,
    ...extra,
  };
}
