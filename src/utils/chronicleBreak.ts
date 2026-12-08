import type { GameState, StreakFreeze } from '../types';
import { addDays, dayCount, defaultChronicle, endOfDayMs, isDateKey } from './calculations';
import type { TranslationKey } from './i18n';
import { CHARACTER_IDS } from '../constants/characters';

/**
 * Breaks between chronicles (v1.10): a moderator may start the next chronicle later than the day after this one
 * ends. The days between belong to no chronicle: quests and spins wait, gold and XP stand still, and every streak is
 * kept as if frozen. Break days are worked out from the chronicle and its history, never stored.
 */

/** A break lasts at most this many days after the chronicle's end, so a typo can't pause the game for a year. */
export const MAX_BREAK_DAYS = 31;

/** Start dates the chronicle after one ending on `endDate` may have: the next day, up to `MAX_BREAK_DAYS` later. */
export function nextStartRange(endDate: string): { min: string; max: string } {
  return { min: addDays(endDate, 1), max: addDays(endDate, MAX_BREAK_DAYS) };
}

/** The start date picked for the chronicle after the running one, if the option is on and the date still fits. */
export function pickedNextStart(state: Pick<GameState, 'chooseNextStart' | 'nextChronicleStart' | 'chronicle'>): string | null {
  const picked = state.nextChronicleStart;
  if (!state.chooseNextStart || !picked || picked.after !== state.chronicle.id || !isDateKey(picked.date)) return null;
  const { min, max } = nextStartRange(state.chronicle.endDate);
  return picked.date >= min && picked.date <= max ? picked.date : null;
}

/** The running chronicle hasn't started yet on `today`: the game is on a break. */
export function onBreak(state: Pick<GameState, 'chronicle'>, today: string): boolean {
  return today < state.chronicle.startDate;
}

/**
 * Every break, oldest last: the days between a finished chronicle and the one right after it (consecutive ids only,
 * so chronicles skipped while nobody played aren't breaks), including the upcoming one.
 */
export function breakRanges(state: Pick<GameState, 'chronicle' | 'prizeHistory'>): { from: string; to: string }[] {
  const ranges: { from: string; to: string }[] = [];
  let later = { id: state.chronicle.id, startDate: state.chronicle.startDate };
  for (const result of state.prizeHistory) {
    if (result.chronicleId === later.id - 1) {
      const from = addDays(result.endDate, 1);
      const to = addDays(later.startDate, -1);
      if (from <= to) ranges.push({ from, to });
    }
    later = { id: result.chronicleId, startDate: result.startDate };
  }
  return ranges;
}

/**
 * Break days as Streak Freezes for both players, for building streaks only (they bridge every streak without
 * spending any of the 3 per chronicle). Never stored with the real freezes.
 */
export function breakFreezes(state: Pick<GameState, 'chronicle' | 'prizeHistory'>): StreakFreeze[] {
  const freezes: StreakFreeze[] = [];
  for (const { from, to } of breakRanges(state)) {
    for (let date = from; date <= to; date = addDays(date, 1)) {
      for (const characterId of CHARACTER_IDS) freezes.push({ characterId, date });
    }
  }
  return freezes;
}

/** The freezes streaks are built from: the ones used, plus break days. */
export function streakFreezes(state: Pick<GameState, 'freezes' | 'chronicle' | 'prizeHistory'>): StreakFreeze[] {
  const breaks = breakFreezes(state);
  return breaks.length ? [...state.freezes, ...breaks] : state.freezes;
}

/**
 * Moderator: the option to choose the next chronicle's start date, and the date for the chronicle after the running
 * one. Turning it off keeps the date (it's ignored while off); a picked date must be in `nextStartRange`. Not during a
 * break (`today` before the running chronicle starts): a start is only ever set one chronicle ahead, and during a break
 * that's the upcoming one (`moveBreakStartOnState`).
 */
export function setNextStartOnState(state: GameState, enabled: boolean, date?: string, today?: string): GameState | TranslationKey {
  if (today !== undefined && onBreak(state, today)) return 'chronicle.error.duringBreak';
  if (!enabled) return { ...state, chooseNextStart: false };
  if (date === undefined) return { ...state, chooseNextStart: true };
  const { min, max } = nextStartRange(state.chronicle.endDate);
  if (!isDateKey(date) || date < min || date > max) return 'chronicle.error.nextStart';
  return { ...state, chooseNextStart: true, nextChronicleStart: { after: state.chronicle.id, date } };
}

/**
 * Moderator: the running chronicle ends on `endDate` (already checked by the caller). A start picked for the next one is
 * kept if it still fits after the new end; otherwise it moves with the end, so the break keeps its length rather than
 * silently disappearing.
 */
export function setEndDateOnState(state: GameState, endDate: string): GameState {
  const chronicle = { ...state.chronicle, endDate, endsAtMs: endOfDayMs(endDate) };
  const picked = state.nextChronicleStart;
  if (!picked || picked.after !== chronicle.id || !isDateKey(picked.date)) return { ...state, chronicle };
  const { min, max } = nextStartRange(endDate);
  if (picked.date >= min && picked.date <= max) return { ...state, chronicle };
  const moved = dayCount(state.chronicle.endDate, endDate) - 1;
  return { ...state, chronicle, nextChronicleStart: { ...picked, date: addDays(picked.date, moved) } };
}

/**
 * Moderator, during a break: move the upcoming chronicle's start, from tomorrow up to `MAX_BREAK_DAYS` after the last
 * one ended. It keeps its one-month length, or the end date a moderator set if that still comes after the new start.
 */
export function moveBreakStartOnState(state: GameState, date: string, today: string): GameState | TranslationKey {
  const last = state.prizeHistory[0];
  if (!onBreak(state, today) || !last || last.chronicleId !== state.chronicle.id - 1) return 'chronicle.error.noBreak';
  const { max } = nextStartRange(last.endDate);
  if (!isDateKey(date) || date <= today || date > max) return 'chronicle.error.nextStart';
  const { id, startDate, endDate } = state.chronicle;
  const customEnd = endDate !== defaultChronicle(id, startDate).endDate && endDate >= date;
  return { ...state, chronicle: customEnd ? { ...state.chronicle, startDate: date } : defaultChronicle(id, date) };
}
