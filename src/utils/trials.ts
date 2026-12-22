import { COSMETIC_TRIALS, DEFAULT_AVATAR, DEFAULT_THEME, type CosmeticTrial } from '../constants/cosmetics';
import type { AvatarId, CharacterId, Cosmetics, GameState, ThemeId } from '../types';
import { CHARACTER_IDS } from '../constants/characters';

/** The trial running on `today` (local date key), if any. */
export function activeTrial(today: string, trials: CosmeticTrial[] = COSMETIC_TRIALS): CosmeticTrial | null {
  return trials.find((trial) => today >= trial.from && today <= trial.to) ?? null;
}

/** The most recent trial that has ended by `today`, if any. */
export function lastEndedTrial(today: string, trials: CosmeticTrial[] = COSMETIC_TRIALS): CosmeticTrial | null {
  return [...trials].reverse().find((trial) => trial.to < today) ?? null;
}

/** A theme the household owns for good (the default always counts). */
export function themeOwned(cosmetics: Pick<Cosmetics, 'themes'>, theme: ThemeId): boolean {
  return theme === DEFAULT_THEME || cosmetics.themes.includes(theme);
}

/** An avatar this character owns for good (their default always counts). */
export function avatarOwned(cosmetics: Pick<Cosmetics, 'avatars'>, characterId: CharacterId, avatar: AvatarId): boolean {
  return avatar === DEFAULT_AVATAR[characterId] || cosmetics.avatars[characterId].includes(avatar);
}

/** A theme that may be worn today: owned, free in a running trial, or unlocked with everything else in the demo. */
export function themeAvailable(cosmetics: Pick<Cosmetics, 'themes' | 'demoUnlock'>, theme: ThemeId, today: string): boolean {
  return !!cosmetics.demoUnlock || themeOwned(cosmetics, theme) || activeTrial(today)?.theme === theme;
}

/** An avatar this character may wear today: owned, free in a running trial, or unlocked with everything else in the demo. */
export function avatarAvailable(
  cosmetics: Pick<Cosmetics, 'avatars' | 'demoUnlock'>,
  characterId: CharacterId,
  avatar: AvatarId,
  today: string,
): boolean {
  return !!cosmetics.demoUnlock || avatarOwned(cosmetics, characterId, avatar) || activeTrial(today)?.avatars[characterId] === avatar;
}

/**
 * Settles cosmetic trials (part of the daily upkeep, so both phones agree):
 * - the first upkeep during a trial puts each player's trial avatar on, once per trial (`trialsEquipped`);
 * - an avatar that may no longer be worn (a trial ended and it isn't owned) goes back to the default.
 * Returns the same object when nothing changes.
 */
export function applyCosmeticTrials(state: GameState, today: string): GameState {
  const { cosmetics } = state;
  const trial = activeTrial(today);
  let activeAvatar = cosmetics.activeAvatar;
  let trialsEquipped = cosmetics.trialsEquipped;
  if (trial && !(trialsEquipped ?? []).includes(trial.id)) {
    activeAvatar = { ...activeAvatar, ...trial.avatars };
    trialsEquipped = [...(trialsEquipped ?? []), trial.id];
  }
  for (const id of CHARACTER_IDS) {
    if (!avatarAvailable(cosmetics, id, activeAvatar[id], today)) activeAvatar = { ...activeAvatar, [id]: DEFAULT_AVATAR[id] };
  }
  if (activeAvatar === cosmetics.activeAvatar && trialsEquipped === cosmetics.trialsEquipped) return state;
  return { ...state, cosmetics: { ...cosmetics, activeAvatar, ...(trialsEquipped ? { trialsEquipped } : {}) } };
}
