import type { BossId, TaskCategory, TaskGroup } from '../types';

// Weekly Boss Raid (v1.11): who comes, how strong, and the numbers behind each strength. The fight itself is in
// utils/bossRaid.ts. Values come from the balance check in docs/updates/UPDATE_v1.11.0.md.

/** The order bosses come in. The Snow Golem only comes in winter (a boss week starting in December–February). */
export const BOSS_ORDER: readonly BossId[] = ['golem', 'dragon', 'twins', 'ogre', 'goblin'];
export const WINTER_BOSS: BossId = 'golem';
export const WINTER_MONTHS: readonly number[] = [11, 0, 1];

/** The very first boss week (a Monday): v1.11 ships on 2026-12-26. */
export const FIRST_BOSS_WEEK = '2026-12-28';

/** What each boss is weak to: its quests deal double damage. */
export const BOSS_WEAKNESS: Record<BossId, { categories?: TaskCategory[]; group?: TaskGroup }> = {
  golem: { group: 'heavy' },
  dragon: { categories: ['cleaning'] },
  twins: { categories: ['laundry'] },
  ogre: { categories: ['cooking'] },
  goblin: { categories: ['shopping', 'general'] },
};

/** Each boss's HP factor: it makes a boss with a strength as hard as one with only a weakness. */
export const BOSS_FACTOR: Record<BossId, number> = { golem: 0.92, dragon: 0.92, twins: 0.7, ogre: 0.98, goblin: 0.64 };

/** Max HP at boss levels 1–5, as a share of level 1's. */
export const BOSS_LEVEL_HP = [1, 1.125, 1.25, 1.375, 1.5] as const;
export const MAX_BOSS_LEVEL = 5;
/** Max HP = round(this × usual week × factor × level HP × Chronicle days ÷ 7). */
export const BOSS_HP_SHARE = 0.75;
/** The usual week is the average over this many earlier boss weeks. */
export const USUAL_WEEKS = 4;
/** A usual week before the household has a full week of play. */
export const DEFAULT_USUAL_WEEK = 500;
/** How far back a usual week may look for weeks with Chronicle days (the quest log keeps 120 days). */
export const USUAL_WEEK_LOOKBACK = 12;

/** Damage multipliers: the boss's weakness, the Lucky Quest, a quest done together. */
export const WEAKNESS_MULTIPLIER = 2;
export const LUCKY_MULTIPLIER = 2;
export const BOTH_MULTIPLIER = 1.5;

/** Boss weeks kept: as long as quest logs (120 days), so a chronicle's gold race can still replay its card flips. */
export const RAID_WEEKS_KEPT = 18;

// --- Strengths --------------------------------------------------------------------------------------------------

/** Snow Golem: a frost layer each midnight, up to 5, each cutting damage by 10%. A Heavy quest melts them all. */
export const FROST_MAX = 5;
export const FROST_CUT = 0.1;

/** Dust Dragon: the shielded player's hits deal ×0.5, the other player's ×1.25. */
export const WARD_SHIELDED = 0.5;
export const WARD_EXPOSED = 1.25;

/** Mold Slime Twins: A heals B at the end of these days (`getDay()`); B shields A on the others but Sunday. */
export const TWIN_HEAL_DAYS: readonly number[] = [1, 3, 5];
export const TWIN_SHIELD_DAYS: readonly number[] = [2, 4, 6];
export const TWIN_HEAL = 0.2;
export const TWIN_SHIELD = 0.2;
/** A twin left alone takes this much less from every hit and heals this share of its max HP each midnight. */
export const ENRAGE_CUT = 0.2;
export const ENRAGE_HEAL = 0.2;

/** Hungry Ogre: one new totem each midnight, up to 3. */
export type Totem = 'healing' | 'wind' | 'shield';
export const TOTEMS: readonly Totem[] = ['healing', 'wind', 'shield'];
export const TOTEM_HEAL = 0.05;
export const WIND_MISS_CHANCE = 0.5;
export const TOTEM_SHIELD_CUT = 0.5;
/** Every this-many-th quest done alone in a week breaks the oldest totem (as does every Both quest). */
export const SOLO_TOTEM_BREAK = 6;

/** Clutter Goblin: 2 guards each midnight, up to 4 standing, each with 4–6% of the goblin's max HP. */
export const GUARDS_PER_NIGHT = 2;
export const GUARDS_MAX = 4;
export const GUARD_HP_MIN = 0.04;
export const GUARD_HP_SPREAD = 0.02;

// --- Reward cards ------------------------------------------------------------------------------------------------

export const BOSS_CARD_COUNT = 12;
/** Flips each player gets after a win, and the last hitter's. */
export const BOSS_FLIPS = 2;
export const LAST_HIT_FLIPS = 3;
