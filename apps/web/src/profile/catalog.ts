// Profile customization catalog. Premium items (higher rarity) are unlocked by the
// hardest achievements in phase 4; items without `unlockedBy` are free from the start.
import type { AvatarItem, CatalogItem, FontItem, FrameItem, NameColorItem, PawnItem, PlayerColorItem, Profile, Rarity } from './types';

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Comum',
  rare: 'Raro',
  epic: 'Épico',
  legendary: 'Lendário',
};

const AVATAR_EMOJIS: [string, string, string][] = [
  ['cat', '🐱', 'Gato'],
  ['dog', '🐶', 'Cachorro'],
  ['fox', '🦊', 'Raposa'],
  ['panda', '🐼', 'Panda'],
  ['frog', '🐸', 'Sapo'],
  ['monkey', '🐵', 'Macaco'],
  ['lion', '🦁', 'Leão'],
  ['tiger', '🐯', 'Tigre'],
  ['owl', '🦉', 'Coruja'],
  ['penguin', '🐧', 'Pinguim'],
  ['unicorn', '🦄', 'Unicórnio'],
  ['octopus', '🐙', 'Polvo'],
  ['cool', '😎', 'Descolado'],
  ['laugh', '😂', 'Risada'],
  ['wink', '😉', 'Piscadinha'],
  ['star', '🤩', 'Estrela'],
  ['cowboy', '🤠', 'Caubói'],
  ['nerd', '🤓', 'Nerd'],
  ['robot', '🤖', 'Robô'],
  ['alien', '👽', 'Alien'],
  ['ghost', '👻', 'Fantasma'],
  ['clown', '🤡', 'Palhaço'],
  ['pizza', '🍕', 'Pizza'],
  ['cactus', '🌵', 'Cacto'],
];
const AVATAR_BACKGROUNDS = ['#fde68a', '#bfdbfe', '#bbf7d0', '#fecaca', '#ddd6fe', '#fbcfe8'];

export const AVATARS: AvatarItem[] = AVATAR_EMOJIS.map(([id, emoji, label], i) => ({
  id,
  emoji,
  label,
  rarity: 'common',
  background: AVATAR_BACKGROUNDS[i % AVATAR_BACKGROUNDS.length] ?? '#fde68a',
}));

export const TITLES: CatalogItem[] = [
  { id: 'novice', label: 'Novato da Rua', rarity: 'common' },
  { id: 'resident', label: 'Morador', rarity: 'common' },
  { id: 'friendly', label: 'Vizinho Simpático', rarity: 'common' },
  { id: 'walker', label: 'Pedestre', rarity: 'common' },
  { id: 'dreamer', label: 'Sonhador de Imóveis', rarity: 'common' },
  { id: 'broker', label: 'Corretor', rarity: 'common', unlockedBy: 'first-purchase' },
  { id: 'builder', label: 'Mestre de Obras', rarity: 'common', unlockedBy: 'first-house' },
  { id: 'jailbird', label: 'Freguês do Xadrez', rarity: 'common', unlockedBy: 'jailbird' },
  { id: 'negotiator', label: 'Negociador', rarity: 'common', unlockedBy: 'first-trade' },
  { id: 'reader', label: 'Leitor de Cartas', rarity: 'common', unlockedBy: 'card-collector' },
  { id: 'landlord', label: 'Rei do Aluguel', rarity: 'rare', unlockedBy: 'first-hotel' },
  { id: 'auctioneer', label: 'Leiloeiro', rarity: 'rare', unlockedBy: 'auction-won' },
  { id: 'collector', label: 'Cobrador', rarity: 'rare', unlockedBy: 'big-rent' },
  { id: 'metro', label: 'Rei do Metrô', rarity: 'rare', unlockedBy: 'metro-line' },
  { id: 'tycoon', label: 'Magnata', rarity: 'epic', unlockedBy: 'first-win' },
  { id: 'survivor', label: 'Sobrevivente da Hora Extra', rarity: 'epic', unlockedBy: 'overtime-survivor' },
  { id: 'hotelier', label: 'Hoteleiro', rarity: 'epic', unlockedBy: 'hotel-chain' },
  { id: 'rentier', label: 'Rentista', rarity: 'epic', unlockedBy: 'rentier' },
  { id: 'evictor', label: 'Despejador', rarity: 'epic', unlockedBy: 'eviction' },
  { id: 'owner', label: 'Dono da Rua', rarity: 'legendary', unlockedBy: 'ten-wins' },
  { id: 'phoenix', label: 'Fênix', rarity: 'legendary', unlockedBy: 'comeback-win' },
  { id: 'unbeatable', label: 'Imbatível', rarity: 'legendary', unlockedBy: 'win-streak' },
  { id: 'monopolist', label: 'Monopolista', rarity: 'legendary', unlockedBy: 'monopolist' },
];

export const FONTS: FontItem[] = [
  { id: 'baloo', label: 'Redonda', family: "'Baloo 2', system-ui, sans-serif", rarity: 'common' },
  { id: 'righteous', label: 'Moderna', family: "'Righteous', system-ui, sans-serif", rarity: 'common' },
  { id: 'marker', label: 'Pincel', family: "'Permanent Marker', cursive", rarity: 'common' },
  { id: 'pacifico', label: 'Manuscrita', family: "'Pacifico', cursive", rarity: 'common' },
  { id: 'bungee', label: 'Retrô', family: "'Bungee', system-ui, sans-serif", rarity: 'rare', unlockedBy: 'full-group' },
  { id: 'pixel', label: 'Pixel', family: "'Press Start 2P', monospace", rarity: 'rare', unlockedBy: 'first-hotel' },
];

export const NAME_COLORS: NameColorItem[] = [
  { id: 'white', label: 'Branco', css: '#fafaf9', gradient: false, rarity: 'common' },
  { id: 'amber', label: 'Âmbar', css: '#fbbf24', gradient: false, rarity: 'common' },
  { id: 'sky', label: 'Céu', css: '#7dd3fc', gradient: false, rarity: 'common' },
  { id: 'mint', label: 'Menta', css: '#6ee7b7', gradient: false, rarity: 'common' },
  { id: 'coral', label: 'Coral', css: '#fca5a5', gradient: false, rarity: 'common' },
  { id: 'lilac', label: 'Lilás', css: '#c4b5fd', gradient: false, rarity: 'common' },
  { id: 'pink', label: 'Chiclete', css: '#f9a8d4', gradient: false, rarity: 'common' },
  { id: 'lime', label: 'Limão', css: '#bef264', gradient: false, rarity: 'common' },
  {
    id: 'silver',
    label: 'Prata',
    css: 'linear-gradient(90deg, #f5f5f4, #a8a29e, #f5f5f4)',
    gradient: true,
    rarity: 'rare',
    unlockedBy: 'five-games',
  },
  {
    id: 'gold',
    label: 'Ouro',
    css: 'linear-gradient(90deg, #fde68a, #f59e0b, #fde68a)',
    gradient: true,
    rarity: 'epic',
    unlockedBy: 'first-win',
  },
  {
    id: 'neon',
    label: 'Neon',
    css: 'linear-gradient(90deg, #22d3ee, #e879f9, #22d3ee)',
    gradient: true,
    rarity: 'epic',
    unlockedBy: 'rentier',
  },
  {
    id: 'rainbow',
    label: 'Arco-íris',
    css: 'linear-gradient(90deg, #f87171, #fbbf24, #4ade80, #60a5fa, #c084fc)',
    gradient: true,
    rarity: 'legendary',
    unlockedBy: 'ten-wins',
  },
];

export const PAWNS: PawnItem[] = [
  ['car', '🚗', 'Carro'],
  ['hat', '🎩', 'Cartola'],
  ['cat', '🐈', 'Gato'],
  ['rocket', '🚀', 'Foguete'],
  ['scooter', '🛴', 'Patinete'],
  ['dog', '🐕', 'Cachorro'],
  ['ball', '⚽', 'Bola'],
  ['guitar', '🎸', 'Guitarra'],
  ['duck', '🦆', 'Pato'],
  ['sneaker', '👟', 'Tênis'],
  ['moped', '🛵', 'Moto'],
  ['dino', '🦖', 'Dinossauro'],
]
  .map(([id, emoji, label]): PawnItem => ({ id: id ?? '', emoji: emoji ?? '', label: label ?? '', rarity: 'common' }))
  .concat([
    { id: 'tuktuk', emoji: '🛺', label: 'Tuk-tuk', rarity: 'common', unlockedBy: 'first-game' },
    { id: 'helicopter', emoji: '🚁', label: 'Helicóptero', rarity: 'rare', unlockedBy: 'big-rent' },
    { id: 'racecar', emoji: '🏎️', label: 'Carro de corrida', rarity: 'epic', unlockedBy: 'eviction' },
    { id: 'crown', emoji: '👑', label: 'Coroa', rarity: 'legendary', unlockedBy: 'comeback-win' },
    { id: 'diamond', emoji: '💎', label: 'Diamante', rarity: 'legendary', unlockedBy: 'monopolist' },
  ]);

const GOLD_RING = 'linear-gradient(135deg, #fef3c7, #f59e0b, #fde68a, #b45309)';

/** Avatar frames. Animated ones use the frame-* classes in index.css. */
export const FRAMES: FrameItem[] = [
  { id: 'classic', label: 'Clássica', ring: 'player', rarity: 'common' },
  { id: 'white', label: 'Branca', ring: '#fafaf9', rarity: 'common' },
  { id: 'dark', label: 'Escura', ring: '#1c1917', rarity: 'common' },
  {
    id: 'bronze',
    label: 'Bronze',
    ring: 'linear-gradient(135deg, #fbbf77, #9a5b2a, #f3b57c, #7c4317)',
    rarity: 'rare',
    unlockedBy: 'five-games',
  },
  {
    id: 'silver',
    label: 'Prata',
    ring: 'linear-gradient(135deg, #ffffff, #9ca3af, #f3f4f6, #6b7280)',
    rarity: 'rare',
    unlockedBy: 'metro-line',
  },
  { id: 'gold', label: 'Ouro', ring: GOLD_RING, rarity: 'epic', unlockedBy: 'first-win' },
  {
    id: 'neon',
    label: 'Neon',
    ring: 'linear-gradient(135deg, #22d3ee, #e879f9)',
    effect: 'frame-glow',
    rarity: 'epic',
    unlockedBy: 'hotel-chain',
  },
  {
    id: 'fire',
    label: 'Fogo',
    ring: 'conic-gradient(#fde047, #f97316, #dc2626, #f97316, #fde047)',
    effect: 'frame-spin',
    badge: '🔥',
    rarity: 'legendary',
    unlockedBy: 'win-streak',
  },
  {
    id: 'rainbow',
    label: 'Arco-íris',
    ring: 'conic-gradient(#f87171, #fbbf24, #4ade80, #60a5fa, #c084fc, #f87171)',
    effect: 'frame-spin',
    rarity: 'legendary',
    unlockedBy: 'ten-wins',
  },
  { id: 'crown', label: 'Coroa', ring: GOLD_RING, effect: 'frame-glow', badge: '👑', rarity: 'legendary', unlockedBy: 'monopolist' },
];

export const PLAYER_COLORS: PlayerColorItem[] = [
  { id: 'red', label: 'Vermelho', css: '#ef4444', rarity: 'common' },
  { id: 'blue', label: 'Azul', css: '#3b82f6', rarity: 'common' },
  { id: 'green', label: 'Verde', css: '#22c55e', rarity: 'common' },
  { id: 'yellow', label: 'Amarelo', css: '#eab308', rarity: 'common' },
  { id: 'purple', label: 'Roxo', css: '#a855f7', rarity: 'common' },
  { id: 'orange', label: 'Laranja', css: '#f97316', rarity: 'common' },
  { id: 'pink', label: 'Rosa', css: '#ec4899', rarity: 'common' },
  { id: 'cyan', label: 'Ciano', css: '#06b6d4', rarity: 'common' },
];

export const DEFAULT_PROFILE: Profile = {
  name: '',
  avatar: { kind: 'preset', id: 'cat' },
  titleId: 'novice',
  fontId: 'baloo',
  nameColorId: 'white',
  pawnId: 'car',
  colorId: 'red',
  frameId: 'classic',
  victoryPhrase: '',
};

export function isUnlocked(item: CatalogItem, achievements: readonly string[]): boolean {
  return item.unlockedBy === undefined || achievements.includes(item.unlockedBy);
}

function byId<T extends CatalogItem>(items: readonly T[], id: string): T {
  return items.find((item) => item.id === id) ?? (items[0] as T);
}

export const findAvatar = (id: string) => byId(AVATARS, id);
export const findTitle = (id: string) => byId(TITLES, id);
export const findFont = (id: string) => byId(FONTS, id);
export const findNameColor = (id: string) => byId(NAME_COLORS, id);
export const findPawn = (id: string) => byId(PAWNS, id);
export const findPlayerColor = (id: string) => byId(PLAYER_COLORS, id);
export const findFrame = (id: string) => byId(FRAMES, id);

/** Every catalog item with its kind, to list what each achievement unlocks. */
export const ALL_ITEMS: { kind: string; item: CatalogItem }[] = [
  ...TITLES.map((item) => ({ kind: 'Título', item })),
  ...FRAMES.map((item) => ({ kind: 'Moldura', item })),
  ...PAWNS.map((item) => ({ kind: 'Peão', item })),
  ...NAME_COLORS.map((item) => ({ kind: 'Cor do nome', item })),
  ...FONTS.map((item) => ({ kind: 'Fonte', item })),
];

export function rewardsOf(achievementId: string): { kind: string; item: CatalogItem }[] {
  return ALL_ITEMS.filter((entry) => entry.item.unlockedBy === achievementId);
}
