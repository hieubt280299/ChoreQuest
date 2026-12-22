// Boss reward cards (v1.11): a beaten boss opens one shared grid of 12 face-down cards for the couple. Each player
// flips 2 (whoever dealt the most damage 3); a flip pays at once. When the next boss arrives, flips left are made at random.
// Each flip keeps what it paid, so the gold race can replay it without a new kind of event (`cardEvents`).

import { BOSS_CARD_COUNT, BOSS_FLIPS, MOST_DAMAGE_FLIPS } from '../constants/bosses';
import { BOSS_DECKS, type BossCard, type CardReward } from '../constants/gameRules';
import { CHARACTER_IDS, spouseOf } from '../constants/characters';
import type { CardEvent, CardFlip, CharacterId, GameState, LevelUpReward, RaidWeek } from '../types';
import { grantRewards, parseDateKey } from './calculations';
import { onBreak } from './chronicleBreak';
import type { TranslationKey } from './i18n';
import { seededShuffle } from './seed';

/** A won boss week's 12 cards in grid order: its level's deck, shuffled from the week and the boss (never reshuffled). */
export function cardDeck(raid: Pick<RaidWeek, 'week' | 'boss' | 'level'>): BossCard[] {
  return seededShuffle(BOSS_DECKS[(raid.level ?? 1) - 1], `${raid.week}|${raid.boss}|cards`);
}

/**
 * Flips a player gets for a won boss: 2, or 3 for whoever dealt the most damage (both players on a tie). A win recorded
 * before `mostDamage` was kept has none: its last hitter keeps the 3rd flip they had then.
 */
export function flipsAllowed(raid: RaidWeek, characterId: CharacterId): number {
  const extra = raid.result?.mostDamage ?? raid.result?.lastHit;
  return extra?.includes(characterId) ? MOST_DAMAGE_FLIPS : BOSS_FLIPS;
}

export function flipsLeft(raid: RaidWeek, characterId: CharacterId): number {
  if (raid.result?.outcome !== 'won') return 0;
  const used = (raid.flips ?? []).filter((flip) => flip.by === characterId).length;
  return Math.max(0, flipsAllowed(raid, characterId) - used);
}

/** Every card turns over once neither player has flips left; the ones nobody took are dimmed. */
export function gridRevealed(raid: RaidWeek): boolean {
  return CHARACTER_IDS.every((id) => flipsLeft(raid, id) === 0);
}

/** The grid that can still be flipped or looked at: the newest boss, if it was beaten (until the next boss arrives). */
export function openGrid(state: Pick<GameState, 'raids'>): RaidWeek | null {
  const latest = state.raids?.find((raid) => raid.boss);
  return latest?.result?.outcome === 'won' ? latest : null;
}

/**
 * Pays one card to a player: tickets and Streak Shields as they are, gold and XP like a quest's (owed XP first, level-ups
 * pay as usual). Returns what the flip keeps (`gold`, `xp`) and any level-up.
 */
function payCard(
  state: GameState,
  characterId: CharacterId,
  reward: CardReward,
): { state: GameState; paid: Pick<CardFlip, 'gold' | 'xp'>; levelUps: LevelUpReward[] } {
  const gold = reward.gold ?? 0;
  const xp = reward.xp ?? 0;
  const granted =
    gold > 0 || xp > 0
      ? grantRewards(state.characters, {
          [characterId]: { xp, gold },
          [spouseOf(characterId)]: { xp: 0, gold: 0 },
        } as Record<CharacterId, { xp: number; gold: number }>)
      : { characters: state.characters, levelUps: [] };
  const character = granted.characters[characterId];
  const characters = {
    ...granted.characters,
    [characterId]: {
      ...character,
      tickets: character.tickets + (reward.tickets ?? 0),
      goldenTickets: character.goldenTickets + (reward.goldenTickets ?? 0),
    },
  };
  const shields = reward.shields ?? 0;
  const streakShields = shields > 0 ? { ...state.streakShields, [characterId]: (state.streakShields?.[characterId] ?? 0) + shields } : state.streakShields;
  return {
    state: { ...state, characters, streakShields },
    paid: { ...(gold > 0 ? { gold } : {}), ...(xp > 0 ? { xp } : {}) },
    levelUps: granted.levelUps,
  };
}

/** Records a flip of card `index` on the raid at `raidIndex` and pays it. */
function flipOn(state: GameState, raidIndex: number, characterId: CharacterId, index: number, date: string, at: number, auto: boolean) {
  const raid = state.raids[raidIndex];
  const card = cardDeck(raid)[index];
  const { state: paid, paid: amounts, levelUps } = payCard(state, characterId, card.reward);
  const flip: CardFlip = { index, by: characterId, at, date, ...amounts, ...(auto ? { auto: true as const } : {}) };
  const raids = paid.raids.map((item, at2) => (at2 === raidIndex ? { ...item, flips: [...(item.flips ?? []), flip] } : item));
  return { state: { ...paid, raids }, levelUps };
}

/**
 * A player flips card `index` of the open grid: it turns face up for both, with their name, and pays at once. Not on a
 * break day (cards pay gold and XP); a card the partner just took is refused (`raid.error.cardTaken`).
 */
export function flipCardOnState(
  state: GameState,
  characterId: CharacterId,
  index: number,
  today: string,
  now: number,
): GameState | TranslationKey {
  if (onBreak(state, today)) return 'break.error.closed';
  const grid = openGrid(state);
  if (!grid || !Number.isInteger(index) || index < 0 || index >= BOSS_CARD_COUNT) return 'raid.error.noCards';
  if (flipsLeft(grid, characterId) <= 0) return 'raid.error.noFlips';
  if ((grid.flips ?? []).some((flip) => flip.index === index)) return 'raid.error.cardTaken';
  return flipOn(state, state.raids.indexOf(grid), characterId, index, today, now, false).state;
}

/**
 * Cards left on grids whose next boss has arrived are flipped at random (seeded from the week and the player, marked
 * `auto`) and paid. They're dated the new boss's Monday, or Day 1 of the running chronicle if that Monday belonged to an
 * earlier one; during a break they wait for Day 1, so their gold always lands in the running chronicle.
 */
export function autoFlipExpired(state: GameState, today: string): GameState {
  const raids = state.raids ?? [];
  if (!raids.some((raid) => raid.result?.outcome === 'won')) return state;
  if (onBreak(state, today)) return state;
  let next = state;
  // Oldest first, so XP and level-ups land in time order.
  for (let index = raids.length - 1; index >= 0; index -= 1) {
    const raid = next.raids[index];
    if (raid.result?.outcome !== 'won' || gridRevealed(raid)) continue;
    let newer: RaidWeek | undefined;
    for (let later = index - 1; later >= 0; later -= 1) {
      if (next.raids[later].boss) {
        newer = next.raids[later];
        break;
      }
    }
    if (!newer) continue;
    const date = newer.week > next.chronicle.startDate ? newer.week : next.chronicle.startDate;
    const at = parseDateKey(date).getTime();
    for (const id of CHARACTER_IDS) {
      const left = flipsLeft(next.raids[index], id);
      if (left === 0) continue;
      const taken = new Set((next.raids[index].flips ?? []).map((flip) => flip.index));
      const free = Array.from({ length: BOSS_CARD_COUNT }, (_, card) => card).filter((card) => !taken.has(card));
      for (const card of seededShuffle(free, `${raid.week}|${id}|auto`).slice(0, left)) {
        next = flipOn(next, index, id, card, date, at, true).state;
      }
    }
  }
  return next;
}

/** Card flips that paid gold or XP, as in-memory events for the gold race and the day log (never stored). */
export function cardEvents(raids: RaidWeek[] | undefined): CardEvent[] {
  const events: CardEvent[] = [];
  for (const raid of raids ?? []) {
    for (const flip of raid.flips ?? []) {
      if (!flip.gold && !flip.xp) continue;
      events.push({
        id: `card-${raid.week}-${flip.index}`,
        type: 'card',
        characterId: flip.by,
        date: flip.date,
        timestamp: flip.at,
        gold: flip.gold ?? 0,
        xp: flip.xp ?? 0,
      });
    }
  }
  return events;
}
