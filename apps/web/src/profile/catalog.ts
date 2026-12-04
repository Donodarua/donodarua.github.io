// Profile customization catalog. Premium items (higher rarity) are unlocked by the
// hardest achievements in phase 4; items without `unlockedBy` are free from the start.
import type {
  AvatarItem,
  CatalogItem,
  FontItem,
  NameColorItem,
  PawnItem,
  PlayerColorItem,
  Profile,
  Rarity,
} from './types';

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
  { id: 'landlord', label: 'Rei do Aluguel', rarity: 'rare', unlockedBy: 'first-hotel' },
  { id: 'auctioneer', label: 'Leiloeiro', rarity: 'rare', unlockedBy: 'auction-won' },
  { id: 'tycoon', label: 'Magnata', rarity: 'epic', unlockedBy: 'first-win' },
  { id: 'survivor', label: 'Sobrevivente da Hora Extra', rarity: 'epic', unlockedBy: 'overtime-survivor' },
  { id: 'owner', label: 'Dono da Rua', rarity: 'legendary', unlockedBy: 'ten-wins' },
  { id: 'phoenix', label: 'Fênix', rarity: 'legendary', unlockedBy: 'comeback-win' },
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
  { id: 'gold', label: 'Ouro', css: 'linear-gradient(90deg, #fde68a, #f59e0b, #fde68a)', gradient: true, rarity: 'epic', unlockedBy: 'first-win' },
  { id: 'rainbow', label: 'Arco-íris', css: 'linear-gradient(90deg, #f87171, #fbbf24, #4ade80, #60a5fa, #c084fc)', gradient: true, rarity: 'legendary', unlockedBy: 'ten-wins' },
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
].map(([id, emoji, label]) => ({ id: id ?? '', emoji: emoji ?? '', label: label ?? '', rarity: 'common' as const }));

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
