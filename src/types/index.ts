export type CharacterId = 'husband' | 'wife';
export type Completer = CharacterId | 'both';
export type LanguageCode = 'en' | 'vi';
export type AppView = 'dashboard' | 'tasks' | 'boss' | 'skills' | 'history' | 'calendar' | 'settings' | 'demo';
export type HouseholdRole = 'moderator' | 'member';

export interface CharacterSkill {
  skillId: string;
  level: number;
}

export interface Character {
  id: CharacterId;
  /** Legacy internal label ("Husband"/"Wife"); not shown. */
  name: string;
  /** Player-chosen display name (max 16 letters/digits/spaces); unset = show the role. */
  customName?: string;
  xp: number;
  /**
   * XP owed after a fixed entry took back more XP than the character's level holds while that level's skill points
   * were spent: the level is kept (`xp` sits at its start) and this much new XP pays it back first. Shown as negative
   * XP ("-10 XP"). Absent when 0.
   */
  xpDebt?: number;
  /** Gold earned this chronicle (quests, wheel, interest); decides the payout split. */
  gold: number;
  skills: CharacterSkill[];
  /** Normal Wheel of Fortune tickets on hand. */
  tickets: number;
  /** Golden Tickets on hand: spent first, they double the gold of any prize (a miss refunds a Normal Ticket). */
  goldenTickets: number;
  /** Last local day (`YYYY-MM-DD`) the free daily ticket was claimed. */
  ticketClaimedOn?: string;
  /**
   * Highest level that has paid its level-up ticket, so undoing and redoing a quest around a level-up
   * can't farm tickets. Reset with the levels ("new legend").
   */
  ticketLevel: number;
  /** Last local day whose interest has been settled (set once the skill is learned). */
  interestOn?: string;
  /** Days this chronicle on which this character was the day's MVP (most quest gold), settled at day end. */
  mvpDays: number;
  /** Skill points were refunded by a rebalance and this player hasn't read the notice yet. */
  refundNotice?: boolean;
  /** Chronicles this character won (most gold; a tie counts for both), kept for good, even through a New Legend. */
  chronicleWins?: number;
}

export interface SkillDefinition {
  id: string;
  nameKey: string;
  descriptionKey: string;
  icon:
    | 'sparkles'
    | 'chef'
    | 'coins'
    | 'zap'
    | 'hearts'
    | 'shirt'
    | 'cart'
    | 'lightbulb'
    | 'shield'
    | 'clock'
    | 'ticket'
    | 'trending'
    | 'link'
    | 'trophy'
    | 'seesaw'
    | 'weekday'
    | 'weekend';
  maxLevel: 4;
  effect: SkillEffect;
}

/** What a skill keys off. Reward skills add `xp` / `gold` bonuses when their condition holds. */
export type SkillEffectKind =
  /** Every quest. */
  | 'all'
  /** Quests of `category`. */
  | 'category'
  /** Quests of `group`. */
  | 'group'
  /** Quests done together ("Both"). */
  | 'together'
  /** Quests the spouse currently has an active streak (3+ days) on (Tag Team). */
  | 'spouse_streak'
  /** More gold on Normal Ticket spins (`gold`) (Fortune's Favor; its level-up tickets went in v1.11). */
  | 'spin_gold'
  /** Quests done on one of `days` (`getDay()` of the quest's local date: 0 = Sunday) (Weekday Warrior, Weekend Hero). */
  | 'day_of_week'
  /** Behind or tied in chronicle gold before the quest: `gold` bonus; leading: `xp` bonus instead (Seesaw). */
  | 'gold_position'
  /** Daily interest on current gold (`values`, fractions), up to `caps` gold a day. */
  | 'daily_interest'
  /** Extra wheel tickets at every 3rd MVP day of a chronicle (`values`). */
  | 'mvp_tickets';

export interface SkillEffect {
  kind: SkillEffectKind;
  /** Bonus XP at levels 1-4 as fractions, e.g. [0.08, 0.16, 0.24, 0.32]. */
  xp?: number[];
  /** Bonus gold at levels 1-4 as fractions. */
  gold?: number[];
  /** Other per-level values: ticket counts or interest rates. */
  values?: number[];
  /** Most gold a day at levels 1-4 (Gold Interest). */
  caps?: number[];
  /** Extra XP bonus per character level on top of `xp`, at skill levels 1-4 (Fast Learner: 0.5 / 1 / 1.5 / 2%). */
  xpPerCharacterLevel?: number[];
  /** Quest categories a `category` skill covers (Errand Runner covers two). */
  categories?: TaskCategory[];
  group?: TaskGroup;
  /** Days of the week a `day_of_week` skill covers (`getDay()`: 0 = Sunday … 6 = Saturday). */
  days?: number[];
}

export type TaskCategory = 'cleaning' | 'cooking' | 'shopping' | 'laundry' | 'general';
/** Effort tier: quick (light dailies), main (standard chores), heavy (weekly "raids"). */
export type TaskGroup = 'quick' | 'main' | 'heavy';

export interface Task {
  id: string;
  /** Internal code (e.g. `task.laundry`), generated from the name for custom quests. */
  nameKey: string;
  /** Player-entered names per language; built-in quests may omit them and use app translations. */
  names?: Partial<Record<LanguageCode, string>>;
  xp: number;
  gold: number;
  category: TaskCategory;
  group: TaskGroup;
  enabled: boolean;
  /**
   * Moderate quests only: the player picks how much effort it took (Light / Normal / Heavy) when completing it,
   * which scales the base XP and gold. Off by default; ignored while the quest is in another group.
   */
  intensityEnabled?: boolean;
}

/** Effort picked for an intensity-enabled quest: 0.5x / 1x / 1.5x base XP and gold (rounded down). */
export type TaskIntensity = 'light' | 'normal' | 'heavy';

export interface TaskLog {
  id: string;
  taskId: string;
  date: string;
  completedBy: Completer;
  xpAwarded: Record<CharacterId, number>;
  goldAwarded: Record<CharacterId, number>;
  timestamp: number;
  /** uid of the account that logged it (absent in demo mode and older logs). */
  loggedBy?: string;
  /** Task values at completion time, so a log can be re-assigned even if the task was edited later. */
  baseXp?: number;
  baseGold?: number;
  category?: TaskCategory;
  group?: TaskGroup;
  /** Streak length each recipient reached with this completion, and the bonus gold it paid (included in goldAwarded). */
  streakDays?: Partial<Record<CharacterId, number>>;
  streakGold?: Partial<Record<CharacterId, number>>;
  /**
   * Done late through "Yesterday's quests" (logged on yesterday's date the next morning): no XP, half gold,
   * no streak bonus but the streak is kept, and it never changes yesterday's settled MVP.
   */
  late?: boolean;
  /** Effort picked for an intensity-enabled quest (absent = Normal); `baseXp` / `baseGold` are already scaled. */
  intensity?: TaskIntensity;
  /** The day's Lucky Quest, done on time: `baseGold` is already doubled (`luckyBase`), so re-assigning keeps it. */
  lucky?: boolean;
  /**
   * Tag Team: done alone on a quest the spouse had a 3+ day streak on, so it kept that spouse's streak going, one day
   * shorter (covering every day runs the streak down instead of farming it).
   */
  coveredFor?: CharacterId;
}

/**
 * A character's run of consecutive days completing one quest (derived from the quest log, never stored).
 * `days` counts up to today if done today, otherwise up to yesterday (a missed day makes it 0).
 */
export interface Streak {
  taskId: string;
  characterId: CharacterId;
  days: number;
  doneToday: boolean;
  /** Bonus gold earned today (if done) or that completing it today would earn. */
  bonusGold: number;
}

/** How one character's reward for a completion is made up. */
export interface RewardBreakdown {
  baseXp: number;
  baseGold: number;
  skillXp: number;
  skillGold: number;
  streakDays: number;
  streakGold: number;
  xp: number;
  gold: number;
  /** Tag Team: the spouse's streak gold this solo completion earned (already in `skillGold` and `gold`). */
  coverGold?: number;
  /** Tag Team: the spouse whose streak this solo completion keeps going (one day shorter). */
  coveredFor?: CharacterId;
}

/** A season of play. Gold resets when it ends; XP, levels and skills persist. */
export interface Chronicle {
  /** Sequential number, starting at 1. */
  id: number;
  /** First day, local `YYYY-MM-DD`. */
  startDate: string;
  /** Last day (inclusive), local `YYYY-MM-DD`. */
  endDate: string;
  /** Epoch ms of local midnight after `endDate`; lets security rules check expiry. */
  endsAtMs: number;
}

/** Settled result of a finished chronicle. */
export interface ChronicleResult {
  chronicleId: number;
  startDate: string;
  endDate: string;
  prizePool: number;
  payout: Record<CharacterId, number>;
  goldSnapshot: Record<CharacterId, number>;
  /**
   * Archive stats saved when the chronicle ended, so Past Chronicles keeps them after the quest log they came
   * from is pruned (logs are kept ~120 days; this record is kept for the last 24 chronicles).
   */
  stats?: ChronicleStatsSnapshot;
}

/** Fun award in a chronicle's archive. */
export type ChronicleAward =
  | { kind: 'champion'; characterId: CharacterId; taskId: string; count: number }
  | { kind: 'streak'; characterId: CharacterId; days: number }
  | { kind: 'mvp'; characterId: CharacterId; days: number }
  | { kind: 'hearts'; characterId: CharacterId; count: number };

/** The parts of a chronicle's stats that need the quest log (gold and averages come from the record itself). */
export interface ChronicleStatsSnapshot {
  /**
   * `hearts`: hearts received (absent for chronicles from before hearts). `lucky`: Lucky Quests done on time (absent
   * before v1.9).
   */
  players: Record<CharacterId, { quests: number; bestStreak: number; mvpDays: number; hearts?: number; lucky?: number }>;
  awards: ChronicleAward[];
  /** Quests finished in the chronicle, a "Both" quest counted once (absent before v1.9). */
  totalQuests?: number;
  /** Each player's gold at the end of each day, rounded, for the gold race chart (absent before v1.9). */
  goldByDay?: Record<CharacterId, number[]>;
}

export interface RewardToast {
  id: string;
  /** Quest code; `names` holds its display names. */
  title: string;
  names?: Partial<Record<LanguageCode, string>>;
  xp: Record<CharacterId, number>;
  gold: Record<CharacterId, number>;
  streakDays?: Partial<Record<CharacterId, number>>;
  streakGold?: Partial<Record<CharacterId, number>>;
  levelUps: LevelUpReward[];
  /** What the quest did to this week's boss, and which one: its damage, or a miss (the Hungry Ogre's Wind totem). */
  bossHit?: { boss: BossId; damage: number; missed?: boolean };
}

/** What one character got for levelling up. */
export interface LevelUpReward {
  characterId: CharacterId;
  from: number;
  to: number;
  bonusGold: number;
  /** Golden Tickets granted (one per level not rewarded before). */
  goldenTickets: number;
  /** Skill points gained (stop growing once every slot can be maxed). */
  skillPoints: number;
}

// ---------------------------------------------------------------------------
// Wheel of Fortune and interest
// ---------------------------------------------------------------------------

export type WheelPrize = 'small' | 'normal' | 'big' | 'jackpot' | 'none';

/** Shared wheel state: the jackpot grows with every miss until someone hits it. */
export interface WheelState {
  jackpotBonus: number;
}

/** One spin of the wheel. */
/** The ticket a spin uses. Golden Tickets go first whenever the player has one. */
export type WheelTicket = 'normal' | 'golden';

export interface WheelSpinEvent {
  id: string;
  type: 'spin';
  characterId: CharacterId;
  date: string;
  timestamp: number;
  prize: WheelPrize;
  gold: number;
  /** Ticket used (spins from before Golden Tickets: normal). */
  ticket?: WheelTicket;
  /** A Golden Ticket miss gave a Normal Ticket back. */
  refunded?: boolean;
  /** The jackpot bonus before this spin, so the spouse's screen can keep showing it until the wheel stops. */
  jackpotBefore?: number;
  /** How long the spinner's wheel turns (ms), so the spouse's screen knows when to reveal the result. */
  spinMs?: number;
}

/** Gold Interest paid at the start of a day (counts for the payout, not for the day's MVP). */
export interface InterestEvent {
  id: string;
  type: 'interest';
  characterId: CharacterId;
  date: string;
  timestamp: number;
  gold: number;
}

/** XP for a daily action that isn't a quest: claiming the daily ticket or sending a heart (since v1.9). */
export interface BonusXpEvent {
  id: string;
  type: 'xp';
  characterId: CharacterId;
  date: string;
  timestamp: number;
  source: 'ticket' | 'heart';
  xp: number;
  /** Always 0: level-up gold from this XP is worked out from the XP, like a quest's. */
  gold: number;
}

/**
 * A reward card's gold and XP, rebuilt from `raids` (`cardEvents`) for the gold race and the day log. Never stored in
 * `events`: v1.10 drops event types it doesn't know and would erase it with its next save.
 */
export interface CardEvent {
  id: string;
  type: 'card';
  characterId: CharacterId;
  date: string;
  timestamp: number;
  gold: number;
  xp: number;
}

export type GameEvent = WheelSpinEvent | InterestEvent | BonusXpEvent | CardEvent;

/** A heart one player sent the other (one a day each); the recipient got a Normal Ticket. */
export interface Heart {
  id: string;
  from: CharacterId;
  to: CharacterId;
  date: string;
  timestamp: number;
}

/** A Streak Freeze used at the end of `date`: the player did nothing that day and it kept their streaks. */
export interface StreakFreeze {
  characterId: CharacterId;
  date: string;
}

/** A Streak Shield used on `date` (v1.11): it keeps the player's streaks on `taskIds` (3+ days as of the day before). */
export interface StreakShieldUse {
  characterId: CharacterId;
  date: string;
  taskIds: string[];
}

// ---------------------------------------------------------------------------
// Weekly Boss Raid (v1.11)
// ---------------------------------------------------------------------------

export type BossId = 'golem' | 'dragon' | 'twins' | 'ogre' | 'goblin';
export type BossLevel = 1 | 2 | 3 | 4 | 5;

/**
 * How a boss week ended: beaten (`at` the winning hit, `lastHit` who finished that quest, `mostDamage` who had dealt the
 * most damage by then), escaped (not beaten by Sunday), or left (a break began before it was beaten: no win, no escape).
 */
export interface RaidResult {
  outcome: 'won' | 'escaped' | 'left';
  at?: number;
  lastHit?: CharacterId[];
  /** Who dealt the most damage to the boss, as shown (whole numbers); both players on a tie. They get an extra flip. */
  mostDamage?: CharacterId[];
}

/** One reward card turned over: `index` is its place in the grid; it keeps what it paid for the gold race. */
export interface CardFlip {
  index: number;
  by: CharacterId;
  at: number;
  date: string;
  gold?: number;
  xp?: number;
  /** Made at random when the next boss arrived. */
  auto?: true;
}

/**
 * One boss week (Monday's date key). A quiet week after an escape is `{ week, rest: true }`; a week with no boss (it
 * starts in a break) isn't stored. The fight itself (HP, strengths) is worked out from the week's quest logs.
 */
export interface RaidWeek {
  week: string;
  rest?: true;
  boss?: BossId;
  level?: BossLevel;
  maxHp?: number;
  result?: RaidResult;
  flips?: CardFlip[];
  /** Demo only: strengths set by hand, oldest first. Dropped from any household save (`parseGameState`). */
  demo?: DemoStrength[];
}

/**
 * Demo only (v1.11): this week's boss with its strength set by hand at `at` on `date`. Hits that already landed stay as they
 * were; quests done later, and the next midnight, change the strength by the usual rules. Only the boss's own field is used.
 */
export interface DemoStrength {
  at: number;
  date: string;
  /** "Skip to next night": the boss goes through a night (heals, then midnight's changes) instead of a picked strength. */
  night?: true;
  /** Snow Golem: frost layers, 0–5. */
  frost?: number;
  /** Dust Dragon: the player its shield faces. */
  faces?: CharacterId;
  /** Mold Slime Twins: Sulan heals Bulan tonight, Bulan shields Sulan, or only Sulan / only Bulan is left, enraged. */
  twins?: 'heal' | 'shield' | 'sulan' | 'bulan';
  /** Hungry Ogre: the totems standing, oldest first. */
  totems?: ('healing' | 'wind' | 'shield')[];
  /** Clutter Goblin: guards standing, 0–4, at full HP. */
  guards?: number;
}

// ---------------------------------------------------------------------------
// Cosmetics
// ---------------------------------------------------------------------------

export type ThemeId = 'hearth' | 'mushroom' | 'cottage' | 'forest' | 'christmas';
/** Avatar names; some (Ranger, Courier) exist for both characters with different art. */
export type AvatarId =
  | 'knight'
  | 'forester'
  | 'harvester'
  | 'wayfarer'
  | 'artificer'
  | 'spellsmith'
  | 'botanist'
  | 'troubadour'
  | 'dreamer'
  | 'scrapper'
  | 'voyager'
  | 'courier'
  | 'monk'
  | 'fisherman'
  | 'merchant'
  | 'ranger'
  | 'sailor'
  | 'mage'
  | 'baker'
  | 'florist'
  | 'herbalist'
  | 'apothecary'
  | 'beastmaster'
  | 'explorer'
  | 'dancer'
  | 'acrobat'
  | 'puppeteer'
  | 'storyteller'
  | 'mechanic'
  | 'tailor'
  | 'cartographer'
  | 'captain'
  | 'toymaker'
  | 'snowfairy';

/** A chronicle winner's chosen reward. */
export interface CosmeticReward {
  chronicleId: number;
  characterId: CharacterId;
  /** `tickets`: the winner took Golden Tickets instead of a theme (v1.9). */
  kind: 'theme' | 'avatar' | 'tickets';
  item: ThemeId | AvatarId | 'goldenTickets';
}

/**
 * Household-wide cosmetics. Themes are unlocked for the household but each player picks their own (stored
 * on their device); avatars are unlocked per character and the chosen one is shared.
 */
export interface Cosmetics {
  themes: ThemeId[];
  avatars: Record<CharacterId, AvatarId[]>;
  activeAvatar: Record<CharacterId, AvatarId>;
  rewards: CosmeticReward[];
  /** Trials (`COSMETIC_TRIALS` ids) whose avatars were already put on once, so a trial does it only once (v1.10). */
  trialsEquipped?: string[];
  /**
   * Demo only (v1.11): every theme and avatar can be worn. Nothing is added to what's unlocked, and this keeps what was worn
   * before, for the way back. Dropped from any household save (`parseGameState`).
   */
  demoUnlock?: { theme: ThemeId; activeAvatar: Record<CharacterId, AvatarId> };
}

/** The playable game state as the UI sees it (assembled from the household document or local demo storage). */
export interface GameState {
  characters: Record<CharacterId, Character>;
  tasks: Task[];
  logs: TaskLog[];
  prizePool: number;
  chronicle: Chronicle;
  prizeHistory: ChronicleResult[];
  wheel: WheelState;
  /** Wheel spins and interest payouts, kept as long as quest logs. */
  events: GameEvent[];
  cosmetics: Cosmetics;
  /** Last finished local day whose MVP has been settled (Hall of Fame), so each day counts once. */
  mvpSettledOn?: string;
  /**
   * When levels and skills were last reset after a player reached the level cap (epoch ms).
   * Quest entries logged before it can no longer be undone or re-assigned.
   */
  levelResetAt?: number;
  /** Ids of the latest applied player actions (newest first), so a retried or replayed action applies once. */
  appliedOps?: string[];
  /** Hearts sent, kept as long as quest logs. */
  hearts: Heart[];
  /** Streak Freezes used (3 per player per chronicle), kept as long as quest logs. */
  freezes: StreakFreeze[];
  /** Last finished local day checked for Streak Freezes, so each day is settled once. */
  freezesSettledOn?: string;
  /** Version whose one-time skill point refund has been applied (`SKILL_REFUND_VERSION`). */
  skillsRefundedIn?: string;
  /** The one-time move of saved XP to the v1.9 level curve (`rescaleXp`); missing until it's done. */
  xpRescale?: XpRescale;
  /** Moderator option (v1.10): the next chronicle may start later than the day after this one ends. Off by default. */
  chooseNextStart?: boolean;
  /** The start date picked for the chronicle after `after` (a break between them), used when `chooseNextStart` is on. */
  nextChronicleStart?: NextChronicleStart;
  /** Each player's best Hero Pairs game (the minigame played during a break). */
  heroPairs?: Partial<Record<CharacterId, HeroPairsBest>>;
  /** Boss weeks, newest first (v1.11). */
  raids: RaidWeek[];
  /** Streak Shields each player owns, from reward cards; kept until used, across chronicles (v1.11). */
  streakShields: Record<CharacterId, number>;
  /** Streak Shields used, kept as long as quest logs (v1.11). */
  shieldsUsed: StreakShieldUse[];
  /** Each player's own Wheel misses since the last jackpot (anyone's): their bad-luck protection (v1.11). */
  wheelMisses: Record<CharacterId, number>;
}

/**
 * The picked start of the chronicle that follows chronicle `after`. Keyed by that id rather than cleared after use,
 * since only moderators may change settings and the rollover can be saved by either player.
 */
export interface NextChronicleStart {
  after: number;
  date: string;
}

/** A player's best Hero Pairs: the fastest finish, its moves and when it was played. */
export interface HeroPairsBest {
  bestMs: number;
  moves: number;
  at: number;
}

/**
 * When saved XP was moved to the current level curve, and the XP each player gained by it (levels kept). Gold races
 * use it: before `at`, levels follow the old curve; the gain isn't quest XP and pays no level-up gold.
 */
export interface XpRescale {
  version: string;
  /** Time of the move (ms); 0 for a household started on the current curve. */
  at: number;
  delta: Record<CharacterId, number>;
}

export interface HouseholdUser {
  uid: string;
  email: string | null;
  /** The name on the sign-in profile (Google); password accounts have none. */
  displayName: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
}

// ---------------------------------------------------------------------------
// Firestore schema
// ---------------------------------------------------------------------------

export interface HouseholdMember {
  uid: string;
  characterId: CharacterId;
  role: HouseholdRole;
  email: string | null;
  joinedAt: number;
}

/** `households/{householdId}`: one couple, max 2 members. */
export interface HouseholdDoc {
  /** 6-character join code, mirrored in `householdCodes/{code}`. */
  code: string;
  /**
   * uid of the household's creator (the spec's `createdById`). Only the creator may grant or revoke the
   * partner's moderator role; if the creator leaves, this passes to the remaining member.
   */
  createdBy: string;
  createdAt: number;
  /** Member uids (max 2); duplicated from `members` so security rules can check membership and size. */
  memberIds: string[];
  members: Record<string, HouseholdMember>;
  /** Moderator-only configuration. */
  settings: {
    tasks: Task[];
    prizePool: number;
    chooseNextStart?: boolean;
    nextChronicleStart?: NextChronicleStart;
  };
  /** Moderators may change the end date; any member may roll it over once expired. */
  chronicle: Chronicle;
  /** Shared play state any member may update. */
  game: {
    characters: Record<CharacterId, Character>;
    logs: TaskLog[];
    prizeHistory: ChronicleResult[];
    wheel?: WheelState;
    events?: GameEvent[];
    cosmetics?: Cosmetics;
    mvpSettledOn?: string;
    levelResetAt?: number;
    appliedOps?: string[];
    hearts?: Heart[];
    freezes?: StreakFreeze[];
    freezesSettledOn?: string;
    skillsRefundedIn?: string;
    xpRescale?: XpRescale;
    heroPairs?: Partial<Record<CharacterId, HeroPairsBest>>;
    raids?: RaidWeek[];
    streakShields?: Record<CharacterId, number>;
    shieldsUsed?: StreakShieldUse[];
    wheelMisses?: Record<CharacterId, number>;
  };
}
