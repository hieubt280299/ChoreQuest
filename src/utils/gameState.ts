import {
  createDefaultCharacter,
  dailyInterestCap,
  DEFAULT_PRIZE_POOL,
  DEFAULT_TASKS,
  HALL_OF_FAME_EVERY,
  inferTaskGroup,
  rebalanceTask,
  SKILL_MIGRATIONS,
  SKILL_POOL,
  SKILL_REFUND_VERSION,
  skillEffectValue,
  skillLevel,
  STREAK_FREEZES_PER_CHRONICLE,
  XP_CURVE,
  XP_CURVE_V18,
  XP_CURVE_VERSION,
} from '../constants/gameRules';
import { AVATARS, DEFAULT_AVATAR, defaultCosmetics, isAvatarFor, isThemeId } from '../constants/cosmetics';
import { nameFromProfile, normalizeCharacterName } from './characterName';
import { chronicleWinners, effectiveXp, snapshotChronicle } from './chronicleStats';
import { dayMvp } from './mvp';
import type {
  Character,
  CharacterId,
  CharacterSkill,
  Chronicle,
  ChronicleResult,
  ChronicleStatsSnapshot,
  CosmeticReward,
  Cosmetics,
  GameEvent,
  GameState,
  Heart,
  HouseholdDoc,
  NextChronicleStart,
  HeroPairsBest,
  BossId,
  CardFlip,
  RaidResult,
  DemoStrength,
  RaidWeek,
  StreakFreeze,
  StreakShieldUse,
  Task,
  TaskLog,
  WheelPrize,
  XpRescale,
} from '../types';
import {
  addDays,
  calculatePayout,
  convertXp,
  daysInMonth,
  defaultChronicle,
  endOfDayMs,
  getLevelFromXp,
  isDateKey,
  localDateKey,
  parseDateKey,
} from './calculations';
import { buildStreakIndex, involves, streakWouldBreak } from './streaks';
import { breakFreezes, pickedNextStart } from './chronicleBreak';
import { settleRaids } from './bossRaid';
import { cardEvents } from './bossCards';
import { BOSS_CARD_COUNT, BOSS_ORDER, FROST_MAX, GUARDS_MAX, MAX_BOSS_LEVEL, RAID_WEEKS_KEPT, TOTEMS } from '../constants/bosses';
import { applyCosmeticTrials, avatarAvailable } from './trials';
import { CHARACTER_IDS } from '../constants/characters';

// Firestore documents are capped at 1 MiB, so keep only recent logs (the UI reads the current chronicle).
const LOG_RETENTION_DAYS = 120;
/**
 * …and at most about this many entries per list. A month-long chronicle makes far fewer (one log per quest per day),
 * so it only matters with many custom quests or a very long chronicle, where dropping the oldest days keeps saving
 * possible instead of the document outgrowing Firestore's limit.
 */
export const MAX_LOG_ENTRIES = 1500;
const HISTORY_LIMIT = 24;

/**
 * Logs (or events, hearts, freezes) from the last 120 days, and over `max` entries only the newest whole days that
 * reach it: a day is kept or dropped as a whole, so the result can pass `max` by part of one day. Works in any order.
 */
export function pruneLogs<T extends { date: string }>(logs: T[], today = localDateKey(), max = MAX_LOG_ENTRIES): T[] {
  let cutoff = addDays(today, -LOG_RETENTION_DAYS);
  if (logs.length > max) {
    // The day of the max-th newest entry: older days go.
    const dates = logs.map((log) => log.date).sort();
    const oldestKept = dates[dates.length - max];
    if (oldestKept > cutoff) cutoff = oldestKept;
  }
  return logs.filter((log) => log.date >= cutoff);
}

const WHEEL_PRIZE_IDS: WheelPrize[] = ['small', 'normal', 'big', 'jackpot', 'none'];

/**
 * Events from stored data. Known types are checked; an event of a type this version doesn't know is kept as it is
 * (since v1.11), so a later version can add one without an older phone erasing it on its next save. `card` events are
 * never stored (they're rebuilt from `raids`), so one in the data is dropped.
 */
function parseEvents(raw: unknown): GameEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is GameEvent => {
    const event = item as Partial<GameEvent> | null;
    if (!event || typeof event.id !== 'string' || !isDateKey(event.date)) return false;
    if (event.characterId !== 'husband' && event.characterId !== 'wife') return false;
    if (typeof event.gold !== 'number' || typeof event.timestamp !== 'number') return false;
    if (event.type === 'xp') return (event.source === 'ticket' || event.source === 'heart') && typeof event.xp === 'number' && event.xp > 0;
    if (event.type === 'spin') return WHEEL_PRIZE_IDS.includes(event.prize as WheelPrize);
    if (event.type === 'card') return false;
    return event.type === 'interest' || (typeof event.type === 'string' && !KNOWN_EVENT_TYPES.includes(event.type));
  });
}

const KNOWN_EVENT_TYPES: string[] = ['spin', 'interest', 'xp', 'card'];

const isCharacterId = (value: unknown): value is CharacterId => value === 'husband' || value === 'wife';

function parseHearts(raw: unknown): Heart[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is Heart => {
    const heart = item as Partial<Heart> | null;
    return (
      !!heart &&
      typeof heart.id === 'string' &&
      isCharacterId(heart.from) &&
      isCharacterId(heart.to) &&
      heart.from !== heart.to &&
      isDateKey(heart.date) &&
      typeof heart.timestamp === 'number'
    );
  });
}

function parseFreezes(raw: unknown): StreakFreeze[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is StreakFreeze => {
    const freeze = item as Partial<StreakFreeze> | null;
    return !!freeze && isCharacterId(freeze.characterId) && isDateKey(freeze.date);
  });
}

/** Streak Shields used (v1.11), keeping only well-formed entries. */
function parseShieldsUsed(raw: unknown): StreakShieldUse[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): StreakShieldUse[] => {
    const use = item as Partial<StreakShieldUse> | null;
    if (!use || !isCharacterId(use.characterId) || !isDateKey(use.date) || !Array.isArray(use.taskIds)) return [];
    return [{ characterId: use.characterId, date: use.date, taskIds: use.taskIds.filter((id): id is string => typeof id === 'string') }];
  });
}

/** Streak Shields owned (v1.11): whole, non-negative counts. */
/** A whole, non-negative count per player (Streak Shields owned, Wheel misses). */
function parsePlayerCounts(raw: unknown): Record<CharacterId, number> {
  const data = (raw ?? {}) as Partial<Record<CharacterId, unknown>>;
  return { husband: Math.floor(count(data.husband)), wife: Math.floor(count(data.wife)) };
}

const isBossId = (value: unknown): value is BossId => typeof value === 'string' && BOSS_ORDER.includes(value as BossId);

/** Boss strengths set by hand in the demo (v1.11), keeping only well-formed ones. */
function parseDemoStrengths(raw: unknown): DemoStrength[] {
  if (!Array.isArray(raw)) return [];
  const upTo = (value: unknown, max: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
  return raw.flatMap((item): DemoStrength[] => {
    const set = item as Partial<DemoStrength> | null;
    if (!set || typeof set.at !== 'number' || !isDateKey(set.date)) return [];
    return [
      {
        at: set.at,
        date: set.date,
        ...(set.night === true ? { night: true as const } : {}),
        ...(upTo(set.frost, FROST_MAX) ? { frost: set.frost } : {}),
        ...(isCharacterId(set.faces) ? { faces: set.faces } : {}),
        ...(['heal', 'shield', 'sulan', 'bulan'].includes(set.twins as string) ? { twins: set.twins } : {}),
        ...(Array.isArray(set.totems) ? { totems: [...new Set(set.totems)].filter((totem) => TOTEMS.includes(totem)) } : {}),
        ...(upTo(set.guards, GUARDS_MAX) ? { guards: set.guards } : {}),
      },
    ];
  });
}

/** Boss weeks (v1.11), newest first, dropping malformed entries and fields. `demo` strengths are kept only for the demo. */
function parseRaids(raw: unknown, demo: boolean): RaidWeek[] {
  if (!Array.isArray(raw)) return [];
  const raids = raw.flatMap((item): RaidWeek[] => {
    const raid = item as Partial<RaidWeek> | null;
    if (!raid || !isDateKey(raid.week)) return [];
    if (raid.rest === true) return [{ week: raid.week, rest: true }];
    const level = raid.level;
    if (!isBossId(raid.boss) || typeof level !== 'number' || !Number.isInteger(level) || level < 1 || level > MAX_BOSS_LEVEL) return [];
    if (typeof raid.maxHp !== 'number' || !Number.isFinite(raid.maxHp) || raid.maxHp <= 0) return [];
    const result = raid.result as Partial<RaidResult> | undefined;
    const outcome = result && ['won', 'escaped', 'left'].includes(result.outcome as string) ? (result.outcome as RaidResult['outcome']) : null;
    const flips = Array.isArray(raid.flips)
      ? raid.flips.flatMap((value): CardFlip[] => {
          const flip = value as Partial<CardFlip> | null;
          if (!flip || !Number.isInteger(flip.index) || flip.index! < 0 || flip.index! >= BOSS_CARD_COUNT) return [];
          if (!isCharacterId(flip.by) || typeof flip.at !== 'number' || !isDateKey(flip.date)) return [];
          return [
            {
              index: flip.index!,
              by: flip.by,
              at: flip.at,
              date: flip.date,
              ...(count(flip.gold) > 0 ? { gold: count(flip.gold) } : {}),
              ...(count(flip.xp) > 0 ? { xp: count(flip.xp) } : {}),
              ...(flip.auto === true ? { auto: true as const } : {}),
            },
          ];
        })
      : [];
    return [
      {
        week: raid.week,
        boss: raid.boss,
        level: level as RaidWeek['level'],
        maxHp: raid.maxHp,
        ...(outcome
          ? {
              result: {
                outcome,
                ...(typeof result!.at === 'number' ? { at: result!.at } : {}),
                ...(Array.isArray(result!.lastHit) ? { lastHit: result!.lastHit.filter(isCharacterId) } : {}),
                ...(Array.isArray(result!.mostDamage) ? { mostDamage: result!.mostDamage.filter(isCharacterId) } : {}),
              },
            }
          : {}),
        ...(outcome === 'won' && flips.length > 0 ? { flips } : {}),
        ...(demo && Array.isArray(raid.demo) ? { demo: parseDemoStrengths(raid.demo) } : {}),
      },
    ];
  });
  return raids.sort((a, b) => (a.week < b.week ? 1 : a.week > b.week ? -1 : 0)).slice(0, RAID_WEEKS_KEPT);
}

const count = (value: unknown, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;

export function createInitialState(today = localDateKey()): GameState {
  return {
    characters: {
      husband: createDefaultCharacter('husband', 'Husband'),
      wife: createDefaultCharacter('wife', 'Wife'),
    },
    tasks: DEFAULT_TASKS.map((task) => ({ ...task })),
    logs: [],
    prizePool: DEFAULT_PRIZE_POOL,
    chronicle: defaultChronicle(1, today),
    prizeHistory: [],
    wheel: { jackpotBonus: 0 },
    events: [],
    cosmetics: defaultCosmetics(),
    // Day-end MVPs and Streak Freezes count from the first full day.
    mvpSettledOn: addDays(today, -1),
    hearts: [],
    freezes: [],
    freezesSettledOn: addDays(today, -1),
    // A new game has nothing to refund, and starts on the current level curve.
    skillsRefundedIn: SKILL_REFUND_VERSION,
    xpRescale: { version: XP_CURVE_VERSION, at: 0, delta: { husband: 0, wife: 0 } },
    raids: [],
    streakShields: { husband: 0, wife: 0 },
    shieldsUsed: [],
    wheelMisses: { husband: 0, wife: 0 },
  };
}

/** Household cosmetics from stored data, keeping only known items (defaults are always owned). `demoUnlock` is kept only for the demo. */
function parseCosmetics(raw: unknown, today: string, demo: boolean): Cosmetics {
  const data = (raw ?? {}) as Partial<Cosmetics>;
  const base = defaultCosmetics();
  const ids = CHARACTER_IDS;
  const avatars = Object.fromEntries(
    ids.map((id) => [
      id,
      Array.isArray(data.avatars?.[id]) ? [...new Set(data.avatars![id].filter((item) => isAvatarFor(id, item)))] : [],
    ]),
  ) as Cosmetics['avatars'];
  const before = demo ? data.demoUnlock : undefined;
  const demoUnlock: Cosmetics['demoUnlock'] =
    before && isThemeId(before.theme)
      ? {
          theme: before.theme,
          activeAvatar: Object.fromEntries(
            ids.map((id) => [id, isAvatarFor(id, before.activeAvatar?.[id]) ? before.activeAvatar[id] : DEFAULT_AVATAR[id]]),
          ) as Cosmetics['activeAvatar'],
        }
      : undefined;
  // The worn avatar must be owned, or free in a trial running `today` (after it, it goes back to the default).
  const activeAvatar = Object.fromEntries(
    ids.map((id) => {
      const chosen = data.activeAvatar?.[id];
      return [id, isAvatarFor(id, chosen) && avatarAvailable({ avatars, demoUnlock }, id, chosen, today) ? chosen : DEFAULT_AVATAR[id]];
    }),
  ) as Cosmetics['activeAvatar'];
  const trialsEquipped = Array.isArray(data.trialsEquipped)
    ? [...new Set(data.trialsEquipped.filter((id): id is string => typeof id === 'string'))]
    : undefined;
  const rewards = Array.isArray(data.rewards)
    ? data.rewards.filter(
        (reward): reward is CosmeticReward =>
          !!reward &&
          typeof reward.chronicleId === 'number' &&
          (reward.characterId === 'husband' || reward.characterId === 'wife') &&
          (reward.kind === 'theme'
            ? isThemeId(reward.item)
            : reward.kind === 'tickets'
              ? reward.item === 'goldenTickets'
              : reward.kind === 'avatar' && AVATARS[reward.characterId].includes(reward.item as never)),
      )
    : [];
  return {
    ...base,
    themes: Array.isArray(data.themes) ? [...new Set(data.themes.filter(isThemeId))] : [],
    avatars,
    activeAvatar,
    rewards: rewards.slice(-24),
    ...(trialsEquipped ? { trialsEquipped } : {}),
    ...(demoUnlock ? { demoUnlock } : {}),
  };
}

/** The picked start of the next chronicle (`settings.nextChronicleStart`), if well formed. */
function parseNextStart(raw: unknown): NextChronicleStart | undefined {
  const value = raw as Partial<NextChronicleStart> | undefined;
  if (!value || typeof value.after !== 'number' || !Number.isInteger(value.after) || !isDateKey(value.date)) return undefined;
  return { after: value.after, date: value.date };
}

/** Each player's best Hero Pairs, keeping only well-formed entries. */
function parseHeroPairs(raw: unknown): GameState['heroPairs'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const best: Partial<Record<CharacterId, HeroPairsBest>> = {};
  for (const id of CHARACTER_IDS) {
    const entry = (raw as Record<string, Partial<HeroPairsBest> | undefined>)[id];
    if (entry && isCount(entry.bestMs) && entry.bestMs! > 0 && isCount(entry.moves) && isCount(entry.at)) {
      best[id] = { bestMs: entry.bestMs!, moves: entry.moves!, at: entry.at! };
    }
  }
  return Object.keys(best).length ? best : undefined;
}

/** Calendar-month bounds for pre-chronicle data that stored `activeMonth: 'YYYY-MM'`. */
function monthBounds(month: string): { startDate: string; endDate: string } | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [year, monthNum] = month.split('-').map(Number);
  const last = daysInMonth(year, monthNum - 1);
  return { startDate: `${month}-01`, endDate: `${month}-${String(last).padStart(2, '0')}` };
}

function parseChronicle(raw: unknown, legacyMonth: unknown, today: string): Chronicle {
  const data = (raw ?? {}) as Partial<Chronicle>;
  if (isDateKey(data.startDate) && isDateKey(data.endDate) && data.endDate >= data.startDate) {
    const id = typeof data.id === 'number' && data.id > 0 ? data.id : 1;
    // Always recompute the expiry from the date so it matches this device's time zone.
    return { id, startDate: data.startDate, endDate: data.endDate, endsAtMs: endOfDayMs(data.endDate) };
  }
  const legacy = typeof legacyMonth === 'string' ? monthBounds(legacyMonth) : null;
  if (legacy) return { id: 1, ...legacy, endsAtMs: endOfDayMs(legacy.endDate) };
  return defaultChronicle(1, today);
}

const isCount = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** A character's `chronicleWins` field: only written once they have a win. */
const withWins = (wins: number) => (wins > 0 ? { chronicleWins: wins } : {});

/** A saved archive snapshot, if it has the expected shape. */
function parseStats(raw: unknown): ChronicleStatsSnapshot | undefined {
  const data = raw as Partial<ChronicleStatsSnapshot> | undefined;
  if (!data || typeof data !== 'object' || !Array.isArray(data.awards)) return undefined;
  const ok = CHARACTER_IDS.every((id) => {
    const player = data.players?.[id];
    return !!player && isCount(player.quests) && isCount(player.bestStreak) && isCount(player.mvpDays);
  });
  if (!ok) return undefined;
  // A gold race that isn't two lists of numbers is dropped (the rest of the stats are kept).
  const race = data.goldByDay;
  const raceOk = !race || CHARACTER_IDS.every((id) => Array.isArray(race[id]) && race[id].every((value) => typeof value === 'number'));
  if (raceOk) return data as ChronicleStatsSnapshot;
  const { goldByDay: _goldByDay, ...rest } = data as ChronicleStatsSnapshot;
  return rest;
}

function parseHistory(raw: unknown): ChronicleResult[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): ChronicleResult[] => {
    if (!entry || typeof entry !== 'object') return [];
    const item = entry as Partial<ChronicleResult> & { month?: string };
    const bounds = isDateKey(item.startDate) && isDateKey(item.endDate)
      ? { startDate: item.startDate, endDate: item.endDate }
      : typeof item.month === 'string'
        ? monthBounds(item.month)
        : null;
    if (!bounds) return [];
    return [
      {
        chronicleId: typeof item.chronicleId === 'number' ? item.chronicleId : 0,
        ...bounds,
        prizePool: item.prizePool ?? 0,
        payout: { husband: item.payout?.husband ?? 0, wife: item.payout?.wife ?? 0 },
        goldSnapshot: { husband: item.goldSnapshot?.husband ?? 0, wife: item.goldSnapshot?.wife ?? 0 },
        ...(parseStats(item.stats) ? { stats: parseStats(item.stats) } : {}),
      },
    ];
  });
}

/**
 * Fills in archive snapshots for chronicles that ended before snapshots existed, while their whole period
 * is still inside the kept quest log (so the numbers are complete). Older ones keep their payout only.
 */
function backfillStats(history: ChronicleResult[], logs: TaskLog[], today: string): ChronicleResult[] {
  const cutoff = addDays(today, -LOG_RETENTION_DAYS);
  let changed = false;
  const next = history.map((result) => {
    if (result.stats || result.startDate < cutoff) return result;
    // Those chronicles predate hearts and Streak Freezes.
    const stats = snapshotChronicle(result, logs, [], []);
    if (!stats) return result;
    changed = true;
    return { ...result, stats };
  });
  return changed ? next : history;
}

/** Replaces retired skills with their successors, keeping the higher level if both are owned. */
function migrateSkills(skills: unknown): CharacterSkill[] {
  if (!Array.isArray(skills)) return [];
  const byId = new Map<string, number>();
  for (const skill of skills as CharacterSkill[]) {
    if (!skill?.skillId) continue;
    const id = SKILL_MIGRATIONS[skill.skillId] ?? skill.skillId;
    byId.set(id, Math.max(byId.get(id) ?? 0, skill.level ?? 1));
  }
  return [...byId].map(([skillId, level]) => ({ skillId, level }));
}

/**
 * Builds a valid GameState from stored data (current shape, or the older month-based shape),
 * then (unless `advance` is false) settles any days that passed: interest and chronicle rollover.
 */
export function parseGameState(raw: unknown, today = localDateKey(), advance = true, demo = false): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<GameState> & { activeMonth?: string };
  if (!data.characters?.husband || !data.characters?.wife) return null;
  const character = (id: CharacterId): Character => {
    // `interestGold` was a short-lived separate interest balance (pre-release); interest is now plain gold.
    const { customName, ticketClaimedOn, interestOn, interestGold: _interestGold, mvpDays, refundNotice, xpDebt, chronicleWins, ...rest } = data
      .characters![id] as Character & {
      interestGold?: unknown;
    };
    // Keep only valid, non-blank custom names.
    const cleanName = typeof customName === 'string' ? normalizeCharacterName(customName) : null;
    const xp = count(rest.xp);
    return {
      ...createDefaultCharacter(id, id === 'husband' ? 'Husband' : 'Wife'),
      ...rest,
      id,
      xp,
      gold: count(rest.gold),
      skills: migrateSkills(rest.skills),
      tickets: Math.floor(count(rest.tickets)),
      goldenTickets: Math.floor(count(rest.goldenTickets)),
      // Characters from before tickets existed start counting from their current level (no back pay).
      ticketLevel: Math.floor(count(rest.ticketLevel, getLevelFromXp(xp))) || 1,
      mvpDays: Math.floor(count(mvpDays)),
      ...(cleanName ? { customName: cleanName } : {}),
      ...(isDateKey(ticketClaimedOn) ? { ticketClaimedOn } : {}),
      ...(isDateKey(interestOn) ? { interestOn } : {}),
      ...(refundNotice === true ? { refundNotice } : {}),
      ...(count(xpDebt) > 0 ? { xpDebt: count(xpDebt) } : {}),
      // Saves from before v1.9 count their wins from the kept results; no wins, no field.
      ...withWins(
        isCount(chronicleWins)
          ? Math.floor(chronicleWins as number)
          : parseHistory(data.prizeHistory).filter((result) => chronicleWinners(result).includes(id)).length,
      ),
    };
  };
  const state: GameState = {
    characters: { husband: character('husband'), wife: character('wife') },
    tasks:
      Array.isArray(data.tasks) && data.tasks.length
        ? (data.tasks as Task[]).map((task) => rebalanceTask({ ...task, group: inferTaskGroup(task) }))
        : DEFAULT_TASKS.map((task) => ({ ...task })),
    logs: Array.isArray(data.logs) ? data.logs : [],
    prizePool: typeof data.prizePool === 'number' ? data.prizePool : DEFAULT_PRIZE_POOL,
    chronicle: parseChronicle(data.chronicle, data.activeMonth, today),
    prizeHistory: backfillStats(parseHistory(data.prizeHistory), Array.isArray(data.logs) ? data.logs : [], today),
    wheel: { jackpotBonus: count(data.wheel?.jackpotBonus) },
    events: parseEvents(data.events),
    cosmetics: parseCosmetics(data.cosmetics, today, demo),
    ...(isDateKey(data.mvpSettledOn) ? { mvpSettledOn: data.mvpSettledOn } : {}),
    ...(typeof data.levelResetAt === 'number' ? { levelResetAt: data.levelResetAt } : {}),
    ...(Array.isArray(data.appliedOps) ? { appliedOps: data.appliedOps.filter((id): id is string => typeof id === 'string') } : {}),
    hearts: parseHearts(data.hearts),
    freezes: parseFreezes(data.freezes),
    ...(isDateKey(data.freezesSettledOn) ? { freezesSettledOn: data.freezesSettledOn } : {}),
    ...(typeof data.skillsRefundedIn === 'string' ? { skillsRefundedIn: data.skillsRefundedIn } : {}),
    ...parseXpRescale(data.xpRescale),
    ...(data.chooseNextStart === true ? { chooseNextStart: true } : data.chooseNextStart === false ? { chooseNextStart: false } : {}),
    ...(parseNextStart(data.nextChronicleStart) ? { nextChronicleStart: parseNextStart(data.nextChronicleStart) } : {}),
    ...(parseHeroPairs(data.heroPairs) ? { heroPairs: parseHeroPairs(data.heroPairs) } : {}),
    raids: parseRaids(data.raids, demo),
    streakShields: parsePlayerCounts(data.streakShields),
    shieldsUsed: parseShieldsUsed(data.shieldsUsed),
    wheelMisses: parsePlayerCounts(data.wheelMisses),
  };
  return advance ? advanceDays(state, today) : state;
}

const GOLD_INTEREST = SKILL_POOL.find((skill) => skill.id === 'gold-interest')!;
const HALL_OF_FAME = SKILL_POOL.find((skill) => skill.id === 'hall-of-fame')!;

/**
 * Gold Interest: at the start of each day after `interestOn`, up to `upTo`, a character with the skill
 * gains its rate of their current gold (rounded) as ordinary gold, so it counts for the payout. Each
 * payout is also logged as an `interest` event, which keeps it out of the day's MVP. A chronicle's first
 * day never pays (gold has just reset), and a day only pays if the character finished a quest on time the day
 * before (alone or "Both"; late quests don't count, since they can be logged after the day was settled). Derived
 * only from stored data, so every device computes the same result whoever opens the app first.
 */
export function applyDailyInterest(state: GameState, upTo: string): GameState {
  let changed = false;
  const characters = { ...state.characters };
  const events = [...state.events];
  const activeDays: Record<CharacterId, Set<string>> = { husband: new Set(), wife: new Set() };
  for (const log of state.logs) {
    if (log.late) continue;
    if (log.completedBy !== 'wife') activeDays.husband.add(log.date);
    if (log.completedBy !== 'husband') activeDays.wife.add(log.date);
  }
  for (const id of CHARACTER_IDS) {
    const character = characters[id];
    const level = skillLevel(character, GOLD_INTEREST.id);
    if (level === 0) continue;
    if (!character.interestOn) {
      // Interest starts the day after the skill is learned.
      characters[id] = { ...character, interestOn: upTo };
      changed = true;
      continue;
    }
    if (character.interestOn >= upTo) continue;
    const rate = skillEffectValue(GOLD_INTEREST, level);
    const cap = dailyInterestCap(level);
    let gold = character.gold;
    for (let day = addDays(character.interestOn, 1); day <= upTo; day = addDays(day, 1)) {
      // Day 1 of a chronicle never pays (gold has just reset); every later day pays at most the level's daily cap.
      if (day <= state.chronicle.startDate) continue;
      // Active days only: no on-time quest yesterday, no interest today.
      if (!activeDays[id].has(addDays(day, -1))) continue;
      const interest = Math.min(cap, Math.round(gold * rate));
      if (interest <= 0) continue;
      gold += interest;
      events.unshift({
        id: `interest-${id}-${day}`,
        type: 'interest',
        characterId: id,
        date: day,
        timestamp: parseDateKey(day).getTime(),
        gold: interest,
      });
    }
    characters[id] = { ...character, gold, interestOn: upTo };
    changed = true;
  }
  return changed ? { ...state, characters, events } : state;
}

function parseXpRescale(raw: unknown): Pick<GameState, 'xpRescale'> {
  const value = raw as Partial<XpRescale> | undefined;
  if (!value || typeof value.version !== 'string' || typeof value.at !== 'number' || !value.delta) return {};
  const delta = { husband: Number(value.delta.husband) || 0, wife: Number(value.delta.wife) || 0 };
  return { xpRescale: { version: value.version, at: value.at, delta } };
}

/**
 * The one-time move of saved XP to the v1.9 level curve (`XP_CURVE_VERSION`): each player keeps their level and the
 * share of it done, so nobody drops a level or levels up from it (XP owed after a fixed entry stays owed). The time
 * and each player's XP gain are kept (`xpRescale`) so gold races still add up. Marked done: once per household.
 * The time is just after the newest XP already saved (or now, if that's earlier): the move runs as an action is saved,
 * after that action's quest got its time, and the race must count that quest on the new curve.
 */
export function rescaleXp(state: GameState, now = Date.now()): GameState {
  if (state.xpRescale) return state;
  const times = [
    ...state.logs.map((log) => log.timestamp),
    ...state.events.filter((event) => event.type === 'xp').map((event) => event.timestamp),
  ].filter((time) => Number.isFinite(time));
  const at = times.length > 0 ? Math.min(now, Math.max(...times) + 1) : now;
  const delta: Record<CharacterId, number> = { husband: 0, wife: 0 };
  const characters = { ...state.characters };
  for (const id of CHARACTER_IDS) {
    const character = characters[id];
    const xp = convertXp(character.xp, XP_CURVE_V18, XP_CURVE);
    delta[id] = xp - character.xp;
    characters[id] = { ...character, xp };
  }
  return { ...state, characters, xpRescale: { version: XP_CURVE_VERSION, at, delta } };
}

/**
 * The one-time skill point refund of a rebalance (`SKILL_REFUND_VERSION`): every learned skill is unlearned, so its
 * points can be spent again, and the players who had skills get a notice. Gold Interest's start marker goes too,
 * so a re-learned Interest starts the next day like any new one. Marked done, so it happens once per household.
 */
export function refundSkills(state: GameState): GameState {
  if (state.skillsRefundedIn === SKILL_REFUND_VERSION) return state;
  const refund = (character: Character): Character => {
    if (character.skills.length === 0) return character;
    const { interestOn: _interestOn, ...rest } = character;
    return { ...rest, skills: [], refundNotice: true };
  };
  return {
    ...state,
    characters: { husband: refund(state.characters.husband), wife: refund(state.characters.wife) },
    skillsRefundedIn: SKILL_REFUND_VERSION,
  };
}

/** Streak Freezes a character has used in the running chronicle. */
export function freezesUsed(state: Pick<GameState, 'freezes' | 'chronicle'>, characterId: CharacterId): number {
  const { startDate, endDate } = state.chronicle;
  return state.freezes.filter((freeze) => freeze.characterId === characterId && freeze.date >= startDate && freeze.date <= endDate)
    .length;
}

/**
 * Streak Freezes: at each day's end, a player who completed nothing that day uses one of their 3 per chronicle, if
 * that keeps a streak (3+ days) from breaking; the frozen day then bridges their streaks without adding to them.
 * Quests logged late the next morning don't count as doing something that day (they keep their own streak either
 * way). Each day is settled once (`freezesSettledOn`), only inside the running chronicle; without a marker (older
 * saves) counting starts now. Derived only from stored data, so every device reaches the same result.
 */
export function settleStreakFreezes(state: GameState, upTo: string): GameState {
  if (!state.freezesSettledOn) return { ...state, freezesSettledOn: upTo };
  if (state.freezesSettledOn >= upTo) return state;
  const { startDate, endDate } = state.chronicle;
  let freezes = state.freezes;
  // Break days keep streaks going (without spending a freeze).
  const breaks = breakFreezes(state);
  for (let day = addDays(state.freezesSettledOn, 1); day <= upTo; day = addDays(day, 1)) {
    if (day < startDate || day > endDate) continue;
    for (const id of CHARACTER_IDS) {
      if (state.logs.some((log) => log.date === day && !log.late && involves(log, id))) continue;
      if (freezesUsed({ freezes, chronicle: state.chronicle }, id) >= STREAK_FREEZES_PER_CHRONICLE) continue;
      // A Streak Shield used that day already keeps its streaks (v1.11), so no Freeze is spent on them.
      if (!streakWouldBreak(buildStreakIndex(state.logs, undefined, [...freezes, ...breaks], state.shieldsUsed ?? []), id, day)) continue;
      freezes = [...freezes, { characterId: id, date: day }];
    }
  }
  return { ...state, freezes, freezesSettledOn: upTo };
}

/**
 * Settles every day up to `today`: the one-time skill refund, then MVPs, interest and Streak Freezes for days still
 * inside the chronicle, then the rollover (gold resets), then the same for the new chronicle's days (interest on zero
 * gold only moves the marker). Returns the same object when nothing was due.
 */
export function advanceDays(state: GameState, today = localDateKey()): GameState {
  const yesterday = addDays(today, -1);
  const minDay = (a: string, b: string) => (a < b ? a : b);
  // Finished days of the running chronicle: their MVPs and freezes, then interest up to today (or its last day).
  // Cosmetic trials first (put on at the start, back to the defaults after), then the finished days.
  let settled = settleMvpDays(rescaleXp(refundSkills(applyCosmeticTrials(state, today))), minDay(yesterday, state.chronicle.endDate));
  settled = applyDailyInterest(settled, minDay(today, state.chronicle.endDate));
  settled = settleStreakFreezes(settled, minDay(yesterday, state.chronicle.endDate));
  const rolled = applyChronicleRollover(settled, today);
  // A new chronicle began: count its finished days, then its interest.
  const current = rolled === settled ? settled : settleStreakFreezes(applyDailyInterest(settleMvpDays(rolled, yesterday), today), yesterday);
  // The Boss Raid last (v1.11): reward cards turned over at a new boss pay into the chronicle running now.
  return settleRaids(current, today);
}

/**
 * Hall of Fame: at each day's end the day's MVP (most quest gold) gets +1 MVP day for the chronicle, and
 * every 3rd one (`HALL_OF_FAME_EVERY`) pays the skill's Golden Tickets. Each day is settled once (`mvpSettledOn`), and only
 * days inside the running chronicle count. Without a marker (older saves) counting starts now, so nothing
 * is paid out retroactively.
 */
export function settleMvpDays(state: GameState, upTo: string): GameState {
  if (!state.mvpSettledOn) return { ...state, mvpSettledOn: upTo };
  if (state.mvpSettledOn >= upTo) return state;
  const characters = { ...state.characters };
  for (let day = addDays(state.mvpSettledOn, 1); day <= upTo; day = addDays(day, 1)) {
    if (day < state.chronicle.startDate || day > state.chronicle.endDate) continue;
    const mvp = dayMvp(state.logs, day);
    if (!mvp) continue;
    const character = characters[mvp];
    const mvpDays = character.mvpDays + 1;
    const level = skillLevel(character, HALL_OF_FAME.id);
    const bonus = mvpDays % HALL_OF_FAME_EVERY === 0 ? skillEffectValue(HALL_OF_FAME, level) : 0;
    characters[mvp] = { ...character, mvpDays, goldenTickets: character.goldenTickets + bonus };
  }
  return { ...state, characters, mvpSettledOn: upTo };
}

/**
 * Settles the chronicle once it has ended: records the payout split, resets gold (XP, levels and
 * skills persist) and starts a new one-month chronicle the next day. If the app was closed for
 * several periods, empty ones are skipped.
 */
export function applyChronicleRollover(state: GameState, today = localDateKey()): GameState {
  const current = state.chronicle;
  if (today <= current.endDate) return state;
  const goldSnapshot = { husband: state.characters.husband.gold, wife: state.characters.wife.gold };
  const result: ChronicleResult = {
    chronicleId: current.id,
    startDate: current.startDate,
    endDate: current.endDate,
    prizePool: state.prizePool,
    payout: calculatePayout(state.prizePool, goldSnapshot.husband, goldSnapshot.wife),
    goldSnapshot,
  };
  // Save the archive stats now, while this chronicle's quest log is all still there (with the gold race).
  const xpNow = { husband: effectiveXp(state.characters.husband), wife: effectiveXp(state.characters.wife) };
  // Reward card gold and XP are replayed from the boss weeks (they're never stored as events).
  const events = [...state.events, ...cardEvents(state.raids)];
  const stats = snapshotChronicle(result, state.logs, state.hearts, state.freezes, events, xpNow, state.xpRescale, state.shieldsUsed);
  if (stats) result.stats = stats;
  const winners = chronicleWinners(result);
  // The next chronicle starts the day after, or on the date a moderator picked (the days between are a break). If the
  // app wasn't opened for a while, periods nobody played in are skipped after that.
  let next = defaultChronicle(current.id + 1, pickedNextStart(state) ?? addDays(current.endDate, 1));
  while (today > next.endDate) next = defaultChronicle(next.id + 1, addDays(next.endDate, 1));
  // Gold (and interest) reset. Fortune's Favor pays its tickets at level-ups only (since v1.9).
  const fresh = (id: CharacterId) => {
    const character = state.characters[id];
    return { ...character, gold: 0, mvpDays: 0, ...withWins((character.chronicleWins ?? 0) + (winners.includes(id) ? 1 : 0)) };
  };
  return {
    ...state,
    chronicle: next,
    prizeHistory: [result, ...state.prizeHistory].slice(0, HISTORY_LIMIT),
    characters: { husband: fresh('husband'), wife: fresh('wife') },
  };
}

// ---------------------------------------------------------------------------
// Household document mapping
// ---------------------------------------------------------------------------

export type HouseholdSections = Pick<HouseholdDoc, 'settings' | 'chronicle' | 'game'>;

/** Starts a new player's character with their sign-in profile's name, unless it already has one. */
export function seedCharacterName(state: GameState, characterId: CharacterId, displayName: string | null): GameState {
  const customName = nameFromProfile(displayName);
  const character = state.characters[characterId];
  if (!customName || character.customName) return state;
  return { ...state, characters: { ...state.characters, [characterId]: { ...character, customName } } };
}

export function toHouseholdSections(state: GameState): HouseholdSections {
  return {
    settings: {
      tasks: state.tasks,
      prizePool: state.prizePool,
      ...(state.chooseNextStart !== undefined ? { chooseNextStart: state.chooseNextStart } : {}),
      ...(state.nextChronicleStart ? { nextChronicleStart: state.nextChronicleStart } : {}),
    },
    chronicle: state.chronicle,
    game: {
      characters: state.characters,
      logs: state.logs,
      prizeHistory: state.prizeHistory,
      wheel: state.wheel,
      events: state.events,
      cosmetics: state.cosmetics,
      ...(state.mvpSettledOn ? { mvpSettledOn: state.mvpSettledOn } : {}),
      ...(state.levelResetAt !== undefined ? { levelResetAt: state.levelResetAt } : {}),
      ...(state.appliedOps ? { appliedOps: state.appliedOps } : {}),
      hearts: state.hearts,
      freezes: state.freezes,
      ...(state.freezesSettledOn ? { freezesSettledOn: state.freezesSettledOn } : {}),
      ...(state.skillsRefundedIn ? { skillsRefundedIn: state.skillsRefundedIn } : {}),
      ...(state.xpRescale ? { xpRescale: state.xpRescale } : {}),
      ...(state.heroPairs ? { heroPairs: state.heroPairs } : {}),
      raids: state.raids ?? [],
      streakShields: state.streakShields ?? { husband: 0, wife: 0 },
      shieldsUsed: state.shieldsUsed ?? [],
      wheelMisses: state.wheelMisses ?? { husband: 0, wife: 0 },
    },
  };
}

/**
 * "New legend": once a player has mastered the game (level cap), both players go back to level 1 with
 * no skills to keep levels meaningful. Gold, the chronicle, quests and history are kept.
 */
export function resetLevelsAndSkills(state: GameState, now = Date.now()): GameState {
  return {
    ...state,
    characters: {
      husband: { ...withoutXpDebt(state.characters.husband), xp: 0, skills: [], ticketLevel: 1 },
      wife: { ...withoutXpDebt(state.characters.wife), xp: 0, skills: [], ticketLevel: 1 },
    },
    levelResetAt: now,
  };
}

/** A character with no XP owed (levels start again from 0 after a reset). */
function withoutXpDebt(character: Character): Character {
  const { xpDebt: _xpDebt, ...rest } = character;
  return rest;
}

export function fromHouseholdDoc(doc: Partial<HouseholdDoc>, today = localDateKey(), advance = true): GameState | null {
  return parseGameState(
    {
      ...doc.game,
      tasks: doc.settings?.tasks,
      prizePool: doc.settings?.prizePool,
      chooseNextStart: doc.settings?.chooseNextStart,
      nextChronicleStart: doc.settings?.nextChronicleStart,
      chronicle: doc.chronicle,
    },
    today,
    advance,
  );
}

/**
 * The quest list after "Reset quests to defaults": the built-in quests with their default values, followed by
 * the custom quests unless `removeCustom` is set.
 */
export function resetQuestList(tasks: Task[], removeCustom = false): Task[] {
  const defaults = DEFAULT_TASKS.map((task) => ({ ...task, names: { ...task.names } }));
  const builtIn = new Set(DEFAULT_TASKS.map((task) => task.id));
  return removeCustom ? defaults : [...defaults, ...tasks.filter((task) => !builtIn.has(task.id))];
}
