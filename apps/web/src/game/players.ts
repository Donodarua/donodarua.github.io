// What each player looks like in the game (pawn, color, profile), from the lobby profiles.
import type { BotLevel, GameState } from '@dono-da-rua/game-core';
import type { LobbyView } from '../net/protocol';
import { findPawn, findPlayerColor, PLAYER_COLORS } from '../profile/catalog';
import type { Profile } from '../profile/types';

export interface PlayerLook {
  id: string;
  name: string;
  pawn: string;
  color: string;
  profile: Profile | null;
  online: boolean;
  /** Bot added by the host. */
  bot: BotLevel | null;
  /** A person who dropped and is being played by a bot. */
  substitute: boolean;
  /** When the bot takes over this dropped person. */
  takeoverAt: number | null;
  /** Took too long to play: a bot plays until they touch the screen (REGRAS.md 12.2). */
  idle: boolean;
}

export function playerLooks(state: GameState, lobby: LobbyView | null): Map<string, PlayerLook> {
  const looks = new Map<string, PlayerLook>();
  state.players.forEach((player, i) => {
    const entry = lobby?.players.find((p) => p.id === player.id);
    const profile = entry?.profile ?? null;
    looks.set(player.id, {
      id: player.id,
      name: player.name,
      pawn: profile ? findPawn(profile.pawnId).emoji : '🤖',
      color: profile ? findPlayerColor(profile.colorId).css : (PLAYER_COLORS[i % PLAYER_COLORS.length]?.css ?? '#a8a29e'),
      profile,
      online: entry?.online ?? player.isBot,
      bot: entry?.bot ?? null,
      substitute: entry?.substitute ?? false,
      takeoverAt: entry?.takeoverAt ?? null,
      idle: entry?.idle ?? false,
    });
  });
  return looks;
}
