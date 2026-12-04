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

export interface FrameItem extends CatalogItem {
  /** Ring drawn around the avatar. "player" = the player color. */
  ring: string;
  /** Extra CSS class for animated frames (see index.css). */
  effect?: string;
  /** Emoji placed on top of the avatar. */
  badge?: string;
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
  frameId: string;
  /** Shown on the end screen when this player wins. */
  victoryPhrase: string;
}
