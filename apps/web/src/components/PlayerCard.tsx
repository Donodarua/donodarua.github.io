import {
  findAvatar,
  findFont,
  findFrame,
  findNameColor,
  findPawn,
  findPlayerColor,
  findTitle,
} from '../profile/catalog';
import type { Profile } from '../profile/types';

export function Avatar({ profile, size = 48 }: { profile: Profile; size?: number }) {
  const frame = findFrame(profile.frameId);
  const ring = frame.ring === 'player' ? findPlayerColor(profile.colorId).css : frame.ring;
  const pad = Math.max(2, Math.round(size * (frame.ring === 'player' ? 0.065 : 0.085)));
  const inner = size - pad * 2;

  let face;
  if (profile.avatar.kind === 'photo') {
    face = <img src={profile.avatar.dataUrl} alt="" className="relative rounded-full object-cover" style={{ width: inner, height: inner }} />;
  } else {
    const avatar = findAvatar(profile.avatar.id);
    face = (
      <span
        className="relative flex items-center justify-center rounded-full"
        style={{ width: inner, height: inner, background: avatar.background, fontSize: inner * 0.6 }}
      >
        {avatar.emoji}
      </span>
    );
  }

  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }} aria-hidden>
      <span className={`absolute inset-0 rounded-full ${frame.effect ?? ''}`} style={{ background: ring }} />
      {face}
      {frame.badge && (
        <span
          className="absolute left-1/2 -translate-x-1/2 leading-none drop-shadow"
          style={{ top: -size * 0.28, fontSize: Math.max(10, size * 0.36) }}
        >
          {frame.badge}
        </span>
      )}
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
