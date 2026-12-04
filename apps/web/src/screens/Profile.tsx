import { useRef, useState, type ReactNode } from 'react';
import { PlayerCard } from '../components/PlayerCard';
import {
  AVATARS,
  FONTS,
  isUnlocked,
  NAME_COLORS,
  PAWNS,
  PLAYER_COLORS,
  RARITY_LABEL,
  TITLES,
} from '../profile/catalog';
import { photoToDataUrl } from '../profile/photo';
import type { CatalogItem, Profile, Rarity } from '../profile/types';
import { NAME_MAX_LENGTH, validateProfile } from '../profile/validate';

// Unlocked by achievements in phase 4.
const ACHIEVEMENTS: string[] = [];

const RARITY_STYLE: Record<Rarity, string> = {
  common: 'text-stone-400',
  rare: 'text-sky-400',
  epic: 'text-fuchsia-400',
  legendary: 'text-amber-400',
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-bold tracking-wide text-stone-300 uppercase">{title}</h2>
      {children}
    </section>
  );
}

function Choice({
  item,
  selected,
  onSelect,
  children,
  className = '',
}: {
  item: CatalogItem;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
}) {
  const unlocked = isUnlocked(item, ACHIEVEMENTS);
  return (
    <button
      type="button"
      disabled={!unlocked}
      onClick={onSelect}
      aria-pressed={selected}
      title={unlocked ? item.label : `${item.label}: bloqueado (${RARITY_LABEL[item.rarity]})`}
      className={`relative flex items-center justify-center rounded-xl border-2 transition ${
        selected ? 'border-amber-400 bg-stone-700' : 'border-stone-700 bg-stone-800'
      } ${unlocked ? 'active:scale-95' : 'opacity-60'} ${className}`}
    >
      {children}
      {!unlocked && (
        <span className={`absolute -top-2 -right-1 rounded-full bg-stone-900 px-1 text-[10px] font-bold ${RARITY_STYLE[item.rarity]}`}>
          🔒 {RARITY_LABEL[item.rarity]}
        </span>
      )}
    </button>
  );
}

interface ProfileScreenProps {
  initial: Profile;
  onSave: (profile: Profile) => void;
  onCancel?: (() => void) | undefined;
}

export function ProfileScreen({ initial, onSave, onCancel }: ProfileScreenProps) {
  const [profile, setProfile] = useState<Profile>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Profile>) => setProfile((p) => ({ ...p, ...patch }));

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      set({ avatar: { kind: 'photo', dataUrl: await photoToDataUrl(file) } });
    } catch {
      setError('Não foi possível usar essa foto. Tente outra.');
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const result = validateProfile(profile, ACHIEVEMENTS);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onSave(result.profile);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-4 pt-6 pb-28">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-amber-400">Meu perfil</h1>
        {onCancel && (
          <button type="button" onClick={onCancel} className="min-h-11 px-3 text-stone-300">
            Cancelar
          </button>
        )}
      </header>

      <div className="rounded-2xl bg-stone-800 p-4">
        <PlayerCard profile={{ ...profile, name: profile.name || 'Seu apelido' }} size="lg" />
      </div>

      <Section title="Apelido">
        <input
          value={profile.name}
          maxLength={NAME_MAX_LENGTH}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Como te chamam?"
          autoComplete="nickname"
          className="min-h-12 rounded-xl border-2 border-stone-600 bg-stone-800 px-4 text-lg outline-none focus:border-amber-400"
        />
      </Section>

      <Section title="Foto ou avatar">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
            className="min-h-11 flex-1 rounded-xl bg-stone-700 px-4 font-semibold"
          >
            {busy ? 'Preparando...' : '📷 Usar uma foto'}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void pickPhoto(e.target.files?.[0])}
          />
        </div>
        <div className="grid grid-cols-6 gap-2">
          {AVATARS.map((avatar) => (
            <Choice
              key={avatar.id}
              item={avatar}
              selected={profile.avatar.kind === 'preset' && profile.avatar.id === avatar.id}
              onSelect={() => set({ avatar: { kind: 'preset', id: avatar.id } })}
              className="aspect-square text-2xl"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full" style={{ background: avatar.background }}>
                {avatar.emoji}
              </span>
            </Choice>
          ))}
        </div>
      </Section>

      <Section title="Título">
        <div className="flex flex-wrap gap-2">
          {TITLES.map((title) => (
            <Choice
              key={title.id}
              item={title}
              selected={profile.titleId === title.id}
              onSelect={() => set({ titleId: title.id })}
              className="min-h-10 px-3 text-sm"
            >
              {title.label}
            </Choice>
          ))}
        </div>
      </Section>

      <Section title="Fonte do nome">
        <div className="grid grid-cols-2 gap-2">
          {FONTS.map((font) => (
            <Choice
              key={font.id}
              item={font}
              selected={profile.fontId === font.id}
              onSelect={() => set({ fontId: font.id })}
              className="min-h-12 px-2"
            >
              <span style={{ fontFamily: font.family }} className="truncate text-base">
                {profile.name || font.label}
              </span>
            </Choice>
          ))}
        </div>
      </Section>

      <Section title="Cor do nome">
        <div className="grid grid-cols-5 gap-2">
          {NAME_COLORS.map((color) => (
            <Choice
              key={color.id}
              item={color}
              selected={profile.nameColorId === color.id}
              onSelect={() => set({ nameColorId: color.id })}
              className="aspect-square"
            >
              <span className="h-7 w-7 rounded-full" style={{ background: color.css }} />
            </Choice>
          ))}
        </div>
      </Section>

      <Section title="Peão">
        <div className="grid grid-cols-6 gap-2">
          {PAWNS.map((pawn) => (
            <Choice
              key={pawn.id}
              item={pawn}
              selected={profile.pawnId === pawn.id}
              onSelect={() => set({ pawnId: pawn.id })}
              className="aspect-square text-2xl"
            >
              {pawn.emoji}
            </Choice>
          ))}
        </div>
      </Section>

      <Section title="Sua cor no tabuleiro">
        <div className="grid grid-cols-8 gap-2">
          {PLAYER_COLORS.map((color) => (
            <Choice
              key={color.id}
              item={color}
              selected={profile.colorId === color.id}
              onSelect={() => set({ colorId: color.id })}
              className="aspect-square"
            >
              <span className="h-6 w-6 rounded-full" style={{ background: color.css }} />
            </Choice>
          ))}
        </div>
        <p className="text-xs text-stone-400">Se alguém da sala já estiver com essa cor, você recebe outra livre.</p>
      </Section>

      <div className="fixed inset-x-0 bottom-0 border-t border-stone-800 bg-stone-900/95 p-4 backdrop-blur">
        <div className="mx-auto flex max-w-lg flex-col gap-2">
          {error && <p className="text-center text-sm text-red-400">{error}</p>}
          <button
            type="button"
            onClick={save}
            className="min-h-12 rounded-xl bg-amber-400 text-lg font-bold text-stone-900 active:scale-[0.98]"
          >
            Salvar perfil
          </button>
        </div>
      </div>
    </main>
  );
}
