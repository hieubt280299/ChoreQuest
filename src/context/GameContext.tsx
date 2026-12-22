import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  intensityApplies,
  intensityBase,
  MAX_LEVEL,
  SKILL_POOL,
  STREAK_FREEZES_PER_CHRONICLE,
} from '../constants/gameRules';
import type {
  AvatarId,
  BossId,
  BossLevel,
  CharacterId,
  Completer,
  GameState,
  DemoStrength,
  RaidWeek,
  RewardBreakdown,
  RewardToast,
  Streak,
  Task,
  TaskCategory,
  TaskIntensity,
  TaskLog,
  ThemeId,
  WheelSpinEvent,
} from '../types';
import {
  addDays,
  computeRewardBreakdown,
  lateRewardBreakdown,
  getLevelFromXp,
  grantRewards,
  isDateKey,
  localDateKey,
  revokeRewards,
  splitFromBreakdown,
} from '../utils/calculations';
import { learnSkillOnState, upgradeSkillOnState } from '../utils/skills';
import { commitOp } from '../services/firestoreServices';
import {
  advanceDays,
  createInitialState,
  freezesUsed,
  fromHouseholdDoc,
  parseGameState,
  resetLevelsAndSkills,
  resetQuestList,
} from '../utils/gameState';
import { claimDailyTicketOnState } from '../utils/bonusXp';
import { heartSentOn, sendHeartOnState } from '../utils/hearts';
import { notifyPartnerOfBoss, notifyPartnerOfHeart } from '../utils/push';
import { bossHitFor, currentBossFight, latestBossWeek, type BossFight } from '../utils/bossRaid';
import { flipCardOnState, openGrid } from '../utils/bossCards';
import { shieldableStreaks, shieldedStreaks, shieldStreaksOnState, shieldsOwned, shieldUsedOn, streakIndexOf } from '../utils/streakShield';
import { normalizeCharacterName } from '../utils/characterName';
import type { TranslationKey } from '../utils/i18n';
import { DEFAULT_AVATAR } from '../constants/cosmetics';
import { beatDemoBoss, breakDemoChronicle, endDemoBreak, escapeDemoBoss, finishDemoChronicle, giveDemoShield, setDemoStrength, setDemoUnlock, skipDemoNight, tryDemoBoss } from '../utils/demoChronicle';
import { moveBreakStartOnState, onBreak, setEndDateOnState, setNextStartOnState } from '../utils/chronicleBreak';
import { saveHeroPairsOnState } from '../utils/heroPairs';
import { avatarAvailable } from '../utils/trials';
import { luckyBase, luckyQuestId } from '../utils/lucky';
import { currentStreak, streakIfCompletedOn, type StreakIndex } from '../utils/streaks';
import { claimRewardOnState, rewardOffer, type RewardOffer } from '../utils/chronicleRewards';
import { trackSave } from '../utils/savesInFlight';
import { applyOp, replayOps, type GameOp, type OpResult } from '../utils/transactionUtils';
import { isFreshSpin, pickWheelPrize, secureRandom, spinOnState, spinRevealDelay, wheelMissesOf, withoutSpins } from '../utils/wheel';
import { useAuth } from './AuthContext';
import { useHousehold } from './HouseholdContext';
import { CHARACTER_IDS, recipientsOf, spouseOf } from '../constants/characters';
import { writeStorage } from '../utils/storage';

const DEMO_STORAGE_KEY = 'chorequest.game.v2';
const LEGACY_DEMO_STORAGE_KEY = 'chorequest.game.v1';

function readDemoState(): GameState | null {
  for (const key of [DEMO_STORAGE_KEY, LEGACY_DEMO_STORAGE_KEY]) {
    try {
      const parsed = parseGameState(JSON.parse(localStorage.getItem(key) ?? 'null'), undefined, true, true);
      if (parsed) return parsed;
    } catch {
      // Unreadable storage: fall through to a fresh game.
    }
  }
  return null;
}

export type ActionResult = { ok: true } | { ok: false; error: TranslationKey };
const OK: ActionResult = { ok: true };
const fail = (error: TranslationKey): ActionResult => ({ ok: false, error });
const done = (result: OpResult): ActionResult => (result.ok ? OK : fail(result.error));

/** Short unique id for an op (idempotency key), e.g. "lq3x9k2-8f3a1c". */
const newOpId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Upkeep op: settles days that passed (interest, chronicle rollover) and nothing else. */
const SETTLE_DAYS: GameOp = { update: (current) => current };

/** A spin's outcome; `jackpotBefore` is the pot as it stood when the wheel started turning. */
export type SpinResult = { ok: true; spin: WheelSpinEvent; jackpotBefore: number } | { ok: false; error: TranslationKey };

interface GameContextValue {
  /**
   * The game as this screen shows it: the saved state, minus a spouse's spin whose wheel is still turning on their
   * screen (it shows once it stops, so nothing here gives the result away first).
   */
  state: GameState;
  loading: boolean;
  today: string;
  reward: RewardToast | null;
  clearReward: () => void;
  /** The character this player controls: their own in a household, switchable in the demo. */
  activeCharacter: CharacterId;
  setActiveCharacter: (characterId: CharacterId) => void;
  canSwitchCharacter: boolean;
  /** Whether game actions (quests, skills) may be taken for this character. */
  canActAs: (characterId: CharacterId) => boolean;
  /** Household is active (both partners joined), or demo. */
  canPlay: boolean;
  /** Moderator (or demo): may change quests, prize pool and the chronicle end date. */
  canEditSettings: boolean;
  /** "Who did it?" options this player may choose when completing a quest. */
  completerOptions: Completer[];
  canManageLog: (log: TaskLog) => boolean;
  /** A player may rename only their own character (any in the demo). */
  canRename: (characterId: CharacterId) => boolean;
  /** Set (or clear, with a blank name) a character's display name. */
  setCharacterName: (characterId: CharacterId, name: string) => ActionResult;
  /** The cosmetic unlocks this character may still claim for the previous chronicle, if any. */
  pendingReward: (characterId: CharacterId) => RewardOffer | null;
  /** Claim a chronicle reward: an avatar of your own (both players) or a theme (the winner). */
  /** Claims a chronicle reward: an avatar, a theme, or (winners) Golden Tickets instead of a theme. */
  claimReward: (characterId: CharacterId, kind: 'theme' | 'avatar' | 'tickets', item?: ThemeId | AvatarId) => ActionResult;
  /** Switch your character's avatar to one the household has unlocked, or one free in a trial (shared with your spouse). */
  setAvatar: (characterId: CharacterId, avatar: AvatarId) => ActionResult;
  /**
   * Log a quest for today, or (`late`) for yesterday through "Yesterday's quests". `intensity` is the effort
   * picked for an intensity-enabled Moderate quest (Normal otherwise).
   */
  completeTask: (taskId: string, completer: Completer, options?: { late?: boolean; intensity?: TaskIntensity }) => ActionResult;
  /**
   * "Yesterday's quests" is open: before noon, nothing logged yet today, and today isn't the first day of a
   * chronicle (yesterday then belongs to a settled one). `now` is passed so callers can re-check each minute.
   */
  yesterdayOpen: (now?: Date) => boolean;
  /** Enabled quests nobody logged yesterday. */
  yesterdayQuests: () => Task[];
  /** Claim the free wheel ticket (once per local day, own character only). */
  claimDailyTicket: (characterId: CharacterId) => ActionResult;
  /**
   * Spend a ticket on the Wheel of Fortune. Resolves once the spin is saved (online: in a transaction on the
   * latest household data, so the prize and jackpot are the server's), so the wheel can stay locked till then.
   */
  spinWheel: (characterId: CharacterId, spinMs?: number) => Promise<SpinResult>;
  /**
   * The player's own wheel has stopped: show what the spin won. Until then its gold, a Golden Ticket miss's Normal
   * Ticket back, the jackpot and its log entry stay hidden (the ticket it used is gone at once).
   */
  revealSpin: (spinId: string) => void;
  /** Send the partner a heart from this character (once per local day); it gives them a Normal Ticket. */
  sendHeart: (from: CharacterId) => ActionResult;
  /** Whether this character has sent their heart today. */
  heartSentToday: (from: CharacterId) => boolean;
  /** Streak Freezes this character has left in the running chronicle. */
  freezesLeft: (characterId: CharacterId) => number;
  /** The player has read the notice that a rebalance refunded their skill points. */
  dismissRefundNotice: (characterId: CharacterId) => void;
  undoLog: (logId: string) => ActionResult;
  reassignLog: (logId: string, completer: Completer) => ActionResult;
  upsertTask: (task: Task) => ActionResult;
  removeTask: (taskId: string) => ActionResult;
  /**
   * Moderator: put the built-in quests back to their default values (logs and streaks keep matching ids).
   * Custom quests are kept unless `removeCustom` is set.
   */
  resetTasksToDefaults: (options?: { removeCustom?: boolean }) => ActionResult;
  /** A player has reached the level cap, so levels and skills may be reset ("new legend"). */
  levelResetUnlocked: boolean;
  /** Moderator: reset both players to level 1 with no skills; gold and chronicle are kept. */
  resetLevels: () => ActionResult;
  setPrizePool: (amount: number) => ActionResult;
  setChronicleEndDate: (date: string) => ActionResult;
  /** Demo only: fill the last month with sample quests and end the chronicle, to try its results. */
  finishDemoChronicle: () => ActionResult;
  /** Demo only: end the chronicle with a short break before the next one, to try the break. */
  startDemoBreak: () => ActionResult;
  /** Demo only: end the break now (the upcoming chronicle starts today), to check the way back. */
  endDemoBreak: () => ActionResult;
  /** The game is on a break between chronicles today (quests and the wheel wait, gold and XP stand still). */
  onBreak: boolean;
  /** Moderator: the option to choose the next chronicle's start date, and that date. */
  setNextChronicleStart: (enabled: boolean, date?: string) => ActionResult;
  /** Moderator, during a break: move the upcoming chronicle's start date. */
  moveBreakStart: (date: string) => ActionResult;
  /** Saves a finished Hero Pairs as this player's best, if it beats it. */
  saveHeroPairs: (ms: number, moves: number) => ActionResult;
  /** This week's boss and its fight so far (null in a quiet week or a week with no boss). */
  bossNow: { raid: RaidWeek; fight: BossFight } | null;
  /** The reward card grid that's open (a beaten boss, until the next one arrives). */
  rewardGrid: RaidWeek | null;
  /** Flip card `index` of the open grid for this player (a level-up it pays shows like any other). */
  flipCard: (index: number) => ActionResult;
  /** Streak Shields this character owns, whether one was used today, and the streaks one would keep now. */
  shieldsOwned: (characterId: CharacterId) => number;
  shieldUsedToday: (characterId: CharacterId) => boolean;
  shieldableStreaks: (characterId: CharacterId) => { taskId: string; days: number }[];
  /** The streaks today's shield is keeping: this character's 3+ day streaks not done yet today, once it's up. */
  shieldedStreaks: (characterId: CharacterId) => { taskId: string; days: number }[];
  /** Use one of this character's Streak Shields today (after the player confirmed). */
  activateStreakShield: (characterId: CharacterId) => ActionResult;
  /** Demo only: fill this week with sample quests until the boss falls, to try the reward cards. */
  beatDemoBoss: () => ActionResult;
  /** Demo only: this week's boss escapes (shown as last week's), so this week is the quiet week after an escape. */
  escapeDemoBoss: () => ActionResult;
  /** Demo only: this week gets this boss at this level, at full HP ("Try a boss"). */
  tryDemoBoss: (boss: BossId, level: BossLevel) => ActionResult;
  /** Demo only: a Streak Shield for the player you're playing as, and a 3-day streak if none needs a shield yet. */
  getDemoShield: () => ActionResult;
  /** Demo only: every theme and avatar can be worn, or back to what was unlocked. `theme`: the one worn now. */
  setDemoUnlock: (on: boolean, theme: ThemeId) => ActionResult;
  /** Demo only: set this week's boss's strength by hand, from now on (frost, shield side, twins, totems, guards). */
  setDemoStrength: (strength: Omit<DemoStrength, 'at' | 'date'>) => ActionResult;
  /** Demo only: this week's boss goes through a night now (heals, frost, shield, totems, guards); the date stays. */
  skipDemoNight: () => ActionResult;
  unlockSkill: (characterId: CharacterId, skillId: string) => ActionResult;
  upgradeSkill: (characterId: CharacterId, skillId: string) => ActionResult;
  isTaskDoneToday: (taskId: string) => boolean;
  getTodayLog: (taskId: string) => TaskLog | undefined;
  /** Today's Lucky Quest (double gold when done on time), the same for both players; null with no quests. */
  luckyTaskId: string | null;
  /** A character's live streak on a quest. */
  getStreak: (taskId: string, characterId: CharacterId) => Streak;
  /** Exact reward breakdown completing a quest today would give, per character (null = not a recipient). */
  previewReward: (
    taskId: string,
    completer: Completer,
    options?: { late?: boolean; intensity?: TaskIntensity },
  ) => Record<CharacterId, RewardBreakdown | null> | null;
  /** Why the last action couldn't be saved (e.g. the other player just did the same quest), until dismissed. */
  syncError: TranslationKey | null;
  clearSyncError: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

/** Whether the newest boss was beaten in `after` but not yet in `before` (to tell the partner once). */
function newlyWon(before: GameState, after: GameState): boolean {
  const won = latestBossWeek(after.raids);
  if (won?.result?.outcome !== 'won') return false;
  const earlier = before.raids?.find((raid) => raid.week === won.week);
  return earlier?.result?.outcome !== 'won';
}

/** Each recipient's spouse's current streak on `taskId` as of `date` (Tag Team). */
function partnerStreaks(index: StreakIndex, taskId: string, completer: Completer, date: string) {
  const recipients = recipientsOf(completer);
  const days: Partial<Record<CharacterId, number>> = {};
  for (const id of recipients) days[id] = currentStreak(index, taskId, spouseOf(id), date).days;
  return days;
}

/** Streak day each recipient would reach by completing `taskId` on `date`. */
function recipientStreaks(index: StreakIndex, taskId: string, completer: Completer, date: string) {
  const recipients = recipientsOf(completer);
  const days: Partial<Record<CharacterId, number>> = {};
  for (const id of recipients) days[id] = streakIfCompletedOn(index, taskId, id, date);
  return days;
}

/** Streak fields stored on a log: only recipients that reached a streak. */
function streakFields(breakdown: Record<CharacterId, RewardBreakdown | null>) {
  const streakDays: Partial<Record<CharacterId, number>> = {};
  const streakGold: Partial<Record<CharacterId, number>> = {};
  for (const id of CHARACTER_IDS) {
    const part = breakdown[id];
    if (part) {
      streakDays[id] = part.streakDays;
      streakGold[id] = part.streakGold;
    }
  }
  return { streakDays, streakGold };
}

/** The spouse whose streak a solo completion keeps going (Tag Team), as stored on its log. */
function coverField(breakdown: Record<CharacterId, RewardBreakdown | null>, completer: Completer) {
  const coveredFor = completer === 'both' ? undefined : breakdown[completer]?.coveredFor;
  return coveredFor ? { coveredFor } : {};
}

export function GameProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status, household, householdRef, me, isModerator, isActive } = useHousehold();
  const demo = status === 'demo';

  const [state, setState] = useState<GameState>(() => createInitialState());
  const stateRef = useRef(state);
  const [loading, setLoading] = useState(true);
  const [reward, setReward] = useState<RewardToast | null>(null);
  const [today, setToday] = useState(localDateKey);
  const [demoCharacter, setDemoCharacter] = useState<CharacterId>('husband');
  const [syncError, setSyncError] = useState<TranslationKey | null>(null);
  // Household sync: the last state the server sent, the player's actions it hasn't confirmed yet (replayed on
  // top of every snapshot, so the screen never jumps back), and the queue that saves them one at a time.
  const serverRef = useRef<GameState | null>(null);
  const pendingRef = useRef<GameOp[]>([]);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());

  const replaceState = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  /** Saves an op to the household document (see `commitOp`); on failure the screen goes back to the server state. */
  const save = useCallback(
    (op: GameOp, date: string): Promise<OpResult> => {
      if (!householdRef) return Promise.resolve({ ok: false, error: 'sync.error.saveFailed' });
      pendingRef.current = [...pendingRef.current, op];
      // Tracked so an app update waits for it before reloading (utils/appUpdate.ts).
      const saved = trackSave(queueRef.current
        .then(() => commitOp(householdRef, op, date, () => serverRef.current))
        .catch((): OpResult => ({ ok: false, error: 'sync.error.saveFailed' }))
        .then((result) => {
          pendingRef.current = pendingRef.current.filter((item) => item !== op);
          if (!result.ok) {
            // Only player actions (ops with an id) explain themselves; background upkeep fails quietly.
            if (op.id) setSyncError(result.error);
            if (serverRef.current) replaceState(replayOps(serverRef.current, pendingRef.current, localDateKey()));
          }
          return result;
        }));
      queueRef.current = saved;
      return saved;
    },
    [householdRef, replaceState],
  );

  // Load from local demo storage, or follow the live household document.
  useEffect(() => {
    if (status === 'demo') {
      serverRef.current = null;
      replaceState(readDemoState() ?? createInitialState());
      setLoading(false);
      return;
    }
    if (status !== 'ready' || !household) {
      setLoading(true);
      return;
    }
    const date = localDateKey();
    const stored = fromHouseholdDoc(household.data, date, false);
    serverRef.current = stored;
    replaceState(stored ? replayOps(stored, pendingRef.current, date) : createInitialState());
    setLoading(false);
    // Store days settled while nobody had the app open (interest, chronicle rollover); server data only, never
    // stale cache. It's a transaction like any action, so when both devices try, the second finds nothing to do.
    if (!household.fromCache && stored && advanceDays(stored, date) !== stored) {
      // A boss beaten by a quest a phone still on v1.10 saved is recorded here; this phone then tells the partner.
      void save(SETTLE_DAYS, date).then((final) => {
        if (final.ok && newlyWon(stored, final.state)) void notifyPartnerOfBoss();
      });
    }
  }, [status, household, replaceState, save]);

  /**
   * Applies an op on top of the latest state right away (optimistic UI: buttons reflect it at once, so a second
   * tap can't repeat it) and saves it: transactionally in a household, to local storage in the demo.
   * `saved` resolves with the state the server ended up with (or the reason it was rejected).
   */
  const commit = useCallback(
    (op: GameOp): { result: OpResult; saved: Promise<OpResult> } => {
      const date = localDateKey();
      const result = applyOp(stateRef.current, op, date);
      if (!result.ok) return { result, saved: Promise.resolve(result) };
      replaceState(result.state);
      if (status === 'demo') {
        // Storage can be unavailable (private mode, quota); the in-memory game keeps working.
        writeStorage(DEMO_STORAGE_KEY, JSON.stringify(result.state));
        return { result, saved: Promise.resolve(result) };
      }
      return { result, saved: save(op, date) };
    },
    [status, replaceState, save],
  );

  // Tick every minute so the daily quest reset and the chronicle rollover happen while the app stays open.
  useEffect(() => {
    const id = window.setInterval(() => setToday(localDateKey()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // A new day: pay interest and roll the chronicle over if it ended.
  useEffect(() => {
    if (!loading && advanceDays(stateRef.current, today) !== stateRef.current) commit(SETTLE_DAYS);
  }, [commit, loading, today]);

  const myCharacter: CharacterId = demo ? demoCharacter : (me?.characterId ?? 'husband');
  const canPlay = demo || isActive;
  const canEditSettings = demo || isModerator;
  const canActAs = useCallback(
    (characterId: CharacterId) => demo || (isActive && me?.characterId === characterId),
    [demo, isActive, me?.characterId],
  );

  const canRename = useCallback(
    (characterId: CharacterId) => demo || me?.characterId === characterId,
    [demo, me?.characterId],
  );

  const setCharacterName = useCallback(
    (characterId: CharacterId, name: string): ActionResult => {
      if (!canRename(characterId)) return fail('household.error.ownCharacter');
      const clean = normalizeCharacterName(name);
      if (clean === null) return fail('character.nameInvalid');
      return done(
        commit({
          id: newOpId(),
          update: (current) => {
            const { customName: _previous, ...rest } = current.characters[characterId];
            return { ...current, characters: { ...current.characters, [characterId]: clean ? { ...rest, customName: clean } : rest } };
          },
        }).result,
      );
    },
    [canRename, commit],
  );

  const pendingReward = useCallback(
    (characterId: CharacterId) => rewardOffer(stateRef.current, characterId),
    // Re-evaluated whenever the state changes (it reads the ref).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  );

  const claimReward = useCallback(
    (characterId: CharacterId, kind: 'theme' | 'avatar' | 'tickets', item?: ThemeId | AvatarId): ActionResult => {
      if (!canRename(characterId)) return fail('household.error.ownCharacter');
      return done(commit({ id: newOpId(), update: (current) => claimRewardOnState(current, characterId, kind, item) }).result);
    },
    [canRename, commit],
  );

  const setAvatar = useCallback(
    (characterId: CharacterId, avatar: AvatarId): ActionResult => {
      if (!canRename(characterId)) return fail('household.error.ownCharacter');
      const date = localDateKey();
      return done(
        commit({
          id: newOpId(),
          update: (current) => {
            if (!avatarAvailable(current.cosmetics, characterId, avatar, date)) return 'cosmetics.error.locked';
            return { ...current, cosmetics: { ...current.cosmetics, activeAvatar: { ...current.cosmetics.activeAvatar, [characterId]: avatar } } };
          },
        }).result,
      );
    },
    [canRename, commit],
  );

  const yesterdayOpen = useCallback((now: Date = new Date()) => {
    const current = stateRef.current;
    const todayKey = localDateKey(now);
    // Yesterday must belong to the running chronicle: not on its first day (yesterday was settled with the last one),
    // nor during a break (or on the day after one).
    return now.getHours() < 12 && addDays(todayKey, -1) >= current.chronicle.startDate && !current.logs.some((log) => log.date === todayKey);
  }, []);

  /**
   * Either player may fix (undo or re-assign) any entry, whoever did or logged it (v1.9): today's entries, and late
   * entries ("Yesterday's quests") while the late window is open. Yesterday's on-time entries stay locked.
   */
  const canManageLog = useCallback(
    (log: TaskLog) => {
      // Gold of finished chronicles is already settled, so only current-chronicle logs can change; and XP
      // from before a level reset is gone, so those entries can't be undone either.
      if (log.date < stateRef.current.chronicle.startDate || !canPlay) return false;
      if (stateRef.current.levelResetAt !== undefined && log.timestamp < stateRef.current.levelResetAt) return false;
      const todayKey = localDateKey();
      if (log.late) return log.date === addDays(todayKey, -1) && yesterdayOpen();
      return log.date === todayKey;
    },
    [canPlay, yesterdayOpen],
  );

  const yesterdayQuests = useCallback(() => {
    const current = stateRef.current;
    const yesterday = addDays(localDateKey(), -1);
    return current.tasks.filter((task) => task.enabled && !current.logs.some((log) => log.taskId === task.id && log.date === yesterday));
  }, []);

  const completeTask = useCallback(
    (taskId: string, completer: Completer, options?: { late?: boolean; intensity?: TaskIntensity }): ActionResult => {
      if (!canPlay) return fail('household.error.inactive');
      const late = !!options?.late;
      if (late && !yesterdayOpen()) return fail('tasks.error.yesterdayClosed');
      // Late quests are logged on yesterday's date, which also keeps their streaks going.
      const date = late ? addDays(localDateKey(), -1) : localDateKey();
      const now = Date.now();
      const loggedBy = demo ? undefined : user?.uid;
      // What the latest run of the op produced, for the "Quest complete!" card.
      const outcome: { task?: Task; log?: TaskLog; levelUps?: ReturnType<typeof grantRewards>['levelUps'] } = {};
      const stateBefore = stateRef.current;
      const { result, saved } = commit({
        id: newOpId(),
        update: (current) => {
          if (onBreak(current, date)) return 'break.error.closed';
          const task = current.tasks.find((item) => item.id === taskId && item.enabled);
          if (!task) return 'tasks.error.missing';
          // Also catches the other player logging the same quest a moment earlier.
          if (current.logs.some((log) => log.taskId === taskId && log.date === date)) return 'tasks.alreadyDone';
          // Effort (intensity-enabled Moderate quests) scales the base first; skills and streaks build on it.
          const intensity = intensityApplies(task) ? (options?.intensity ?? 'normal') : 'normal';
          // The day's Lucky Quest doubles the (effort-scaled) base gold; late quests are never lucky.
          const lucky = !late && luckyQuestId(current.tasks, date, current.logs) === task.id;
          const base = luckyBase(intensityBase(task, intensity), lucky);
          const index = streakIndexOf(current);
          const full = computeRewardBreakdown(
            base,
            completer,
            current.characters,
            SKILL_POOL,
            recipientStreaks(index, taskId, completer, date),
            partnerStreaks(index, taskId, completer, date),
            date,
          );
          const breakdown = late ? lateRewardBreakdown(full) : full;
          const split = splitFromBreakdown(breakdown);
          const { characters, levelUps } = grantRewards(current.characters, split);
          const log: TaskLog = {
            id: `${taskId}-${date}-${now}`,
            taskId,
            date,
            completedBy: completer,
            xpAwarded: { husband: split.husband.xp, wife: split.wife.xp },
            goldAwarded: { husband: split.husband.gold, wife: split.wife.gold },
            timestamp: now,
            loggedBy,
            baseXp: base.xp,
            baseGold: base.gold,
            category: task.category,
            group: task.group,
            ...streakFields(breakdown),
            ...coverField(breakdown, completer),
            ...(late ? { late: true } : {}),
            ...(intensity !== 'normal' ? { intensity } : {}),
            ...(lucky ? { lucky: true } : {}),
          };
          Object.assign(outcome, { task, log, levelUps });
          return { ...current, characters, logs: [log, ...current.logs] };
        },
      });
      if (!result.ok) return fail(result.error);
      const { task, log, levelUps } = outcome;
      if (task && log) {
        const hit = late ? null : bossHitFor(result.state, log, localDateKey());
        setReward({
          id: log.id,
          title: task.nameKey,
          names: task.names,
          xp: log.xpAwarded,
          gold: log.goldAwarded,
          streakDays: log.streakDays,
          streakGold: log.streakGold,
          levelUps: levelUps ?? [],
          ...(hit ? { bossHit: hit } : {}),
        });
        // This quest beat the boss: once it's saved, the partner hears about it (households only).
        if (!demo && newlyWon(stateBefore, result.state)) {
          void saved.then((final) => {
            if (final.ok) void notifyPartnerOfBoss();
          });
        }
      }
      return OK;
    },
    [canPlay, commit, demo, user?.uid, yesterdayOpen],
  );

  const claimDailyTicket = useCallback(
    (characterId: CharacterId): ActionResult => {
      if (!canActAs(characterId)) return fail('household.error.ownCharacter');
      const date = localDateKey();
      const now = Date.now();
      return done(commit({ id: newOpId(), update: (current) => claimDailyTicketOnState(current, characterId, date, now) }).result);
    },
    [canActAs, commit],
  );

  // The player's own spins whose wheel is still turning (spin id -> when to show it anyway, should the wheel never say it
  // stopped): their outcome stays hidden so the gold and ticket counts can't give the result away (`withoutSpins`).
  const [turningSpins, setTurningSpins] = useState<Record<string, number>>({});
  const revealSpin = useCallback((spinId: string) => {
    setTurningSpins((current) => {
      if (!(spinId in current)) return current;
      const { [spinId]: _shown, ...rest } = current;
      return rest;
    });
  }, []);

  const spinWheel = useCallback(
    async (characterId: CharacterId, spinMs?: number): Promise<SpinResult> => {
      if (!canActAs(characterId)) return { ok: false, error: 'household.error.ownCharacter' };
      // The roll is drawn once; the prize it lands on (the player's own chances, from their misses since the last jackpot)
      // and the gold it pays (jackpot, Fortune's Favor) come from the state it's saved on.
      const roll = secureRandom();
      const now = Date.now();
      const date = localDateKey();
      const spinId = `spin-${characterId}-${now}`;
      const seen: { jackpotBefore?: number } = {};
      // Hidden from the start, in the same render as the save: the wheel turns only once it's stored.
      setTurningSpins((current) => ({ ...current, [spinId]: Number.POSITIVE_INFINITY }));
      const { result, saved } = commit({
        id: newOpId(),
        update: (current) => {
          if (onBreak(current, date)) return 'break.error.closed';
          // Golden Tickets go first (2x gold; a miss refunds a Normal Ticket), see `spinOnState`.
          // `spinMs` (how long this wheel turns) tells the spouse's screen when to show the result.
          const prize = pickWheelPrize(roll, wheelMissesOf(current, characterId));
          const outcome = spinOnState(current, characterId, prize, { id: spinId, date, timestamp: now, ...(spinMs ? { spinMs } : {}) });
          if (!outcome) return 'wheel.error.noTickets';
          seen.jackpotBefore = current.wheel.jackpotBonus;
          return outcome.state;
        },
      });
      if (!result.ok) {
        revealSpin(spinId);
        return { ok: false, error: result.error };
      }
      // The wheel turns only once the spin is stored, and shows what the server recorded.
      const final = await saved;
      const spin = final.ok ? final.state.events.find((event): event is WheelSpinEvent => event.type === 'spin' && event.id === spinId) : undefined;
      if (!final.ok || !spin) {
        revealSpin(spinId);
        return { ok: false, error: final.ok ? 'sync.error.saveFailed' : final.error };
      }
      // The wheel shows it when it stops (`revealSpin`); in case it never does, it shows once it would have stopped.
      setTurningSpins((current) => (spinId in current ? { ...current, [spinId]: Date.now() + spinRevealDelay({ spinMs }) } : current));
      return { ok: true, spin, jackpotBefore: seen.jackpotBefore ?? 0 };
    },
    [canActAs, commit, revealSpin],
  );

  const sendHeart = useCallback(
    (from: CharacterId): ActionResult => {
      if (!canPlay) return fail('household.error.inactive');
      if (!canActAs(from)) return fail('household.error.ownCharacter');
      const date = localDateKey();
      const now = Date.now();
      const { result, saved } = commit({ id: newOpId(), update: (current) => sendHeartOnState(current, from, date, now) });
      if (!result.ok) return fail(result.error);
      // A push notification reaches the partner even with the app closed (households only, once it's saved).
      if (!demo) {
        void saved.then((final) => {
          if (final.ok) void notifyPartnerOfHeart();
        });
      }
      return OK;
    },
    [canActAs, canPlay, commit, demo],
  );

  const dismissRefundNotice = useCallback(
    (characterId: CharacterId) => {
      if (!canActAs(characterId) || !stateRef.current.characters[characterId].refundNotice) return;
      commit({
        id: newOpId(),
        update: (current) => {
          const { refundNotice: _seen, ...character } = current.characters[characterId];
          return { ...current, characters: { ...current.characters, [characterId]: character } };
        },
      });
    },
    [canActAs, commit],
  );

  const undoLog = useCallback(
    (logId: string): ActionResult => {
      const log = stateRef.current.logs.find((item) => item.id === logId);
      if (!log) return fail('tasks.error.missing');
      if (!canManageLog(log)) return fail('household.error.notAllowed');
      return done(
        commit({
          id: newOpId(),
          update: (current) => {
            const entry = current.logs.find((item) => item.id === logId);
            if (!entry) return 'tasks.error.missing';
            const characters = revokeRewards(current.characters, entry.xpAwarded, entry.goldAwarded);
            return { ...current, characters, logs: current.logs.filter((item) => item.id !== logId) };
          },
        }).result,
      );
    },
    [canManageLog, commit],
  );

  const reassignLog = useCallback(
    (logId: string, completer: Completer): ActionResult => {
      const log = stateRef.current.logs.find((item) => item.id === logId);
      if (!log) return fail('tasks.error.missing');
      if (!canManageLog(log)) return fail('household.error.notAllowed');
      if (log.completedBy === completer) return OK;
      const outcome: { task?: Task; updated?: TaskLog; levelUps?: ReturnType<typeof grantRewards>['levelUps'] } = {};
      const { result } = commit({
        id: newOpId(),
        update: (current) => {
          const entry = current.logs.find((item) => item.id === logId);
          if (!entry) return 'tasks.error.missing';
          if (entry.completedBy === completer) return current;
          const task = current.tasks.find((item) => item.id === entry.taskId);
          const xp = entry.baseXp ?? task?.xp;
          const gold = entry.baseGold ?? task?.gold;
          const category = entry.category ?? task?.category;
          const group = entry.group ?? task?.group;
          if (xp === undefined || gold === undefined || !category || !group) return 'tasks.error.missing';

          const revoked = revokeRewards(current.characters, entry.xpAwarded, entry.goldAwarded);
          // Streaks as of that entry's day, not counting the entry itself. Later entries keep the bonus they earned.
          const index = streakIndexOf(current, entry.id);
          const full = computeRewardBreakdown(
            { xp, gold, category, group },
            completer,
            revoked,
            SKILL_POOL,
            recipientStreaks(index, entry.taskId, completer, entry.date),
            partnerStreaks(index, entry.taskId, completer, entry.date),
            entry.date,
          );
          // A late entry keeps the late rules when re-assigned.
          const breakdown = entry.late ? lateRewardBreakdown(full) : full;
          const split = splitFromBreakdown(breakdown);
          const { characters, levelUps } = grantRewards(revoked, split);
          const { coveredFor: _coveredFor, ...unchanged } = entry;
          const updated: TaskLog = {
            ...unchanged,
            completedBy: completer,
            xpAwarded: { husband: split.husband.xp, wife: split.wife.xp },
            goldAwarded: { husband: split.husband.gold, wife: split.wife.gold },
            ...streakFields(breakdown),
            ...coverField(breakdown, completer),
          };
          Object.assign(outcome, { task, updated, levelUps });
          return { ...current, characters, logs: current.logs.map((item) => (item.id === logId ? updated : item)) };
        },
      });
      if (!result.ok) return fail(result.error);
      // Celebrate any level-up the re-assignment caused.
      const { task, updated, levelUps } = outcome;
      if (updated && levelUps && levelUps.length > 0) {
        setReward({
          id: `${log.id}-reassign-${Date.now()}`,
          title: task?.nameKey ?? log.taskId,
          names: task?.names,
          xp: updated.xpAwarded,
          gold: updated.goldAwarded,
          streakDays: updated.streakDays,
          streakGold: updated.streakGold,
          levelUps,
        });
      }
      return OK;
    },
    [canManageLog, commit],
  );

  const withSettings = useCallback(
    (change: (current: GameState) => GameState | ActionResult): ActionResult => {
      if (!canEditSettings) return fail('household.error.moderatorOnly');
      return done(
        commit({
          id: newOpId(),
          update: (current) => {
            const next = change(current);
            if (!('ok' in next)) return next;
            return next.ok ? current : next.error;
          },
        }).result,
      );
    },
    [canEditSettings, commit],
  );

  const changeSkill = useCallback(
    (characterId: CharacterId, change: (current: GameState) => GameState | null): ActionResult => {
      if (!canActAs(characterId)) return fail('household.error.ownCharacter');
      return done(commit({ id: newOpId(), update: (current) => change(current) ?? 'skills.noPoints' }).result);
    },
    [canActAs, commit],
  );

  const clearSyncError = useCallback(() => setSyncError(null), []);

  // A spouse's spin stays hidden here while their wheel is still turning (spin id -> when to show it), so the jackpot,
  // their gold and the day log can't spoil the result before they see it themselves (`withoutSpins`). Only spins that
  // arrive while the app is open, and are recent, are held; the demo shares one screen, so nothing is held there.
  const [heldSpins, setHeldSpins] = useState<Record<string, number>>({});
  const seenSpins = useRef<Set<string> | null>(null);
  const householdId = household?.id ?? null;
  useEffect(() => {
    seenSpins.current = null;
    setHeldSpins({});
    setTurningSpins({});
  }, [householdId, demo]);
  useEffect(() => {
    if (demo || loading) return;
    const spins = state.events.filter((event): event is WheelSpinEvent => event.type === 'spin');
    if (!seenSpins.current) {
      // Spins already there when the app opens aren't news.
      seenSpins.current = new Set(spins.map((spin) => spin.id));
      return;
    }
    const now = Date.now();
    const arrived: Record<string, number> = {};
    for (const spin of spins) {
      if (seenSpins.current.has(spin.id)) continue;
      seenSpins.current.add(spin.id);
      if (spin.characterId !== myCharacter && isFreshSpin(spin, now)) arrived[spin.id] = now + spinRevealDelay(spin);
    }
    // Forget spins that left the log (it keeps 120 days), so the set never outgrows it while the app stays open. A spin
    // that came back later couldn't be held anyway: only fresh spins are (`isFreshSpin`).
    if (seenSpins.current.size > spins.length) {
      const live = new Set(spins.map((spin) => spin.id));
      for (const id of seenSpins.current) if (!live.has(id)) seenSpins.current.delete(id);
    }
    if (Object.keys(arrived).length > 0) setHeldSpins((current) => ({ ...current, ...arrived }));
  }, [state.events, demo, loading, myCharacter]);
  useEffect(() => {
    const times = Object.values(heldSpins);
    if (times.length === 0) return;
    const id = window.setTimeout(
      () => {
        const now = Date.now();
        setHeldSpins((current) => Object.fromEntries(Object.entries(current).filter(([, revealAt]) => revealAt > now)));
      },
      Math.max(0, Math.min(...times) - Date.now()) + 20,
    );
    return () => window.clearTimeout(id);
  }, [heldSpins]);
  useEffect(() => {
    const times = Object.values(turningSpins).filter(Number.isFinite);
    if (times.length === 0) return;
    const id = window.setTimeout(
      () => {
        const now = Date.now();
        setTurningSpins((current) => Object.fromEntries(Object.entries(current).filter(([, revealAt]) => revealAt > now)));
      },
      Math.max(0, Math.min(...times) - Date.now()) + 20,
    );
    return () => window.clearTimeout(id);
  }, [turningSpins]);
  const shownState = useMemo(
    () => withoutSpins(withoutSpins(state, Object.keys(heldSpins)), Object.keys(turningSpins), { keepSpentTicket: true }),
    [state, heldSpins, turningSpins],
  );

  const streakIndex = useMemo(
    () => streakIndexOf(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.logs, state.freezes, state.chronicle, state.prizeHistory, state.shieldsUsed],
  );
  const bossNow = useMemo(() => currentBossFight(state, today), [state, today]);
  const rewardGrid = useMemo(() => openGrid(state), [state]);
  const breakToday = onBreak(state, today);
  const levelResetUnlocked = CHARACTER_IDS.some(
    (id) => getLevelFromXp(state.characters[id].xp) >= MAX_LEVEL,
  );

  const value = useMemo<GameContextValue>(
    () => ({
      state: shownState,
      loading,
      today,
      reward,
      clearReward: () => setReward(null),
      activeCharacter: myCharacter,
      setActiveCharacter: (characterId) => {
        if (demo) setDemoCharacter(characterId);
      },
      canSwitchCharacter: demo,
      canActAs,
      canPlay,
      canEditSettings,
      // Either partner may log a quest for themselves, their spouse, or both.
      completerOptions: ['husband', 'wife', 'both'],
      canManageLog,
      canRename,
      setCharacterName,
      pendingReward,
      claimReward,
      setAvatar,
      completeTask,
      claimDailyTicket,
      spinWheel,
      revealSpin,
      sendHeart,
      heartSentToday: (from) => heartSentOn(state, from, today),
      freezesLeft: (characterId) => Math.max(0, STREAK_FREEZES_PER_CHRONICLE - freezesUsed(state, characterId)),
      dismissRefundNotice,
      undoLog,
      reassignLog,
      upsertTask: (task) =>
        withSettings((current) => {
          const exists = current.tasks.some((item) => item.id === task.id);
          return {
            ...current,
            tasks: exists ? current.tasks.map((item) => (item.id === task.id ? task : item)) : [...current.tasks, task],
          };
        }),
      levelResetUnlocked,
      resetLevels: () =>
        withSettings((current) =>
          CHARACTER_IDS.some((id) => getLevelFromXp(current.characters[id].xp) >= MAX_LEVEL)
            ? resetLevelsAndSkills(current)
            : fail('settings.newLegendLocked'),
        ),
      resetTasksToDefaults: (options) =>
        withSettings((current) => ({ ...current, tasks: resetQuestList(current.tasks, options?.removeCustom) })),
      removeTask: (taskId) =>
        withSettings((current) => ({ ...current, tasks: current.tasks.filter((task) => task.id !== taskId) })),
      finishDemoChronicle: () =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => finishDemoChronicle(current, localDateKey()) }).result)
          : fail('household.error.notAllowed'),
      startDemoBreak: () =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => breakDemoChronicle(current, localDateKey()) }).result)
          : fail('household.error.notAllowed'),
      endDemoBreak: () =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => endDemoBreak(current, localDateKey()) }).result)
          : fail('household.error.notAllowed'),
      onBreak: breakToday,
      setNextChronicleStart: (enabled, date) =>
        withSettings((current) => {
          const next = setNextStartOnState(current, enabled, date, localDateKey());
          return typeof next === 'string' ? fail(next) : next;
        }),
      moveBreakStart: (date) =>
        withSettings((current) => {
          const next = moveBreakStartOnState(current, date, localDateKey());
          return typeof next === 'string' ? fail(next) : next;
        }),
      bossNow,
      rewardGrid,
      flipCard: (index) => {
        if (!canActAs(myCharacter)) return fail('household.error.ownCharacter');
        const date = localDateKey();
        const now = Date.now();
        // A level-up it pays shows like any other (`useOwnLevelUp`).
        return done(commit({ id: newOpId(), update: (current) => flipCardOnState(current, myCharacter, index, date, now) }).result);
      },
      shieldsOwned: (characterId) => shieldsOwned(state, characterId),
      shieldUsedToday: (characterId) => shieldUsedOn(state, characterId, today),
      shieldableStreaks: (characterId) => shieldableStreaks(state, characterId, today),
      shieldedStreaks: (characterId) => shieldedStreaks(state, characterId, today),
      activateStreakShield: (characterId) => {
        if (!canActAs(characterId)) return fail('household.error.ownCharacter');
        const date = localDateKey();
        // Midnight passed while the dialog was open: its list was for yesterday, so ask again before spending a shield.
        if (date !== today) {
          setToday(date);
          return fail('shield.error.newDay');
        }
        return done(commit({ id: newOpId(), update: (current) => shieldStreaksOnState(current, characterId, date) }).result);
      },
      tryDemoBoss: (boss, level) =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => tryDemoBoss(current, localDateKey(), boss, level) }).result)
          : fail('household.error.notAllowed'),
      setDemoStrength: (strength) =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => setDemoStrength(current, localDateKey(), Date.now(), strength) }).result)
          : fail('household.error.notAllowed'),
      skipDemoNight: () =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => skipDemoNight(current, localDateKey(), Date.now()) }).result)
          : fail('household.error.notAllowed'),
      beatDemoBoss: () =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => beatDemoBoss(current, localDateKey()) }).result)
          : fail('household.error.notAllowed'),
      escapeDemoBoss: () =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => escapeDemoBoss(current, localDateKey()) }).result)
          : fail('household.error.notAllowed'),
      getDemoShield: () =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => giveDemoShield(current, localDateKey(), myCharacter) }).result)
          : fail('household.error.notAllowed'),
      setDemoUnlock: (on, theme) =>
        demo
          ? done(commit({ id: newOpId(), update: (current) => setDemoUnlock(current, on, theme, localDateKey()) }).result)
          : fail('household.error.notAllowed'),
      saveHeroPairs: (ms, moves) => {
        if (!canActAs(myCharacter)) return fail('household.error.ownCharacter');
        const now = Date.now();
        // Not a record: nothing to save, so no write.
        if (saveHeroPairsOnState(stateRef.current, myCharacter, ms, moves, now) === stateRef.current) return OK;
        return done(commit({ id: newOpId(), update: (current) => saveHeroPairsOnState(current, myCharacter, ms, moves, now) }).result);
      },
      setPrizePool: (amount) =>
        withSettings((current) => ({ ...current, prizePool: Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0)) })),
      setChronicleEndDate: (date) =>
        withSettings((current) => {
          if (!isDateKey(date) || date < localDateKey() || date < current.chronicle.startDate) {
            return fail('chronicle.error.endDate');
          }
          return setEndDateOnState(current, date);
        }),
      unlockSkill: (characterId, skillId) => {
        // The day it's learned is fixed now: the op may run again after midnight (a slow save, a retry), and Gold
        // Interest must still start paying the day after the player learned it, not a day later.
        const learnedOn = localDateKey();
        return changeSkill(characterId, (current) => learnSkillOnState(current, characterId, skillId, learnedOn));
      },
      upgradeSkill: (characterId, skillId) => changeSkill(characterId, (current) => upgradeSkillOnState(current, characterId, skillId)),
      isTaskDoneToday: (taskId) => state.logs.some((log) => log.taskId === taskId && log.date === today),
      getTodayLog: (taskId) => state.logs.find((log) => log.taskId === taskId && log.date === today),
      luckyTaskId: luckyQuestId(state.tasks, today, state.logs),
      getStreak: (taskId, characterId) => currentStreak(streakIndex, taskId, characterId, today),
      previewReward: (taskId, completer, options) => {
        const task = state.tasks.find((item) => item.id === taskId);
        if (!task) return null;
        const date = options?.late ? addDays(today, -1) : today;
        const lucky = !options?.late && luckyQuestId(state.tasks, today, state.logs) === task.id;
        const full = computeRewardBreakdown(
          luckyBase(intensityBase(task, options?.intensity), lucky),
          completer,
          state.characters,
          SKILL_POOL,
          recipientStreaks(streakIndex, taskId, completer, date),
          partnerStreaks(streakIndex, taskId, completer, date),
          date,
        );
        return options?.late ? lateRewardBreakdown(full) : full;
      },
      yesterdayOpen,
      yesterdayQuests,
      syncError,
      clearSyncError,
    }),
    [
      state,
      shownState,
      loading,
      today,
      reward,
      bossNow,
      rewardGrid,
      myCharacter,
      demo,
      canActAs,
      canPlay,
      canEditSettings,
      canManageLog,
      canRename,
      setCharacterName,
      pendingReward,
      claimReward,
      setAvatar,
      completeTask,
      claimDailyTicket,
      spinWheel,
      revealSpin,
      sendHeart,
      dismissRefundNotice,
      undoLog,
      reassignLog,
      withSettings,
      commit,
      yesterdayOpen,
      yesterdayQuests,
      changeSkill,
      streakIndex,
      levelResetUnlocked,
      breakToday,
      syncError,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}

export const TASK_CATEGORIES: TaskCategory[] = ['cleaning', 'cooking', 'shopping', 'laundry', 'general'];

/**
 * The avatar a character currently wears (household-wide). Safe outside the game provider (e.g. the sign-in
 * screen), where it returns the default.
 */
export function useActiveAvatar(characterId: CharacterId): AvatarId {
  const ctx = useContext(GameContext);
  return ctx?.state.cosmetics.activeAvatar[characterId] ?? DEFAULT_AVATAR[characterId];
}
