// Streak Shield (v1.11): an active Streak Freeze won from boss reward cards. Used on a busy day, it keeps every streak
// of 3+ days the player has, whatever happens to its quest later that day: skipped, undone, moved to the partner or done
// by them. Quests done that day count as usual. One a day, today only, and it can't be taken back.

import type { CharacterId, GameState } from '../types';
import { addDays } from './calculations';
import { onBreak, streakFreezes } from './chronicleBreak';
import type { TranslationKey } from './i18n';
import { buildStreakIndex, currentStreak, hasStreakOn, STREAK_MIN_DAYS, type StreakIndex } from './streaks';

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

/** The streaks today's shield is keeping right now: the ones it covers that the player hasn't done today. */
export function shieldedStreaks(state: GameState, characterId: CharacterId, today: string): { taskId: string; days: number }[] {
  const use = (state.shieldsUsed ?? []).find((item) => item.characterId === characterId && item.date === today);
  return use ? shieldableStreaks(state, characterId, today).filter((streak) => use.taskIds.includes(streak.taskId)) : [];
}

/**
 * Every quest a shield used today covers: all the player's 3+ day streaks as of yesterday. Quests already done today are
 * in too (they count as done, and are kept if they're undone or moved to the partner), and so are switched-off ones.
 */
function coveredQuests(index: StreakIndex, characterId: CharacterId, today: string): string[] {
  const yesterday = addDays(today, -1);
  return [...index.done.keys()].filter((taskId) => hasStreakOn(index, taskId, characterId, yesterday)).sort();
}

/**
 * Keeps today's shields up to date after any action (`applyOp`): a quest logged late for yesterday can bring a streak
 * back after the shield went up, and the shield covers it too. Only ever adds quests; same object when there's none.
 */
export function refreshShields(state: GameState, today: string): GameState {
  const used = state.shieldsUsed ?? [];
  if (!used.some((use) => use.date === today)) return state;
  const index = streakIndexOf(state);
  let changed = false;
  const shieldsUsed = used.map((use) => {
    if (use.date !== today) return use;
    const added = coveredQuests(index, use.characterId, today).filter((taskId) => !use.taskIds.includes(taskId));
    if (added.length === 0) return use;
    changed = true;
    return { ...use, taskIds: [...use.taskIds, ...added] };
  });
  return changed ? { ...state, shieldsUsed } : state;
}

/**
 * Uses one of the player's Streak Shields today, for all their 3+ day streaks. Refused during a break (streaks are frozen
 * then anyway), without a shield, a second time today, or when every streak is done already.
 */
export function shieldStreaksOnState(state: GameState, characterId: CharacterId, today: string): GameState | TranslationKey {
  if (onBreak(state, today)) return 'break.error.closed';
  const owned = shieldsOwned(state, characterId);
  if (owned <= 0) return 'shield.error.none';
  if (shieldUsedOn(state, characterId, today)) return 'shield.error.usedToday';
  if (shieldableStreaks(state, characterId, today).length === 0) return 'shield.error.nothingToKeep';
  return {
    ...state,
    streakShields: { ...state.streakShields, [characterId]: owned - 1 },
    shieldsUsed: [...(state.shieldsUsed ?? []), { characterId, date: today, taskIds: coveredQuests(streakIndexOf(state), characterId, today) }],
  };
}
