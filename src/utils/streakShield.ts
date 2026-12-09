// Streak Shield (v1.11): an active Streak Freeze won from boss reward cards. Used on a busy day, it keeps every streak
// of 3+ days the player hasn't done yet that day; quests still done that day count as usual. One a day, today only,
// and it can't be taken back.

import type { CharacterId, GameState } from '../types';
import { onBreak, streakFreezes } from './chronicleBreak';
import type { TranslationKey } from './i18n';
import { buildStreakIndex, currentStreak, STREAK_MIN_DAYS, type StreakIndex } from './streaks';

/** The streak index of a game: its logs, the Streak Freezes used, break days and Streak Shields used. */
export function streakIndexOf(state: GameState, excludeLogId?: string): StreakIndex {
  return buildStreakIndex(state.logs, excludeLogId, streakFreezes(state), state.shieldsUsed ?? []);
}

/** Streak Shields a player owns. */
export function shieldsOwned(state: Pick<GameState, 'streakShields'>, characterId: CharacterId): number {
  return state.streakShields?.[characterId] ?? 0;
}

export function shieldUsedOn(state: Pick<GameState, 'shieldsUsed'>, characterId: CharacterId, date: string): boolean {
  return (state.shieldsUsed ?? []).some((use) => use.characterId === characterId && use.date === date);
}

/** The streaks a shield used now would keep: the player's 3+ day streaks on enabled quests they haven't done today. */
export function shieldableStreaks(state: GameState, characterId: CharacterId, today: string): { taskId: string; days: number }[] {
  const index = streakIndexOf(state);
  return state.tasks
    .filter((task) => task.enabled)
    .map((task) => currentStreak(index, task.id, characterId, today))
    .filter((streak) => streak.days >= STREAK_MIN_DAYS && !streak.doneToday)
    .map((streak) => ({ taskId: streak.taskId, days: streak.days }));
}

/**
 * Uses one of the player's Streak Shields today. The quests it keeps are fixed now. Refused during a break (streaks are
 * frozen then anyway), without a shield, a second time today, or with no streak to keep.
 */
export function shieldStreaksOnState(state: GameState, characterId: CharacterId, today: string): GameState | TranslationKey {
  if (onBreak(state, today)) return 'break.error.closed';
  const owned = shieldsOwned(state, characterId);
  if (owned <= 0) return 'shield.error.none';
  if (shieldUsedOn(state, characterId, today)) return 'shield.error.usedToday';
  const kept = shieldableStreaks(state, characterId, today);
  if (kept.length === 0) return 'shield.error.nothingToKeep';
  return {
    ...state,
    streakShields: { ...state.streakShields, [characterId]: owned - 1 },
    shieldsUsed: [...(state.shieldsUsed ?? []), { characterId, date: today, taskIds: kept.map((streak) => streak.taskId) }],
  };
}
