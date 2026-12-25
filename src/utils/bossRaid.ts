// Weekly Boss Raid (v1.11): a boss arrives each Monday and must be beaten by Sunday night; every on-time quest hits it.
// Nothing about the fight is stored but the boss week itself (`game.raids`): HP and strengths are worked out from the
// week's quest logs each time (`bossFight`), so both phones always agree, an undo heals the boss and a Fix moves the
// damage to the other player. Spec: docs/updates/UPDATE_v1.11.0.md.

import type { BossId, BossLevel, CharacterId, DemoStrength, GameState, RaidResult, RaidWeek, TaskLog } from '../types';
import {
  BOSS_FACTOR,
  BOSS_HP_SHARE,
  BOSS_LEVEL_HP,
  BOSS_ORDER,
  BOSS_WEAKNESS,
  BOTH_MULTIPLIER,
  DEFAULT_USUAL_WEEK,
  ENRAGE_CUT,
  ENRAGE_HEAL,
  FIRST_BOSS_WEEK,
  FROST_CUT,
  FROST_MAX,
  GUARD_HP_MIN,
  GUARD_HP_SPREAD,
  GUARDS_MAX,
  GUARDS_PER_NIGHT,
  LUCKY_MULTIPLIER,
  MAX_BOSS_LEVEL,
  RAID_WEEKS_KEPT,
  TOTEM_HEAL,
  TOTEM_SHIELD_CUT,
  TOTEMS,
  TWIN_HEAL,
  TWIN_HEAL_DAYS,
  TWIN_SHIELD,
  TWIN_SHIELD_DAYS,
  USUAL_WEEK_LOOKBACK,
  USUAL_WEEKS,
  WARD_EXPOSED,
  WARD_SHIELDED,
  WEAKNESS_MULTIPLIER,
  WIND_MISS_CHANCE,
  WINTER_BOSS,
  WINTER_MONTHS,
  type Totem,
} from '../constants/bosses';
import { CHARACTER_IDS, recipientsOf, spouseOf } from '../constants/characters';
import { autoFlipExpired } from './bossCards';
import { addDays, dayCount, parseDateKey } from './calculations';
import { breakRanges, pickedNextStart } from './chronicleBreak';
import { seededUnit } from './seed';

type BreakState = Pick<GameState, 'chronicle' | 'prizeHistory' | 'chooseNextStart' | 'nextChronicleStart'>;

/** Monday of the week `date` is in: boss weeks run Monday to Sunday, local time like every date key. */
export function weekStart(date: string): string {
  const day = parseDateKey(date).getDay();
  return addDays(date, -((day + 6) % 7));
}

/**
 * A test for break days between chronicles (v1.10): past breaks, the one running now, and one already planned after
 * the running chronicle. Built once, for checking many days.
 */
export function breakDayChecker(state: BreakState): (date: string) => boolean {
  const ranges = breakRanges(state);
  const picked = pickedNextStart(state);
  const { endDate } = state.chronicle;
  return (date) => ranges.some(({ from, to }) => date >= from && date <= to) || (!!picked && date > endDate && date < picked);
}

export function isBreakDay(state: BreakState, date: string): boolean {
  return breakDayChecker(state)(date);
}

/**
 * The last day of a boss week's fight: its Sunday, or the day before a break that begins during it (a boss is never
 * there on a break day, and the boss of a week cut short by a break just leaves).
 */
export function fightLastDay(state: BreakState, week: string): string {
  const breakDay = breakDayChecker(state);
  const sunday = addDays(week, 6);
  for (let day = addDays(week, 1); day <= sunday; day = addDays(day, 1)) {
    if (breakDay(day)) return addDays(day, -1);
  }
  return sunday;
}

/** Winter: a boss week starting in December, January or February, when the Snow Golem joins. */
export function isWinterWeek(week: string): boolean {
  return WINTER_MONTHS.includes(parseDateKey(week).getMonth());
}

/** The boss after `last` in the order (the Snow Golem only in winter); the front of the season's order for the first. */
export function nextBossAfter(last: BossId | null, week: string): BossId {
  const winter = isWinterWeek(week);
  if (!last) return winter ? WINTER_BOSS : BOSS_ORDER[1];
  let index = BOSS_ORDER.indexOf(last);
  for (let step = 0; step < BOSS_ORDER.length; step += 1) {
    index = (index + 1) % BOSS_ORDER.length;
    if (BOSS_ORDER[index] !== WINTER_BOSS || winter) return BOSS_ORDER[index];
  }
  return BOSS_ORDER[1];
}

/** The level of the boss after `last`: one higher after a win, one lower after an escape, the same after it left. */
export function levelAfter(last: RaidWeek | undefined): BossLevel {
  if (!last?.level) return 1;
  const outcome = last.result?.outcome;
  if (outcome === 'won') return Math.min(MAX_BOSS_LEVEL, last.level + 1) as BossLevel;
  if (outcome === 'escaped') return Math.max(1, last.level - 1) as BossLevel;
  return last.level;
}

/** Whether a boss is weak to this quest (its category, or the Snow Golem's Heavy quests). */
export function isWeakTo(boss: BossId, quest: { category?: string; group?: string }): boolean {
  const weakness = BOSS_WEAKNESS[boss];
  if (weakness.group) return quest.group === weakness.group;
  return !!quest.category && !!weakness.categories?.includes(quest.category as never);
}

/** A quest's damage before the boss's strength: base XP (effort-scaled) × weakness × Lucky Quest × Both. */
export function bossDamage(log: Pick<TaskLog, 'baseXp' | 'category' | 'group' | 'lucky' | 'completedBy'>, boss: BossId): number {
  return (
    (log.baseXp ?? 0) *
    (isWeakTo(boss, log) ? WEAKNESS_MULTIPLIER : 1) *
    (log.lucky ? LUCKY_MULTIPLIER : 1) *
    (log.completedBy === 'both' ? BOTH_MULTIPLIER : 1)
  );
}

/**
 * The first boss week: 2026-12-28, or for a household created later the first Monday after its first chronicle began
 * (the day it was created). A Monday that's a break day is skipped by `settleRaids`.
 */
export function firstBossWeek(state: Pick<GameState, 'chronicle' | 'prizeHistory'>): string {
  const start = state.chronicle.id === 1 ? state.chronicle.startDate : state.prizeHistory.find((result) => result.chronicleId === 1)?.startDate;
  const afterStart = start ? addDays(weekStart(start), 7) : FIRST_BOSS_WEEK;
  return afterStart > FIRST_BOSS_WEEK ? afterStart : FIRST_BOSS_WEEK;
}

/**
 * A usual week: the average damage the couple's on-time quests of the last 4 boss weeks would have dealt to this boss
 * (its weakness, Lucky Quests and Both quests, not its strength), per Chronicle day × 7. Weeks before the first quest
 * and weeks with no Chronicle day are skipped; with no full week yet, it's 500.
 */
export function usualWeek(state: Pick<GameState, 'logs'> & BreakState, boss: BossId, week: string): number {
  const onTime = state.logs.filter((log) => !log.late);
  if (onTime.length === 0) return DEFAULT_USUAL_WEEK;
  const firstQuest = onTime.reduce((first, log) => (log.date < first ? log.date : first), onTime[0].date);
  const breakDay = breakDayChecker(state);
  const weeks: number[] = [];
  for (let back = 1; back <= USUAL_WEEK_LOOKBACK && weeks.length < USUAL_WEEKS; back += 1) {
    const from = addDays(week, -7 * back);
    if (from < firstQuest) break;
    const to = addDays(from, 6);
    let days = 0;
    for (let day = from; day <= to; day = addDays(day, 1)) if (!breakDay(day)) days += 1;
    if (days === 0) continue;
    const damage = onTime.filter((log) => log.date >= from && log.date <= to).reduce((sum, log) => sum + bossDamage(log, boss), 0);
    weeks.push((damage / days) * 7);
  }
  return weeks.length > 0 ? weeks.reduce((sum, value) => sum + value, 0) / weeks.length : DEFAULT_USUAL_WEEK;
}

/** Max HP, fixed when the boss arrives: 75% × usual week × factor × level, × Chronicle days in the week ÷ 7. */
export function bossMaxHp(state: Pick<GameState, 'logs'> & BreakState, boss: BossId, level: BossLevel, week: string): number {
  const days = dayCount(week, fightLastDay(state, week));
  const hp = BOSS_HP_SHARE * usualWeek(state, boss, week) * BOSS_FACTOR[boss] * BOSS_LEVEL_HP[level - 1] * (days / 7);
  return Math.max(1, Math.round(hp));
}

// ---------------------------------------------------------------------------
// The fight
// ---------------------------------------------------------------------------

/** What one quest did to the boss: HP taken off (boss and guards), or a Wind miss. */
export interface BossHit {
  damage: number;
  missed?: boolean;
}

export interface BossFight {
  boss: BossId;
  level: BossLevel;
  maxHp: number;
  /** HP left: the boss's own (the goblin without its guards; both twins together). */
  hp: number;
  /** Mold Slime Twins: each twin's HP (each has half the max HP). */
  twins?: { a: number; b: number; max: number };
  /** Clutter Goblin: each guard standing, with its HP left and the HP it came with. */
  guards?: { hp: number; max: number }[];
  /** Snow Golem: frost layers now. */
  frost?: number;
  /** Dust Dragon: the player its shield faces today. */
  shieldFaces?: CharacterId;
  /** Hungry Ogre: totems standing, oldest first. */
  totems?: Totem[];
  /** Mold Slime Twins: B shields A today; A heals B tonight. */
  twinShield?: boolean;
  twinHeal?: boolean;
  defeated: boolean;
  /** The winning hit's time and who finished that quest (both players for a Both quest). */
  wonAt?: number;
  lastHit?: CharacterId[];
  /** HP each player's quests took off this week. */
  damageBy: Record<CharacterId, number>;
  /** Each on-time quest's hit, by log id. */
  hits: Record<string, BossHit>;
  /** The fight's last day (Sunday, or the day before a break). */
  lastDay: string;
  /** Beaten, or past its last day. */
  over: boolean;
}

const EPSILON = 1e-6;

/** HP as shown: whole and rounded up (a last sliver reads 1), never below 0 (a beaten boss reads 0, not "-0"). */
export function shownHp(hp: number): number {
  return Math.max(0, Math.ceil(hp - EPSILON));
}

const dayOfWeek = (date: string) => parseDateKey(date).getDay();

/** On-time quests of a day range in the order their hits land: day by day, then by time (then id, for ties). */
function hitsInOrder(logs: TaskLog[], from: string, to: string): TaskLog[] {
  return logs
    .filter((log) => !log.late && log.date >= from && log.date <= to)
    .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.timestamp - b.timestamp || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
}

/**
 * The Dust Dragon's Monday side: whoever dealt more damage in the last boss week (in a quiet week or a week with no boss,
 * more on-time base XP, a Both quest half each); on a tie, the wife.
 */
function dragonMondaySide(state: GameState, week: string, depth: number): CharacterId {
  const previous = addDays(week, -7);
  const raid = (state.raids ?? []).find((item) => item.week === previous && item.boss);
  let totals: Record<CharacterId, number>;
  if (raid && depth < 2) {
    totals = runFight(state, raid, addDays(previous, 6), depth + 1).damageBy;
  } else {
    totals = { husband: 0, wife: 0 };
    for (const log of hitsInOrder(state.logs, previous, addDays(previous, 6))) {
      const recipients = recipientsOf(log.completedBy);
      for (const id of recipients) totals[id] += (log.baseXp ?? 0) / recipients.length;
    }
  }
  return totals.husband > totals.wife ? 'husband' : 'wife';
}

/** The fight of a boss week as of `today` (days after today haven't happened yet). */
export function bossFight(state: GameState, raid: RaidWeek, today: string): BossFight {
  return runFight(state, raid, today, 0);
}

function runFight(state: GameState, raid: RaidWeek, today: string, depth: number): BossFight {
  const boss = raid.boss ?? 'dragon';
  const level = raid.level ?? 1;
  const maxHp = raid.maxHp ?? 1;
  const week = raid.week;
  const lastDay = fightLastDay(state, week);
  const endDay = today < lastDay ? today : lastDay;
  // A recorded win ended the fight there and then: if its quest was undone since, later quests still don't hit the boss.
  const wonBy = raid.result?.outcome === 'won' ? (raid.result.at ?? Infinity) : Infinity;
  const logs = hitsInOrder(state.logs, week, endDay).filter((log) => log.timestamp <= wonBy);

  let hp = maxHp;
  const half = maxHp / 2;
  let a = half;
  let b = half;
  let frost = 0;
  let faces: CharacterId = 'wife';
  let totems: Totem[] = [];
  let guards: { hp: number; max: number }[] = [];
  let twinShield = false;
  let twinHeal = false;
  let defeated = false;
  let wonAt: number | undefined;
  let lastHit: CharacterId[] | undefined;
  const damageBy: Record<CharacterId, number> = { husband: 0, wife: 0 };
  const hits: Record<string, BossHit> = {};

  const breakOldestTotem = () => {
    totems = totems.slice(1);
  };
  const newGuard = (seed: string) => {
    const guardHp = maxHp * (GUARD_HP_MIN + GUARD_HP_SPREAD * seededUnit(seed));
    return { hp: guardHp, max: guardHp };
  };
  /** The end of a day: the twins' and the healing totem's heals. */
  const endOfDay = () => {
    if (boss === 'twins' && a > EPSILON && b > EPSILON && twinHeal) b = Math.min(half, b + TWIN_HEAL * half);
    if (boss === 'ogre' && totems.includes('healing')) hp = Math.min(maxHp, hp + TOTEM_HEAL * maxHp);
  };
  /** Midnight: the start of a boss day, Monday included. `night` seeds what's random (the date). */
  const midnight = (night: string, dow: number) => {
    if (boss === 'golem') frost = Math.min(FROST_MAX, frost + 1);
    if (boss === 'dragon') faces = night === week ? dragonMondaySide(state, week, depth) : spouseOf(faces);
    if (boss === 'twins') {
      // A twin left alone (enraged) heals each midnight.
      if (a > EPSILON && b <= EPSILON) a = Math.min(half, a + ENRAGE_HEAL * half);
      if (b > EPSILON && a <= EPSILON) b = Math.min(half, b + ENRAGE_HEAL * half);
      twinShield = TWIN_SHIELD_DAYS.includes(dow);
      twinHeal = TWIN_HEAL_DAYS.includes(dow);
      hp = a + b;
    }
    if (boss === 'ogre' && totems.length < TOTEMS.length) {
      const missing = TOTEMS.filter((totem) => !totems.includes(totem));
      totems = [...totems, missing[Math.floor(seededUnit(`${week}|${night}|totem`) * missing.length)]];
    }
    if (boss === 'goblin') {
      for (let index = 0; index < GUARDS_PER_NIGHT && guards.length < GUARDS_MAX; index += 1) {
        guards = [...guards, newGuard(`${week}|${night}|guard${index}`)];
      }
    }
  };
  /** Demo only: the strength picked by hand, from here on; or a night skipped to, by the usual rules. */
  let skipped = 0;
  const setStrength = (set: DemoStrength) => {
    if (set.night) {
      skipped += 1;
      endOfDay();
      midnight(`${set.date}+${skipped}`, (dayOfWeek(set.date) + skipped) % 7);
      return;
    }
    if (boss === 'golem' && set.frost !== undefined) frost = set.frost;
    if (boss === 'dragon' && set.faces) faces = set.faces;
    if (boss === 'ogre' && set.totems) totems = [...set.totems];
    if (boss === 'goblin' && set.guards !== undefined) guards = Array.from({ length: set.guards }, (_, index) => newGuard(`${week}|demo|guard${index}`));
    if (boss === 'twins' && set.twins) {
      // A fallen twin needed alive again comes back at full HP.
      a = set.twins === 'bulan' ? 0 : a > EPSILON ? a : half;
      b = set.twins === 'sulan' ? 0 : b > EPSILON ? b : half;
      twinShield = set.twins === 'shield';
      twinHeal = set.twins === 'heal';
      hp = a + b;
    }
  };

  for (let day = week; day <= endDay && !defeated; day = addDays(day, 1)) {
    const dow = dayOfWeek(day);
    if (day > week) endOfDay();
    midnight(day, dow);

    skipped = 0;
    const picked = (raid.demo ?? []).filter((set) => set.date === day);
    for (const log of logs) {
      if (log.date !== day) continue;
      while (picked.length > 0 && picked[0].at <= log.timestamp) setStrength(picked.shift()!);
      const base = bossDamage(log, boss);
      const recipients = recipientsOf(log.completedBy);
      // HP taken off by each player for this hit (a Both quest half each, except the Dragon's sides).
      const dealt: Record<CharacterId, number> = { husband: 0, wife: 0 };
      const credit = (amount: number) => recipients.forEach((id) => (dealt[id] += amount / recipients.length));
      let missed = false;

      if (boss === 'golem') {
        if (log.group === 'heavy') frost = 0;
        const removed = Math.min(hp, base * (1 - FROST_CUT * frost));
        hp -= removed;
        credit(removed);
      } else if (boss === 'dragon') {
        const sides: [CharacterId, number][] =
          log.completedBy === 'both'
            ? CHARACTER_IDS.map((id) => [id, (base / 2) * (id === faces ? WARD_SHIELDED : WARD_EXPOSED)])
            : [[log.completedBy, base * (log.completedBy === faces ? WARD_SHIELDED : WARD_EXPOSED)]];
        const total = sides.reduce((sum, [, amount]) => sum + amount, 0);
        const removed = Math.min(hp, total);
        hp -= removed;
        for (const [id, amount] of sides) dealt[id] += total > 0 ? (removed * amount) / total : 0;
      } else if (boss === 'twins') {
        let removed = 0;
        if (a > EPSILON && b > EPSILON) {
          // Split evenly; a share bigger than a twin's HP just kills it (the rest is lost).
          const toA = Math.min(a, (base / 2) * (twinShield ? 1 - TWIN_SHIELD : 1));
          const toB = Math.min(b, base / 2);
          a -= toA;
          b -= toB;
          removed = toA + toB;
        } else if (a > EPSILON) {
          removed = Math.min(a, base * (1 - ENRAGE_CUT));
          a -= removed;
        } else {
          removed = Math.min(b, base * (1 - ENRAGE_CUT));
          b -= removed;
        }
        hp = Math.max(0, a) + Math.max(0, b);
        credit(removed);
      } else if (boss === 'ogre') {
        // Only a Both quest breaks a totem: the oldest, before its hit lands.
        if (log.completedBy === 'both') breakOldestTotem();
        // Picked by day and quest (done once a day), so undoing it and doing it again hits or misses the same.
        missed = totems.includes('wind') && seededUnit(`${day}|${log.taskId}|wind`) < WIND_MISS_CHANCE;
        const removed = missed ? 0 : Math.min(hp, base * (totems.includes('shield') ? 1 - TOTEM_SHIELD_CUT : 1));
        hp -= removed;
        credit(removed);
      } else {
        // Clutter Goblin: weakness hits go straight to it; others are split between it and its standing guards.
        let removed = 0;
        if (isWeakTo(boss, log) || guards.length === 0) {
          removed = Math.min(hp, base);
          hp -= removed;
        } else {
          const share = base / (1 + guards.length);
          for (const guard of guards) removed += Math.min(guard.hp, share);
          guards = guards.map((guard) => ({ ...guard, hp: guard.hp - share })).filter((guard) => guard.hp > EPSILON);
          const toGoblin = Math.min(hp, share);
          hp -= toGoblin;
          removed += toGoblin;
        }
        credit(removed);
      }

      for (const id of CHARACTER_IDS) damageBy[id] += dealt[id];
      // Shown whole; a hit that takes any HP shows at least 1 (HP is shown rounded up, so a last sliver reads "1").
      const taken = dealt.husband + dealt.wife;
      hits[log.id] = { damage: taken > EPSILON ? Math.max(1, Math.round(taken)) : 0, ...(missed ? { missed: true } : {}) };
      if (hp <= EPSILON) {
        hp = 0;
        defeated = true;
        wonAt = log.timestamp;
        lastHit = recipients;
        break;
      }
    }
    if (!defeated) picked.forEach(setStrength);
  }

  return {
    boss,
    level,
    maxHp,
    hp,
    ...(boss === 'twins' ? { twins: { a: Math.max(0, a), b: Math.max(0, b), max: half }, twinShield, twinHeal } : {}),
    ...(boss === 'goblin' ? { guards } : {}),
    ...(boss === 'golem' ? { frost } : {}),
    ...(boss === 'dragon' ? { shieldFaces: faces } : {}),
    ...(boss === 'ogre' ? { totems } : {}),
    defeated,
    ...(wonAt !== undefined ? { wonAt, lastHit } : {}),
    damageBy,
    hits,
    lastDay,
    over: defeated || today > lastDay,
  };
}

// ---------------------------------------------------------------------------
// The schedule: new boss weeks, results, expired reward cards
// ---------------------------------------------------------------------------

/** The newest boss week (quiet weeks skipped), if any. */
export function latestBossWeek(raids: RaidWeek[] | undefined): RaidWeek | undefined {
  return raids?.find((raid) => raid.boss);
}

/** This week's entry (a boss or a quiet week), if there is one. */
export function raidThisWeek(state: Pick<GameState, 'raids'>, today: string): RaidWeek | undefined {
  const week = weekStart(today);
  return state.raids?.find((raid) => raid.week === week);
}

/** Who dealt the most damage, compared as shown on the party plates (whole numbers); both players on a tie. */
export function mostDamage(damageBy: Record<CharacterId, number>): CharacterId[] {
  const shown = CHARACTER_IDS.map((id) => Math.round(damageBy[id]));
  const top = Math.max(...shown);
  return CHARACTER_IDS.filter((_, index) => shown[index] === top);
}

/** The result a boss week has as of `today`, if it's settled: beaten, escaped (past Sunday) or left (a break began). */
function resultOf(state: GameState, raid: RaidWeek, today: string): RaidResult | null {
  const fight = bossFight(state, raid, today);
  if (fight.defeated) return { outcome: 'won', at: fight.wonAt, lastHit: fight.lastHit, mostDamage: mostDamage(fight.damageBy) };
  if (today <= fight.lastDay) return null;
  return { outcome: fight.lastDay === addDays(raid.week, 6) ? 'escaped' : 'left' };
}

/** Whether the newest boss was beaten in `after` but not yet in `before` (to tell the partner once). */
export function newlyWon(before: Pick<GameState, 'raids'>, after: Pick<GameState, 'raids'>): boolean {
  const won = latestBossWeek(after.raids);
  if (won?.result?.outcome !== 'won') return false;
  return before.raids?.find((raid) => raid.week === won.week)?.result?.outcome !== 'won';
}

/** Records the newest boss's result once it has one. A recorded result is final (a win stays a win after an undo). */
function withLatestResult(state: GameState, raids: RaidWeek[], today: string): RaidWeek[] {
  const index = raids.findIndex((raid) => raid.boss);
  if (index < 0 || raids[index].result) return raids;
  const result = resultOf({ ...state, raids }, raids[index], today);
  if (!result) return raids;
  return raids.map((raid, at) => (at === index ? { ...raid, result } : raid));
}

/**
 * Boss upkeep, part of settling the days (`advanceDays`, after the chronicle rollover): records a boss's result (the
 * win as soon as it's beaten, also when a v1.10 phone saved the winning quest), starts each boss week (catching up
 * week by week if nobody opened the app), and turns over reward cards left when the next boss arrives. Returns the same
 * object when nothing was due.
 */
export function settleRaids(state: GameState, today: string): GameState {
  const thisWeek = weekStart(today);
  const breakDay = breakDayChecker(state);
  let raids = withLatestResult(state, state.raids ?? [], today);
  let week = raids.length > 0 ? addDays(raids[0].week, 7) : firstBossWeek(state);
  for (; week <= thisWeek; week = addDays(week, 7)) {
    const newest = raids[0];
    if (newest?.result?.outcome === 'escaped' && newest.week === addDays(week, -7)) {
      // A quiet week after an escape.
      raids = [{ week, rest: true }, ...raids];
      continue;
    }
    // No boss raids during a break: a boss only arrives on a Monday that's a Chronicle day.
    if (breakDay(week)) continue;
    const latest = latestBossWeek(raids);
    const boss = nextBossAfter(latest?.boss ?? null, week);
    const level = levelAfter(latest);
    raids = [{ week, boss, level, maxHp: bossMaxHp(state, boss, level, week) }, ...raids];
    raids = withLatestResult(state, raids, today);
  }
  const kept = raids.length > RAID_WEEKS_KEPT ? raids.slice(0, RAID_WEEKS_KEPT) : raids;
  const next = kept === (state.raids ?? []) ? state : { ...state, raids: kept };
  return autoFlipExpired(next, today);
}

/** A win is final: a fight already won reads as beaten, at 0 HP, also when a quest that won it was undone or changed since. */
function finalFight(fight: BossFight, result: RaidResult | undefined): BossFight {
  if (result?.outcome !== 'won' || fight.defeated) return fight;
  return {
    ...fight,
    hp: 0,
    ...(fight.twins ? { twins: { ...fight.twins, a: 0, b: 0 } } : {}),
    defeated: true,
    over: true,
    wonAt: result.at,
    lastHit: result.lastHit,
  };
}

/**
 * The boss of the week `today` is in, with its fight so far; null in a quiet week, a week with no boss, or once the boss
 * has left (a break began during the week, and the new Chronicle starts before the week is over).
 */
export function currentBossFight(state: GameState, today: string): { raid: RaidWeek; fight: BossFight } | null {
  const raid = raidThisWeek(state, today);
  if (!raid?.boss) return null;
  const fight = finalFight(bossFight(state, raid, today), raid.result);
  return fight.over && !fight.defeated ? null : { raid, fight };
}

/** What a quest did to its week's boss, and which boss (for the reward toast), if that week has one. */
export function bossHitFor(state: GameState, log: Pick<TaskLog, 'id' | 'date'>, today: string): (BossHit & { boss: BossId }) | null {
  const raid = (state.raids ?? []).find((item) => item.week === weekStart(log.date) && item.boss);
  if (!raid?.boss) return null;
  const hit = bossFight(state, raid, today).hits[log.id];
  return hit ? { ...hit, boss: raid.boss } : null;
}

/**
 * The next boss after this week (for a quiet week or before the first boss): who, at which level, from which Monday.
 * Mondays inside a planned break are skipped, like `settleRaids` does.
 */
export function upcomingBoss(state: GameState, today: string): { boss: BossId; level: BossLevel; week: string } {
  const latest = latestBossWeek(state.raids);
  const breakDay = breakDayChecker(state);
  const nextMonday = addDays(weekStart(today), 7);
  const first = state.raids?.length ? nextMonday : firstBossWeek(state);
  let week = first > nextMonday ? first : nextMonday;
  while (breakDay(week)) week = addDays(week, 7);
  return { boss: nextBossAfter(latest?.boss ?? null, week), level: levelAfter(latest), week };
}
