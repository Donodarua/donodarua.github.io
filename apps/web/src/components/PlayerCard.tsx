import {
  findAvatar,
  findFont,
  findNameColor,
  findPawn,
  findPlayerColor,
  findTitle,
} from '../profile/catalog';
import type { Profile } from '../profile/types';

export function Avatar({ profile, size = 48 }: { profile: Profile; size?: number }) {
  const color = findPlayerColor(profile.colorId).css;
  const style = { width: size, height: size, borderColor: color };
  if (profile.avatar.kind === 'photo') {
    return (
      <img
        src={profile.avatar.dataUrl}
        alt=""
        className="shrink-0 rounded-full border-[3px] object-cover"
        style={style}
      />
    );
  }
  const avatar = findAvatar(profile.avatar.id);
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full border-[3px]"
      style={{ ...style, background: avatar.background, fontSize: size * 0.55 }}
      aria-hidden
    >
      {avatar.emoji}
    </span>
  );
}

export function PlayerName({ profile, className = '' }: { profile: Profile; className?: string }) {
  const font = findFont(profile.fontId);
  const color = findNameColor(profile.nameColorId);
  const style = color.gradient
    ? {
        fontFamily: font.family,
        backgroundImage: color.css,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
      }
    : { fontFamily: font.family, color: color.css };
  return (
    <span className={`truncate leading-tight ${className}`} style={style}>
      {profile.name || 'Sem nome'}
    </span>
  );
}

interface PlayerCardProps {
  profile: Profile;
  online?: boolean | undefined;
  isHost?: boolean | undefined;
  isMe?: boolean | undefined;
  size?: 'sm' | 'md' | 'lg';
}

export function PlayerCard({ profile, online, isHost, isMe, size = 'md' }: PlayerCardProps) {
  const pawn = findPawn(profile.pawnId);
  const color = findPlayerColor(profile.colorId);
  const avatarSize = size === 'lg' ? 72 : size === 'sm' ? 36 : 48;
  const nameSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="relative">
        <Avatar profile={profile} size={avatarSize} />
        {online !== undefined && (
          <span
            className={`absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full border-2 border-stone-900 ${
              online ? 'bg-green-500' : 'bg-stone-500'
            }`}
            title={online ? 'Online' : 'Offline'}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="flex min-w-0 items-center gap-1.5">
          <PlayerName profile={profile} className={nameSize} />
          {isHost && <span title="Anfitrião">👑</span>}
          {isMe && <span className="text-xs text-stone-400">(você)</span>}
        </div>
        <span className="truncate text-sm text-stone-400">{findTitle(profile.titleId).label}</span>
      </div>
      <span
        className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
        style={{ background: color.css }}
        title={`Peão: ${pawn.label}`}
      >
        {pawn.emoji}
      </span>
    </div>
  );
}
