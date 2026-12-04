export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface CatalogItem {
  id: string;
  label: string;
  rarity: Rarity;
  /** Achievement id that unlocks this item (phase 4). Absent = available from the start. */
  unlockedBy?: string;
}

export interface AvatarItem extends CatalogItem {
  emoji: string;
  background: string;
}

export interface FontItem extends CatalogItem {
  family: string;
}

export interface NameColorItem extends CatalogItem {
  /** Plain CSS color, or a gradient for the premium ones. */
  css: string;
  gradient: boolean;
}

export interface PawnItem extends CatalogItem {
  emoji: string;
}

export interface PlayerColorItem extends CatalogItem {
  css: string;
}

export type AvatarChoice = { kind: 'preset'; id: string } | { kind: 'photo'; dataUrl: string };

export interface Profile {
  name: string;
  avatar: AvatarChoice;
  titleId: string;
  fontId: string;
  nameColorId: string;
  pawnId: string;
  colorId: string;
}
