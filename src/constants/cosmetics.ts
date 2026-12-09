import type { AvatarId, CharacterId, Cosmetics, ThemeId } from '../types';
import type { SongId } from './chiptuneSong';

/** App themes. Cozy Hearth is always available; the others are chronicle-winner rewards. */
export const THEMES: ThemeId[] = ['hearth', 'mushroom', 'cottage', 'forest', 'christmas'];
export const DEFAULT_THEME: ThemeId = 'hearth';


/** Avatars per character, the default first. */
export const AVATARS: Record<CharacterId, AvatarId[]> = {
  husband: ['knight', 'forester', 'harvester', 'wayfarer', 'artificer', 'spellsmith', 'botanist', 'troubadour', 'dreamer', 'scrapper', 'voyager', 'courier', 'monk', 'fisherman', 'merchant', 'ranger', 'sailor', 'toymaker'],
  wife: ['mage', 'baker', 'florist', 'herbalist', 'apothecary', 'beastmaster', 'ranger', 'courier', 'explorer', 'dancer', 'acrobat', 'puppeteer', 'storyteller', 'mechanic', 'tailor', 'cartographer', 'captain', 'snowfairy'],
};
export const DEFAULT_AVATAR: Record<CharacterId, AvatarId> = { husband: 'knight', wife: 'mage' };

/**
 * A free trial of a theme and avatars for both players, on local days `from` to `to` (inclusive): they can be worn
 * without being unlocked, are put on once when the trial starts, and go back to the defaults after it if not owned.
 */
export interface CosmeticTrial {
  id: string;
  from: string;
  to: string;
  theme: ThemeId;
  avatars: Record<CharacterId, AvatarId>;
  /** Background music while the trial runs, instead of the usual loop: its songs in a random order. */
  music?: SongId[];
}

/** Every trial, oldest first. A later event only needs a new entry. */
export const COSMETIC_TRIALS: CosmeticTrial[] = [
  { id: 'christmas-2026', from: '2026-12-16', to: '2026-12-25', theme: 'christmas', avatars: { husband: 'toymaker', wife: 'snowfairy' }, music: ['jingleBells', 'merryChristmas'] },
];

export function defaultCosmetics(): Cosmetics {
  return {
    themes: [],
    avatars: { husband: [], wife: [] },
    activeAvatar: { ...DEFAULT_AVATAR },
    rewards: [],
  };
}

export const isThemeId = (value: unknown): value is ThemeId => THEMES.includes(value as ThemeId);
export const isAvatarFor = (characterId: CharacterId, value: unknown): value is AvatarId =>
  AVATARS[characterId].includes(value as AvatarId);
