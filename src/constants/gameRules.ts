import type { Character, CharacterId, SkillDefinition, Task, TaskCategory, TaskGroup, TaskIntensity, WheelPrize } from '../types';

/** XP needed to go from each level to the next: index 0 is level 1 -> 2, the last is level 29 -> 30 (since v1.9). */
export const XP_CURVE = [
  250, 400, 550, 800, 850, 925, 1050, 1150, 1225, 1300, 1375, 1450, 1525, 1600, 1675, 1750, 1825, 1900, 2000, 2200, 2400,
  2600, 2800, 3000, 4000, 5000, 6000, 7000, 8000,
] as const;

/** The curve before v1.9, kept to convert saved XP once (`rescaleXp`) and to rebuild gold races from before it. */
export const XP_CURVE_V18 = [
  230, 370, 480, 580, 600, 720, 750, 780, 810, 840, 870, 1000, 1000, 1000, 1000, 1000, 1000, 1500, 1590, 1600, 1850, 2100,
  2350, 2600, 3500, 4500, 5500, 6500, 7500,
] as const;

/** Version of the XP curve change; a household's XP is converted to it once (`GameState.xpRescale`). */
export const XP_CURVE_VERSION = '1.9.0';

export const MAX_LEVEL = 30;
export const MAX_SKILLS_PER_CHARACTER = 8;
export const MAX_SKILL_LEVEL = 4;
/** Earned skill points stop growing here (reached at level 24): enough to max 6 of the 8 slots. */
export const MAX_SKILL_POINTS = 24;
export const STANDARD_LEVEL_GOLD = 50;
export const HIGH_TIER_LEVEL_GOLD = 300;
/** Reaching the level cap (mastery) pays a much bigger bonus. */
export const MASTERY_LEVEL_GOLD = 2000;
export const DEFAULT_PRIZE_POOL = 1_000_000;

// Wheel of Fortune. Weights are percentages; a miss grows the jackpot until someone hits it.
export const WHEEL_PRIZES: { prize: WheelPrize; gold: number; weight: number }[] = [
  { prize: 'small', gold: 5, weight: 35 },
  { prize: 'normal', gold: 10, weight: 30 },
  { prize: 'big', gold: 15, weight: 15 },
  // v1.11: the base jackpot and miss chances (were 2% and 18%); see WHEEL_LUCK_STEP.
  { prize: 'jackpot', gold: 500, weight: 0.5 },
  { prize: 'none', gold: 0, weight: 19.5 },
];
/**
 * Bad-luck protection (v1.11): each of a player's own misses since the last jackpot moves this much (in %) of their
 * miss chance to their jackpot chance, up to WHEEL_JACKPOT_MAX (the miss chance never goes below 0). Anyone's jackpot
 * resets both players. Weights in WHEEL_PRIZES are percents.
 */
export const WHEEL_LUCK_STEP = 0.1;
export const WHEEL_JACKPOT_MAX = 20;
export const JACKPOT_BASE_GOLD = 500;
export const JACKPOT_MISS_BONUS = 10;
/** A Golden Ticket doubles every gold prize; a miss on one refunds a Normal Ticket. */
export const GOLDEN_TICKET_MULTIPLIER = 2;
/**
 * The slices drawn on the wheel, clockwise from the top, with their relative sizes. Sizes are visual only
 * (odds come from WHEEL_PRIZES), but the jackpot slice is kept the smallest to hint at its rarity.
 */
export const WHEEL_SEGMENTS: { prize: WheelPrize; size: number }[] = [
  { prize: 'none', size: 5 },
  { prize: 'jackpot', size: 2 },
  { prize: 'none', size: 5 },
  { prize: 'small', size: 5 },
  { prize: 'normal', size: 5 },
  { prize: 'big', size: 4 },
  { prize: 'normal', size: 5 },
  { prize: 'small', size: 5 },
];

export const TASK_GROUPS: TaskGroup[] = ['quick', 'main', 'heavy'];

// Rewards scale with time and effort (0.75 pleasant, 1 normal, 1.3 physical or unpleasant, 1.5 heavy,
// 1.8 hardest): XP ~ 1 per minute x effort (halved from 2/min so levelling feels earned, min 5).
// Gold: small quests ~ 1.2 per minute x effort (min 5); quests worth 30+ gold pay about 1 gold per XP (v1.9).
export const DEFAULT_TASKS: Task[] = [
  // Quick tasks: up to 10 XP
  { id: 'beds', nameKey: 'task.beds', names: { en: 'Make the Bed', vi: 'Dọn giường' }, xp: 5, gold: 5, category: 'general', group: 'quick', enabled: true },
  { id: 'feedPet', nameKey: 'task.feedPet', names: { en: 'Feed Pet', vi: 'Cho thú cưng ăn' }, xp: 5, gold: 5, category: 'general', group: 'quick', enabled: true },
  { id: 'trash', nameKey: 'task.trash', names: { en: 'Take Out Trash', vi: 'Đổ rác' }, xp: 5, gold: 10, category: 'general', group: 'quick', enabled: true },
  { id: 'laundry', nameKey: 'task.laundry', names: { en: 'Wash Clothes', vi: 'Giặt quần áo' }, xp: 8, gold: 10, category: 'laundry', group: 'quick', enabled: true },
  { id: 'collectClothes', nameKey: 'task.collectClothes', names: { en: 'Collect Dried Clothes', vi: 'Thu quần áo' }, xp: 8, gold: 10, category: 'laundry', group: 'quick', enabled: true },
  { id: 'cleanLitter', nameKey: 'task.cleanLitter', names: { en: 'Clean Litter Box', vi: 'Dọn khay cát thú cưng' }, xp: 8, gold: 10, category: 'general', group: 'quick', enabled: true },
  { id: 'dryClothes', nameKey: 'task.dryClothes', names: { en: 'Hang / Dry Clothes', vi: 'Phơi quần áo' }, xp: 10, gold: 12, category: 'laundry', group: 'quick', enabled: true },
  { id: 'groceryDaily', nameKey: 'task.groceryDaily', names: { en: 'Daily Grocery Shopping', vi: 'Đi chợ hằng ngày' }, xp: 10, gold: 10, category: 'shopping', group: 'quick', enabled: true },
  // Moderate tasks: 11-35 XP (11-40 before v1.11)
  { id: 'changeSheets', nameKey: 'task.changeSheets', names: { en: 'Change Bed Sheets', vi: 'Thay ga giường' }, xp: 13, gold: 17, category: 'laundry', group: 'main', enabled: true },
  { id: 'cleanFridge', nameKey: 'task.cleanFridge', names: { en: 'Clean Fridge', vi: 'Lau dọn tủ lạnh' }, xp: 15, gold: 15, category: 'cleaning', group: 'main', enabled: true },
  { id: 'sweep', nameKey: 'task.sweep', names: { en: 'Sweep House', vi: 'Quét nhà' }, xp: 15, gold: 20, category: 'cleaning', group: 'main', enabled: true },
  { id: 'dishesLunch', nameKey: 'task.dishesLunch', names: { en: 'Lunch Dishwashing', vi: 'Rửa bát bữa trưa' }, xp: 28, gold: 28, category: 'cleaning', group: 'main', enabled: true },
  { id: 'dishesDinner', nameKey: 'task.dishesDinner', names: { en: 'Dinner Dishwashing', vi: 'Rửa bát bữa tối' }, xp: 28, gold: 28, category: 'cleaning', group: 'main', enabled: true },
  { id: 'dustFurniture', nameKey: 'task.dustFurniture', names: { en: 'Dust Furniture', vi: 'Lau bụi bàn ghế & kệ' }, xp: 20, gold: 20, category: 'cleaning', group: 'main', enabled: true },
  { id: 'cookLunch', nameKey: 'task.cookLunch', names: { en: 'Cook Lunch', vi: 'Nấu bữa trưa' }, xp: 35, gold: 35, category: 'cooking', group: 'main', enabled: true },
  { id: 'cooking', nameKey: 'task.cooking', names: { en: 'Cook Dinner', vi: 'Nấu bữa tối' }, xp: 35, gold: 35, category: 'cooking', group: 'main', enabled: true },
  { id: 'cookPetFood', nameKey: 'task.cookPetFood', names: { en: "Cook Pet's Food", vi: 'Nấu đồ ăn cho thú cưng' }, xp: 35, gold: 35, category: 'cooking', group: 'main', enabled: true },
  // Heavy tasks: 36+ XP (41+ before v1.11)
  { id: 'vacuum', nameKey: 'task.vacuum', names: { en: 'Vacuum House', vi: 'Hút bụi nhà' }, xp: 37, gold: 37, category: 'cleaning', group: 'heavy', enabled: true },
  { id: 'grocery', nameKey: 'task.grocery', names: { en: 'Supermarket Shopping', vi: 'Đi siêu thị' }, xp: 40, gold: 40, category: 'shopping', group: 'heavy', enabled: true },
  { id: 'mop', nameKey: 'task.mop', names: { en: 'Mop House', vi: 'Lau nhà' }, xp: 37, gold: 37, category: 'cleaning', group: 'heavy', enabled: true },
  { id: 'bathroom', nameKey: 'task.bathroom', names: { en: 'Clean Bathroom', vi: 'Cọ rửa nhà vệ sinh' }, xp: 50, gold: 55, category: 'cleaning', group: 'heavy', enabled: true },
];

/**
 * Effort group from a quest's XP: Quick up to 10, Moderate 11-35, Heavy 36+ (used for defaults and new quests). v1.11
 * lowered the Heavy line from 41 with the Heavy quests' 5 XP, so none of them falls into Moderate.
 */
export const HEAVY_MIN_XP = 36;
export function groupForXp(xp: number): TaskGroup {
  return xp <= 10 ? 'quick' : xp < HEAVY_MIN_XP ? 'main' : 'heavy';
}

type Rebalance = Record<string, { from: [number, number, TaskGroup]; to: [number, number, TaskGroup] }>;

/** v1.0 rebalance of the v0.2 built-in quests (values and group). */
const V1_REBALANCE: Rebalance = {
  laundry: { from: [5, 5, 'quick'], to: [8, 8, 'quick'] },
  collectClothes: { from: [5, 5, 'quick'], to: [8, 8, 'quick'] },
  trash: { from: [5, 5, 'quick'], to: [5, 10, 'quick'] },
  cleanFridge: { from: [15, 20, 'main'], to: [15, 15, 'main'] },
  sweep: { from: [20, 25, 'main'], to: [15, 20, 'main'] },
  dishesLunch: { from: [20, 25, 'main'], to: [25, 30, 'main'] },
  dishesDinner: { from: [20, 25, 'main'], to: [25, 30, 'main'] },
  dustFurniture: { from: [30, 35, 'main'], to: [20, 20, 'main'] },
  cookLunch: { from: [45, 55, 'main'], to: [40, 45, 'main'] },
  cooking: { from: [45, 55, 'main'], to: [40, 45, 'main'] },
  cookPetFood: { from: [45, 55, 'main'], to: [40, 45, 'main'] },
  grocery: { from: [45, 55, 'main'], to: [45, 50, 'heavy'] },
  vacuum: { from: [40, 50, 'heavy'], to: [42, 50, 'heavy'] },
  mop: { from: [45, 55, 'heavy'], to: [45, 50, 'heavy'] },
};

/** v1.5 rebalance: dishwashing 28 XP / 30 gold, cooking 40 / 42, vacuum 42 / 42. */
const V15_REBALANCE: Rebalance = {
  dishesLunch: { from: [25, 30, 'main'], to: [28, 30, 'main'] },
  dishesDinner: { from: [25, 30, 'main'], to: [28, 30, 'main'] },
  cookLunch: { from: [40, 45, 'main'], to: [40, 42, 'main'] },
  cooking: { from: [40, 45, 'main'], to: [40, 42, 'main'] },
  cookPetFood: { from: [40, 45, 'main'], to: [40, 42, 'main'] },
  vacuum: { from: [42, 50, 'heavy'], to: [42, 42, 'heavy'] },
};

/** v1.8 rebalance: Mop House 42 XP / 45 gold. */
const V18_REBALANCE: Rebalance = {
  mop: { from: [45, 50, 'heavy'], to: [42, 45, 'heavy'] },
};

/**
 * v1.9 rebalance: laundry quests +2 gold; quests worth 30+ gold -5 gold, but never below their XP (Vacuum House
 * is already at its XP, so it stays 42 / 42).
 */
const V19_REBALANCE: Rebalance = {
  laundry: { from: [8, 8, 'quick'], to: [8, 10, 'quick'] },
  collectClothes: { from: [8, 8, 'quick'], to: [8, 10, 'quick'] },
  dryClothes: { from: [10, 10, 'quick'], to: [10, 12, 'quick'] },
  changeSheets: { from: [13, 15, 'main'], to: [13, 17, 'main'] },
  dishesLunch: { from: [28, 30, 'main'], to: [28, 28, 'main'] },
  dishesDinner: { from: [28, 30, 'main'], to: [28, 28, 'main'] },
  cookLunch: { from: [40, 42, 'main'], to: [40, 40, 'main'] },
  cooking: { from: [40, 42, 'main'], to: [40, 40, 'main'] },
  cookPetFood: { from: [40, 42, 'main'], to: [40, 40, 'main'] },
  grocery: { from: [45, 50, 'heavy'], to: [45, 45, 'heavy'] },
  mop: { from: [42, 45, 'heavy'], to: [42, 42, 'heavy'] },
  bathroom: { from: [55, 65, 'heavy'], to: [55, 60, 'heavy'] },
};

/** v1.11 rebalance: Heavy and Cooking quests 5 XP and 5 gold less. */
const V111_REBALANCE: Rebalance = {
  cookLunch: { from: [40, 40, 'main'], to: [35, 35, 'main'] },
  cooking: { from: [40, 40, 'main'], to: [35, 35, 'main'] },
  cookPetFood: { from: [40, 40, 'main'], to: [35, 35, 'main'] },
  vacuum: { from: [42, 42, 'heavy'], to: [37, 37, 'heavy'] },
  grocery: { from: [45, 45, 'heavy'], to: [40, 40, 'heavy'] },
  mop: { from: [42, 42, 'heavy'], to: [37, 37, 'heavy'] },
  bathroom: { from: [55, 60, 'heavy'], to: [50, 55, 'heavy'] },
};

/**
 * Built-in quests still on the values of an earlier version are moved to the current defaults, one rebalance at
 * a time (v0.2 -> v1.0 -> v1.5 -> v1.8 -> v1.9 -> v1.11). Quests a moderator has edited are left alone.
 */
export function rebalanceTask<T extends Pick<Task, 'id' | 'xp' | 'gold' | 'group'>>(task: T): T {
  let current = task;
  for (const step of [V1_REBALANCE, V15_REBALANCE, V18_REBALANCE, V19_REBALANCE, V111_REBALANCE]) {
    const change = step[current.id];
    if (!change) continue;
    const [xp, gold, group] = change.from;
    if (current.xp !== xp || current.gold !== gold || current.group !== group) continue;
    current = { ...current, xp: change.to[0], gold: change.to[1], group: change.to[2] };
  }
  return current;
}

/** Base XP / gold multiplier for each effort level of an intensity-enabled quest. */
export const INTENSITY_MULTIPLIER: Record<TaskIntensity, number> = { light: 0.5, normal: 1, heavy: 1.5 };
export const TASK_INTENSITIES: TaskIntensity[] = ['light', 'normal', 'heavy'];

/** Whether completing this quest asks for an effort level: intensity is on and it's a Moderate quest. */
export function intensityApplies(task: Pick<Task, 'group' | 'intensityEnabled'>): boolean {
  return task.group === 'main' && task.intensityEnabled === true;
}

/**
 * The quest's base XP and gold for an effort level (rounded down); skills, streaks and the "Both" split all
 * work from these. Quests without intensity always use their normal values.
 */
export function intensityBase<T extends Pick<Task, 'xp' | 'gold' | 'group' | 'intensityEnabled'>>(task: T, intensity: TaskIntensity = 'normal'): T {
  if (!intensityApplies(task) || intensity === 'normal') return task;
  const factor = INTENSITY_MULTIPLIER[intensity];
  return { ...task, xp: Math.floor(task.xp * factor), gold: Math.floor(task.gold * factor) };
}

const DEFAULT_GROUP_BY_ID = new Map(DEFAULT_TASKS.map((task) => [task.id, task.group]));
const GROUP_BY_CATEGORY: Record<TaskCategory, TaskGroup> = {
  general: 'quick',
  cleaning: 'main',
  cooking: 'main',
  shopping: 'main',
  laundry: 'main',
};

/** Group for quests saved before groups existed: the built-in's group, else a guess from its category. */
export function inferTaskGroup(task: Pick<Task, 'id' | 'category'> & { group?: unknown }): TaskGroup {
  if (task.group === 'quick' || task.group === 'main' || task.group === 'heavy') return task.group;
  return DEFAULT_GROUP_BY_ID.get(task.id) ?? GROUP_BY_CATEGORY[task.category] ?? 'main';
}

const levels = (...values: number[]) => values;

export const SKILL_POOL: SkillDefinition[] = [
  {
    id: 'speed-cleaner',
    nameKey: 'skill.speedCleaner.name',
    descriptionKey: 'skill.speedCleaner.desc',
    icon: 'sparkles',
    maxLevel: 4,
    // v1.11: gold 10/20/30/40% (was 8/16/24/32%); XP 8/16/24/32% as before.
    effect: { kind: 'category', categories: ['cleaning'], xp: levels(0.08, 0.16, 0.24, 0.32), gold: levels(0.1, 0.2, 0.3, 0.4) },
  },
  {
    id: 'master-chef',
    nameKey: 'skill.masterChef.name',
    descriptionKey: 'skill.masterChef.desc',
    icon: 'chef',
    maxLevel: 4,
    // v1.11: 15/30/45/60% (was 14/28/42/56%).
    effect: { kind: 'category', categories: ['cooking'], xp: levels(0.15, 0.3, 0.45, 0.6), gold: levels(0.15, 0.3, 0.45, 0.6) },
  },
  {
    id: 'gold-doubler',
    nameKey: 'skill.goldDoubler.name',
    descriptionKey: 'skill.goldDoubler.desc',
    icon: 'coins',
    maxLevel: 4,
    // v1.11: 6/12/18/24% (was 7/14/21/28%).
    effect: { kind: 'all', gold: levels(0.06, 0.12, 0.18, 0.24) },
  },
  {
    id: 'quick-hands',
    nameKey: 'skill.quickHands.name',
    descriptionKey: 'skill.quickHands.desc',
    icon: 'zap',
    maxLevel: 4,
    // v1.11: 12/24/36/48% XP and gold (was 15/25/35/45%).
    effect: { kind: 'group', group: 'quick', xp: levels(0.12, 0.24, 0.36, 0.48), gold: levels(0.12, 0.24, 0.36, 0.48) },
  },
  {
    id: 'team-player',
    nameKey: 'skill.teamPlayer.name',
    descriptionKey: 'skill.teamPlayer.desc',
    icon: 'hearts',
    maxLevel: 4,
    // v1.11: XP 30/60/90/120%, gold 40/80/120/160% (both were 20/40/60/80%): only 13% of quests are done together.
    effect: { kind: 'together', xp: levels(0.3, 0.6, 0.9, 1.2), gold: levels(0.4, 0.8, 1.2, 1.6) },
  },
  {
    id: 'iron-will',
    nameKey: 'skill.ironWill.name',
    descriptionKey: 'skill.ironWill.desc',
    icon: 'shirt',
    maxLevel: 4,
    // v1.11: 30/55/80/105% XP and gold (was 25/45/65/85%).
    effect: { kind: 'category', categories: ['laundry'], xp: levels(0.3, 0.55, 0.8, 1.05), gold: levels(0.3, 0.55, 0.8, 1.05) },
  },
  {
    // Errand Runner (was Shop Savvy, which covered shopping only); the id is kept so learned levels carry over.
    id: 'shop-savvy',
    nameKey: 'skill.shopSavvy.name',
    descriptionKey: 'skill.shopSavvy.desc',
    icon: 'cart',
    maxLevel: 4,
    // v1.11: 20/40/60/80% (was 25/40/55/70%).
    effect: { kind: 'category', categories: ['shopping', 'general'], xp: levels(0.2, 0.4, 0.6, 0.8), gold: levels(0.2, 0.4, 0.6, 0.8) },
  },
  {
    id: 'zen-housekeeper',
    nameKey: 'skill.zenHousekeeper.name',
    descriptionKey: 'skill.zenHousekeeper.desc',
    icon: 'lightbulb',
    maxLevel: 4,
    // XP grows with the character: 7/12/17/22% (v1.11; was 16/24/32/40%) plus 0.5/1/1.5/2% (by skill level) per
    // character level.
    effect: { kind: 'all', xp: levels(0.07, 0.12, 0.17, 0.22), xpPerCharacterLevel: levels(0.005, 0.01, 0.015, 0.02) },
  },
  {
    id: 'raid-master',
    nameKey: 'skill.raidMaster.name',
    descriptionKey: 'skill.raidMaster.desc',
    icon: 'shield',
    maxLevel: 4,
    // v1.11: 25/45/65/85% XP and gold (was XP 15/30/45/60%, gold 20/40/60/80%).
    effect: { kind: 'group', group: 'heavy', xp: levels(0.25, 0.45, 0.65, 0.85), gold: levels(0.25, 0.45, 0.65, 0.85) },
  },
  {
    id: 'steady-worker',
    nameKey: 'skill.steadyWorker.name',
    descriptionKey: 'skill.steadyWorker.desc',
    icon: 'clock',
    maxLevel: 4,
    // v1.11: 8/16/24/32% (was 9/18/27/36%).
    effect: { kind: 'group', group: 'main', xp: levels(0.08, 0.16, 0.24, 0.32), gold: levels(0.08, 0.16, 0.24, 0.32) },
  },
  {
    id: 'fortunes-favor',
    nameKey: 'skill.fortunesFavor.name',
    descriptionKey: 'skill.fortunesFavor.desc',
    icon: 'ticket',
    maxLevel: 4,
    // Extra gold on Wheel of Fortune prizes won with a Normal Ticket. Its 2 Normal Tickets per level-up went in v1.11.
    effect: { kind: 'spin_gold', gold: levels(0.2, 0.4, 0.6, 0.8) },
  },
  {
    id: 'gold-interest',
    nameKey: 'skill.goldInterest.name',
    descriptionKey: 'skill.goldInterest.desc',
    icon: 'trending',
    maxLevel: 4,
    // v1.11: 0.5/1/1.5/2% a day (was 1/2/3/4%), at most 8/16/24/32 gold (was 12/20/28/36).
    effect: { kind: 'daily_interest', values: levels(0.005, 0.01, 0.015, 0.02), caps: levels(8, 16, 24, 32) },
  },
  {
    // Tag Team (was Synergistic Streak). Done alone, the quest also pays the spouse's streak bonus gold and keeps their
    // streak going, one day shorter (see `computeRewardBreakdown`, `streakEndingOn`).
    id: 'synergistic-streak',
    nameKey: 'skill.synergy.name',
    descriptionKey: 'skill.synergy.desc',
    icon: 'link',
    maxLevel: 4,
    // v1.11: 40/70/100/130% XP and gold (was 25/50/75/100% gold, no XP); done alone it still pays the partner's streak gold.
    effect: { kind: 'spouse_streak', xp: levels(0.4, 0.7, 1, 1.3), gold: levels(0.4, 0.7, 1, 1.3) },
  },
  {
    id: 'hall-of-fame',
    nameKey: 'skill.hallOfFame.name',
    descriptionKey: 'skill.hallOfFame.desc',
    icon: 'trophy',
    maxLevel: 4,
    // Golden Tickets at every 3rd MVP day.
    effect: { kind: 'mvp_tickets', values: levels(1, 2, 3, 4) },
  },
  {
    // Seesaw: behind (or tied) in chronicle gold before the quest -> more gold; leading -> more XP instead.
    id: 'seesaw',
    nameKey: 'skill.seesaw.name',
    descriptionKey: 'skill.seesaw.desc',
    icon: 'seesaw',
    maxLevel: 4,
    // v1.11: gold while behind 10/20/30/40% (was 6/12/18/24%); XP while leading 8/16/24/32% (was 10/20/30/40%).
    effect: { kind: 'gold_position', gold: levels(0.1, 0.2, 0.3, 0.4), xp: levels(0.08, 0.16, 0.24, 0.32) },
  },
  {
    // v1.11: every quest done Monday to Friday (the quest's date, so a late entry counts for its own day).
    id: 'weekday-warrior',
    nameKey: 'skill.weekdayWarrior.name',
    descriptionKey: 'skill.weekdayWarrior.desc',
    icon: 'weekday',
    maxLevel: 4,
    effect: { kind: 'day_of_week', days: [1, 2, 3, 4, 5], xp: levels(0.07, 0.13, 0.2, 0.26), gold: levels(0.07, 0.13, 0.2, 0.26) },
  },
  {
    // v1.11: every quest done on Saturday or Sunday.
    id: 'weekend-hero',
    nameKey: 'skill.weekendHero.name',
    descriptionKey: 'skill.weekendHero.desc',
    icon: 'weekend',
    maxLevel: 4,
    effect: { kind: 'day_of_week', days: [6, 0], xp: levels(0.1, 0.2, 0.3, 0.4), gold: levels(0.1, 0.2, 0.3, 0.4) },
  },
];

/** Hall of Fame pays at every this-many MVP days in a chronicle. */
/** Hall of Fame pays on every this-many-th MVP day of a chronicle. */
export const HALL_OF_FAME_EVERY = 3;

/** A character's level in a skill (0 = not learned). */
export function skillLevel(character: Pick<Character, 'skills'>, skillId: string): number {
  return character.skills.find((skill) => skill.skillId === skillId)?.level ?? 0;
}

/** A skill's `values` entry at a level (tickets, interest rate), 0 when not learned. */
export function skillEffectValue(skill: SkillDefinition, level: number): number {
  return level > 0 ? (skill.effect.values?.[level - 1] ?? 0) : 0;
}

/** Whether a `category` or `group` skill's bonus counts for a quest of this category and task size. */
export function skillCoversQuest(skill: SkillDefinition, task: Pick<Task, 'category' | 'group'>): boolean {
  const { kind, categories, group } = skill.effect;
  if (kind === 'category') return !!categories?.includes(task.category);
  if (kind === 'group') return task.group === group;
  return false;
}

/**
 * Retired skills and their replacements (time-of-day bonuses became task-group bonuses; Lucky Charm
 * duplicated Golden Touch). Owned levels carry over, so no skill points are lost.
 */
export const SKILL_MIGRATIONS: Record<string, string> = {
  'early-bird': 'quick-hands',
  'night-owl': 'raid-master',
  'lucky-charm': 'steady-worker',
};

/** Most gold Gold Interest pays a character in one day at a skill level (0 when not learned). */
export function dailyInterestCap(level: number): number {
  const interest = SKILL_POOL.find((skill) => skill.id === 'gold-interest');
  return level > 0 ? (interest?.effect.caps?.[level - 1] ?? 0) : 0;
}

/** Streak Freezes each player gets per chronicle (they don't carry over). v1.11: 2 (was 3). */
export const STREAK_FREEZES_PER_CHRONICLE = 2;
/** Normal Tickets a heart gives the player who receives it. */
export const HEART_TICKETS = 1;
/** XP for claiming the daily Normal Ticket, and for sending the daily heart (since v1.9). */
export const DAILY_TICKET_XP = 3;
export const HEART_SENT_XP = 3;
/** Golden Tickets a chronicle winner can take instead of a new theme (from Day 1 of the next chronicle). */
export const WINNER_GOLDEN_TICKETS = 2;
/**
 * The one-time skill point refund that came with the v1.8.0 rebalance: every learned skill is unlearned once, so
 * players can spend their points again on the new values.
 */
export const SKILL_REFUND_VERSION = '1.8.0';

export function createDefaultCharacter(id: CharacterId, name: string): Character {
  return { id, name, xp: 0, gold: 0, skills: [], tickets: 0, goldenTickets: 0, ticketLevel: 1, mvpDays: 0 };
}

// ---------------------------------------------------------------------------
// Boss reward cards (v1.11)
// ---------------------------------------------------------------------------

/** What one reward card pays. Tickets and Streak Shields come whole, so a little gold evens out the rounding. */
export interface CardReward {
  goldenTickets?: number;
  tickets?: number;
  gold?: number;
  xp?: number;
  shields?: number;
}

export type BossCardKind = 'top' | 'golden' | 'bigGold' | 'tickets' | 'gold' | 'ticket' | 'xp' | 'shield' | 'small';

/** The 12 cards (kind and copies) every grid has; only the amounts grow with the boss level. */
const DECK_COPIES: [BossCardKind, number][] = [
  ['top', 1],
  ['golden', 1],
  ['bigGold', 1],
  ['tickets', 1],
  ['gold', 2],
  ['ticket', 2],
  ['xp', 2],
  ['shield', 1],
  ['small', 1],
];

/**
 * Each card kind's reward at boss levels 1–5. The ticket cards carry some gold (v1.11, with the new Wheel odds): tickets
 * are worth less, so the gold gives each card back what its tickets lost and keeps every level on 1x–3x.
 */
const CARD_REWARDS: Record<BossCardKind, CardReward[]> = {
  top: [
    { goldenTickets: 2, gold: 10 },
    { goldenTickets: 3, gold: 15 },
    { goldenTickets: 4, gold: 20 },
    { goldenTickets: 5, gold: 30 },
    { goldenTickets: 6, gold: 35 },
  ],
  golden: [
    { goldenTickets: 1, gold: 5 },
    { goldenTickets: 1, gold: 30 },
    { goldenTickets: 2, gold: 10 },
    { goldenTickets: 2, gold: 30 },
    { goldenTickets: 3, gold: 5 },
  ],
  bigGold: [{ gold: 60 }, { gold: 90 }, { gold: 120 }, { gold: 150 }, { gold: 180 }],
  tickets: [{ tickets: 2, gold: 10 }, { tickets: 3, gold: 10 }, { tickets: 4, gold: 10 }, { tickets: 5, gold: 10 }, { tickets: 6, gold: 15 }],
  gold: [{ gold: 30 }, { gold: 45 }, { gold: 60 }, { gold: 75 }, { gold: 90 }],
  ticket: [{ tickets: 1 }, { tickets: 1, gold: 10 }, { tickets: 2, gold: 5 }, { tickets: 2, gold: 15 }, { tickets: 3, gold: 10 }],
  xp: [{ xp: 40 }, { xp: 60 }, { xp: 80 }, { xp: 100 }, { xp: 120 }],
  shield: [{ shields: 1 }, { shields: 1, gold: 10 }, { shields: 2 }, { shields: 2, gold: 10 }, { shields: 3 }],
  small: [{ gold: 5 }, { gold: 5 }, { gold: 10 }, { gold: 10 }, { gold: 15 }],
};

export interface BossCard {
  kind: BossCardKind;
  reward: CardReward;
}

/** The deck at each boss level (index 0 = level 1), before the seeded shuffle. */
export const BOSS_DECKS: BossCard[][] = [0, 1, 2, 3, 4].map((level) =>
  DECK_COPIES.flatMap(([kind, copies]) => Array.from({ length: copies }, () => ({ kind, reward: CARD_REWARDS[kind][level] }))),
);

/**
 * What a card is worth in gold, to balance the decks: a Normal Ticket's average Wheel prize over the long run with the
 * v1.11 odds and bad-luck protection (14.5, simulated; was 17 at the old base jackpot), a Golden Ticket's (31.5: double
 * gold, and a miss, 18.9% of spins, refunds a Normal Ticket; was 37), 2 XP = 1 gold, a Streak Shield 30.
 */
export const CARD_GOLD_VALUE = { tickets: 14.5, goldenTickets: 31.5, xp: 0.5, shields: 30, gold: 1 } as const;

export function cardGoldValue(reward: CardReward): number {
  return (Object.keys(CARD_GOLD_VALUE) as (keyof CardReward)[]).reduce(
    (sum, key) => sum + (reward[key] ?? 0) * CARD_GOLD_VALUE[key],
    0,
  );
}
