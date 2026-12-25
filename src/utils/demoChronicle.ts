// Demo only: "Finish this Chronicle" fills the last month with sample quests for both players and ends the chronicle,
// so the results (pop-up, gold race, awards, crown, wins and rewards) can be tried without waiting a month.

import type { BossId, BossLevel, CharacterId, Completer, DemoStrength, GameState, RaidWeek, Task, TaskLog, ThemeId } from '../types';
import { addDays, computeRewardBreakdown, defaultChronicle, endOfDayMs, grantRewards, splitFromBreakdown } from './calculations';
import { onBreak } from './chronicleBreak';
import type { TranslationKey } from './i18n';
import { DEFAULT_AVATAR } from '../constants/cosmetics';
import { SKILL_POOL } from '../constants/gameRules';
import { advanceDays } from './gameState';
import { luckyBase, luckyQuestId } from './lucky';
import { CHARACTER_IDS, recipientsOf } from '../constants/characters';
import { bossFight, bossMaxHp, breakDayChecker, isWeakTo, latestBossWeek, levelAfter, nextBossAfter, weekStart } from './bossRaid';
import { shieldableStreaks, shieldsOwned } from './streakShield';
import { STREAK_MIN_DAYS } from './streaks';
import { avatarAvailable } from './trials';

/** Days of sample play before today. */
export const DEMO_CHRONICLE_DAYS = 30;

/** A small seeded random generator (mulberry32), so the same demo day gives the same month. */
function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How often a quest of each size gets done on a sample day. */
const DAILY_CHANCE = { quick: 0.65, main: 0.55, heavy: 0.2 } as const;

/**
 * The current chronicle, moved back to the last `DEMO_CHRONICLE_DAYS` days and filled with sample quests for both
 * players (rewards through the normal reward code, Lucky Quests included), then ended: the usual rollover saves its
 * results and starts a new chronicle today. The sample month is the whole chronicle: it starts from 0 gold and
 * replaces anything dated from its first day on (an earlier run used the same days, and its quests would otherwise
 * count twice in the stats and the gold race). XP and levels are kept.
 */
export function finishDemoChronicle(state: GameState, today: string): GameState {
  const startDate = addDays(today, -DEMO_CHRONICLE_DAYS);
  const endDate = addDays(today, -1);
  const random = seeded(state.chronicle.id * 7919 + Number(today.split('-').join('')));
  const tasks = state.tasks.filter((task) => task.enabled);
  const before = addDays(startDate, -1);
  const earlier = <T extends { date: string }>(items: T[]) => items.filter((item) => item.date < startDate);
  let characters = CHARACTER_IDS.reduce(
    (all, id) => ({ ...all, [id]: { ...all[id], gold: 0, mvpDays: 0 } }),
    state.characters,
  );
  const logs: TaskLog[] = [];
  for (let day = startDate; day <= endDate; day = addDays(day, 1)) {
    const lucky = luckyQuestId(state.tasks, day);
    for (const task of tasks) {
      if (random() >= DAILY_CHANCE[task.group]) continue;
      const roll = random();
      // The wife does a little more, so there's a winner to crown.
      const completedBy: Completer = roll < 0.42 ? 'husband' : roll < 0.9 ? 'wife' : 'both';
      const base = luckyBase(task, task.id === lucky);
      const split = splitFromBreakdown(computeRewardBreakdown(base, completedBy, characters, SKILL_POOL, {}, {}, day));
      characters = grantRewards(characters, split).characters;
      logs.push({
        id: `demo-${task.id}-${day}`,
        taskId: task.id,
        date: day,
        completedBy,
        xpAwarded: { husband: split.husband.xp, wife: split.wife.xp },
        goldAwarded: { husband: split.husband.gold, wife: split.wife.gold },
        timestamp: Date.parse(`${day}T12:00:00`),
        baseXp: base.xp,
        baseGold: base.gold,
        category: task.category,
        group: task.group,
        ...(task.id === lucky ? { lucky: true } : {}),
      });
    }
  }
  const moved: GameState = {
    ...state,
    chronicle: { ...state.chronicle, startDate, endDate, endsAtMs: endOfDayMs(endDate) },
    logs: [...logs.reverse(), ...earlier(state.logs)],
    events: earlier(state.events),
    hearts: earlier(state.hearts),
    freezes: earlier(state.freezes),
    // Settle the sample month's MVP days and Streak Freezes like real days.
    mvpSettledOn: before,
    freezesSettledOn: before,
    characters,
  };
  return advanceDays(moved, today);
}

/** Days of the break "Try a break" starts in the demo. */
export const DEMO_BREAK_DAYS = 3;

/**
 * Demo only ("Try a break"): ends the chronicle like `finishDemoChronicle`, with the next one starting in
 * `DEMO_BREAK_DAYS` days, so the break (countdown, Hero Pairs, closed quests and wheel) can be tried right away.
 */
export function breakDemoChronicle(state: GameState, today: string): GameState {
  return finishDemoChronicle(
    { ...state, chooseNextStart: true, nextChronicleStart: { after: state.chronicle.id, date: addDays(today, DEMO_BREAK_DAYS) } },
    today,
  );
}

/**
 * Demo only ("End the break now"): the upcoming chronicle starts today instead, one month long, to check the end of a
 * break (quests and the wheel open again, the Today card is back). Returns the reason when there's no break.
 */
export function endDemoBreak(state: GameState, today: string): GameState | TranslationKey {
  if (!onBreak(state, today)) return 'chronicle.error.noBreak';
  return { ...state, chronicle: defaultChronicle(state.chronicle.id, today) };
}

/** A sample quest on `day`, paid through the normal reward code (Lucky Quest included), as the demo logs it. */
function sampleLog(
  state: GameState,
  task: Task,
  day: string,
  completedBy: Completer,
  order: number,
  prefix = 'demo-boss',
): { state: GameState; log: TaskLog } {
  const lucky = luckyQuestId(state.tasks, day, state.logs) === task.id;
  const base = luckyBase(task, lucky);
  const split = splitFromBreakdown(computeRewardBreakdown(base, completedBy, state.characters, SKILL_POOL, {}, {}, day));
  const log: TaskLog = {
    id: `${prefix}-${task.id}-${day}`,
    taskId: task.id,
    date: day,
    completedBy,
    xpAwarded: { husband: split.husband.xp, wife: split.wife.xp },
    goldAwarded: { husband: split.husband.gold, wife: split.wife.gold },
    timestamp: Date.parse(`${day}T08:00:00`) + order * 60_000,
    baseXp: base.xp,
    baseGold: base.gold,
    category: task.category,
    group: task.group,
    ...(lucky ? { lucky: true } : {}),
  };
  return { state: { ...state, characters: grantRewards(state.characters, split).characters, logs: [log, ...state.logs] }, log };
}

/**
 * Demo only ("Beat this week's boss"): this week gets a boss if it has none (even before the first boss week, or in a
 * quiet week), then sample quests for both players fill the days so far, weakness first, until it falls. If the days so
 * far can't beat it (a Monday), the demo boss is made weaker. Settling then records the win and opens the reward cards.
 */
export function beatDemoBoss(state: GameState, today: string): GameState | TranslationKey {
  if (onBreak(state, today)) return 'break.error.closed';
  const week = weekStart(today);
  const existing = (state.raids ?? []).find((raid) => raid.week === week && raid.boss);
  if (existing?.result) return existing.result.outcome === 'won' ? state : 'raid.error.over';
  let raid: RaidWeek;
  if (existing) raid = existing;
  else {
    const latest = latestBossWeek((state.raids ?? []).filter((item) => item.week < week));
    const boss = nextBossAfter(latest?.boss ?? null, week);
    const level = levelAfter(latest);
    raid = { week, boss, level, maxHp: bossMaxHp(state, boss, level, week) };
  }
  let next: GameState = { ...state, raids: [raid, ...(state.raids ?? []).filter((item) => item.week !== week)] };
  const boss = raid.boss!;
  const tasks = state.tasks.filter((task) => task.enabled).sort((a, b) => Number(isWeakTo(boss, b)) - Number(isWeakTo(boss, a)));
  const fallen = (current: GameState) => bossFight(current, current.raids[0], today).defeated;
  let order = 0;
  for (let day = week; day <= today && !fallen(next); day = addDays(day, 1)) {
    if (day < state.chronicle.startDate) continue;
    for (const task of tasks) {
      if (next.logs.some((log) => log.taskId === task.id && log.date === day)) continue;
      const completedBy: Completer = order % 5 === 4 ? 'both' : order % 2 === 0 ? 'wife' : 'husband';
      next = sampleLog(next, task, day, completedBy, order).state;
      order += 1;
      if (fallen(next)) break;
    }
  }
  // Too few days so far to beat it: halve the demo boss until the quests logged bring it down.
  while (!fallen(next) && (next.raids[0].maxHp ?? 1) > 1) {
    next = { ...next, raids: [{ ...next.raids[0], maxHp: Math.ceil((next.raids[0].maxHp ?? 1) / 2) }, ...next.raids.slice(1)] };
  }
  if (!fallen(next)) return 'raid.error.noBoss';
  return advanceDays(next, today);
}

/**
 * Demo only ("Try a boss"): this week gets the boss and level picked, replacing this week's boss. It starts at the HP
 * a boss of that level would have, whatever quests were already logged this week: those hit it at once (the fight is
 * worked out from the week's quests), so its max HP is raised until the HP left is that full HP.
 */
export function tryDemoBoss(state: GameState, today: string, boss: BossId, level: BossLevel): GameState | TranslationKey {
  if (onBreak(state, today)) return 'break.error.closed';
  const week = weekStart(today);
  const earlier = (state.raids ?? []).filter((raid) => raid.week < week);
  const full = bossMaxHp(state, boss, level, week);
  let raid: RaidWeek = { week, boss, level, maxHp: full };
  // A few rounds are enough: heals and guards scale with the max HP, so the HP left isn't exactly linear in it.
  for (let round = 0; round < 8; round += 1) {
    const fight = bossFight({ ...state, raids: [raid, ...earlier] }, raid, today);
    const short = full - fight.hp;
    if (!fight.defeated && Math.abs(short) < 0.5) break;
    raid = { ...raid, maxHp: Math.max(full, Math.round((raid.maxHp ?? full) + (fight.defeated ? full : short))) };
  }
  return advanceDays({ ...state, raids: [raid, ...earlier] }, today);
}

/**
 * Demo only: sets this week's boss's strength by hand (frost layers, the shield's side, the twins' day, totems, guards) from
 * `now` on; the fight then goes on by the usual rules. A setting no quest followed is replaced, so trying several leaves no
 * trace (one a skipped night followed is kept: the night built on it). Refused with no boss this week, or once its fight is over.
 */
export function setDemoStrength(state: GameState, today: string, now: number, strength: Omit<DemoStrength, 'at' | 'date'>): GameState | TranslationKey {
  const week = weekStart(today);
  const raid = (state.raids ?? []).find((item) => item.week === week && item.boss);
  if (!raid || onBreak(state, today)) return 'raid.error.noBoss';
  if (raid.result) return 'raid.error.over';
  const followed = (raid.demo ?? []).filter(
    (set, index, all) =>
      set.night ||
      set.date !== today ||
      all.slice(index + 1).some((later) => later.night) ||
      state.logs.some((log) => log.date === today && !log.late && log.timestamp >= set.at),
  );
  const demo: DemoStrength[] = [...followed, { ...strength, at: now, date: today }];
  return { ...state, raids: state.raids.map((item) => (item === raid ? { ...raid, demo } : item)) };
}

/**
 * Demo only ("Skip to next night"): this week's boss goes through a night right now, by the usual rules (heals, a frost layer,
 * the shield turning, the twins' next day, a totem, guards), as many times as asked. Only the boss: the date and the quests
 * stay on today. Refused with no boss this week, or once its fight is over.
 */
export function skipDemoNight(state: GameState, today: string, now: number): GameState | TranslationKey {
  const week = weekStart(today);
  const raid = (state.raids ?? []).find((item) => item.week === week && item.boss);
  if (!raid || onBreak(state, today)) return 'raid.error.noBoss';
  if (raid.result) return 'raid.error.over';
  const demo: DemoStrength[] = [...(raid.demo ?? []), { at: now, date: today, night: true }];
  return { ...state, raids: state.raids.map((item) => (item === raid ? { ...raid, demo } : item)) };
}

/**
 * Demo only ("Let the boss escape"): this week's boss (or, in a week without one, the boss that would come next) shows
 * up as last week's boss, not beaten by Sunday, so this week is the quiet week after an escape: the empty arena with
 * "{boss} got away" and the next boss a level lower, exactly as after a real escape. Last week's entry is replaced.
 * Refused during a break.
 */
export function escapeDemoBoss(state: GameState, today: string): GameState | TranslationKey {
  if (onBreak(state, today)) return 'break.error.closed';
  const week = weekStart(today);
  const lastWeek = addDays(week, -7);
  const current = (state.raids ?? []).find((raid) => raid.week === week && raid.boss);
  const earlier = (state.raids ?? []).filter((raid) => raid.week < lastWeek);
  const latest = latestBossWeek(earlier);
  const boss = current?.boss ?? nextBossAfter(latest?.boss ?? null, lastWeek);
  const level = current?.level ?? levelAfter(latest);
  const escaped: RaidWeek = { week: lastWeek, boss, level, maxHp: bossMaxHp(state, boss, level, lastWeek), result: { outcome: 'escaped' } };
  return advanceDays({ ...state, raids: [{ week, rest: true }, escaped, ...earlier] }, today);
}

/**
 * Demo only ("Get a Streak Shield"): the player gets one Streak Shield. If none of their streaks needs one yet, they also
 * get a 3-day streak on one quest they haven't done today (sample quests, rewards as usual, on the last 3 days that
 * aren't break days), so the Today card offers the shield at once. Refused during a break, when shields can't be used.
 */
export function giveDemoShield(state: GameState, today: string, characterId: CharacterId): GameState | TranslationKey {
  if (onBreak(state, today)) return 'break.error.closed';
  let next: GameState = { ...state, streakShields: { ...state.streakShields, [characterId]: shieldsOwned(state, characterId) + 1 } };
  if (shieldableStreaks(next, characterId, today).length > 0) return next;
  const mine = (log: TaskLog) => recipientsOf(log.completedBy).includes(characterId);
  const doneToday = new Set(state.logs.filter((log) => log.date === today && mine(log)).map((log) => log.taskId));
  // The cheapest quest not done today, so the sample streak changes the totals as little as it can.
  const task = state.tasks
    .filter((item) => item.enabled && !doneToday.has(item.id))
    .sort((a, b) => a.xp - b.xp || a.id.localeCompare(b.id))[0];
  if (!task) return next;
  const breakDay = breakDayChecker(state);
  const days: string[] = [];
  for (let day = addDays(today, -1); days.length < STREAK_MIN_DAYS && day >= addDays(today, -30); day = addDays(day, -1)) {
    if (!breakDay(day)) days.push(day);
  }
  days.forEach((day, order) => {
    if (next.logs.some((log) => log.taskId === task.id && log.date === day && mine(log))) return;
    next = sampleLog(next, task, day, characterId, order, `demo-shield-${characterId}`).state;
  });
  return advanceDays(next, today);
}

/**
 * Demo only ("Unlock all themes and avatars"): everything in the Wardrobe can be worn while it's on. What's really unlocked
 * stays as it was, so Chronicle rewards still work and turning it off undoes it exactly: an avatar that's locked again gives
 * way to the one worn before (the Demo mode tab does the same for the theme, which is this device's choice).
 */
export function setDemoUnlock(state: GameState, on: boolean, theme: ThemeId, today: string): GameState {
  const { demoUnlock, ...cosmetics } = state.cosmetics;
  if (on === !!demoUnlock) return state;
  if (on) return { ...state, cosmetics: { ...cosmetics, demoUnlock: { theme, activeAvatar: { ...cosmetics.activeAvatar } } } };
  const activeAvatar = { ...cosmetics.activeAvatar };
  for (const id of CHARACTER_IDS) {
    const worn = [activeAvatar[id], demoUnlock!.activeAvatar[id]].find((avatar) => avatarAvailable(cosmetics, id, avatar, today));
    activeAvatar[id] = worn ?? DEFAULT_AVATAR[id];
  }
  return { ...state, cosmetics: { ...cosmetics, activeAvatar } };
}
