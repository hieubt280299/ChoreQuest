import { HUSBAND_AVATAR_ROWS, WIFE_AVATAR_ROWS } from '../assets/avatarSprites';
import { KNIGHT, MAGE } from '../assets/sprites';
import { CHARACTER_IDS } from '../constants/characters';
import { AVATARS } from '../constants/cosmetics';
import type { AvatarId, CharacterId, GameState, HeroPairsBest } from '../types';

/**
 * Hero Pairs: 16 face-down cards hiding 8 pairs of heroes (the game's avatars). Match them all as fast as you can.
 * Each game picks its 8 heroes from all 36 avatars, unlocked or not.
 */
export const HERO_PAIRS = 8;
/** How long two different heroes stay face up before turning back. */
export const PAIRS_MISMATCH_MS = 800;

/** A hero on a card: the character it belongs to (Ranger and Courier exist for both, with different art) and the avatar. */
export interface PairsHero {
  characterId: CharacterId;
  avatar: AvatarId;
}

/** Every avatar of both characters, the defaults included. */
export const PAIRS_HEROES: PairsHero[] = CHARACTER_IDS.flatMap((characterId) =>
  AVATARS[characterId].map((avatar) => ({ characterId, avatar })),
);

const ROWS: Record<CharacterId, Partial<Record<AvatarId, readonly string[]>>> = {
  husband: { knight: KNIGHT[0], ...HUSBAND_AVATAR_ROWS },
  wife: { mage: MAGE[0], ...WIFE_AVATAR_ROWS },
};

// Outline, skin, highlight and transparency say nothing about an outfit.
const NEUTRAL = new Set(['.', 'k', 'F', 'f', 'w']);

/** Palette characters (sprites.ts) grouped into colour families, so two shades of brown count as the same colour. */
const FAMILIES: Record<string, string> = Object.fromEntries(
  Object.entries({
    brown: '12BbLlW;:/',
    red: '89RrXx',
    white: '05#@|CcSsdgG',
    green: 'Hh+=e',
    blue: '67!?',
    purple: 'Pp&$',
    yellow: 'Yy*4OQ%',
    orange: '3~^EAao',
    pink: '<>i',
  }).flatMap(([family, pixels]) => [...pixels].map((pixel) => [pixel, family])),
);

/** A hero's main outfit colour family: the one its sprite uses most, outline and skin aside. */
export function mainColour(hero: PairsHero): string {
  const counts = new Map<string, number>();
  for (const pixel of (ROWS[hero.characterId][hero.avatar] ?? []).join('')) {
    if (NEUTRAL.has(pixel)) continue;
    const family = FAMILIES[pixel] ?? pixel;
    counts.set(family, (counts.get(family) ?? 0) + 1);
  }
  let best = '';
  for (const [family, count] of counts) if (count > (counts.get(best) ?? 0)) best = family;
  return best;
}

const shuffle = <T>(items: T[], random: () => number): T[] => {
  const list = [...items];
  for (let index = list.length - 1; index > 0; index -= 1) {
    const pick = Math.floor(random() * (index + 1));
    [list[index], list[pick]] = [list[pick], list[index]];
  }
  return list;
};

/**
 * A new game, shuffled on the phone (nothing random is ever saved, only the finished score): 8 heroes with different main
 * outfit colours where possible, so pairs are told apart by more than small details, and the 16 cards as indexes into
 * them (each twice).
 */
export function heroDeck(random: () => number = Math.random): { heroes: PairsHero[]; deck: number[] } {
  const heroes: PairsHero[] = [];
  const colours = new Set<string>();
  const pool = shuffle(PAIRS_HEROES, random);
  for (const hero of pool) {
    if (heroes.length === HERO_PAIRS) break;
    if (colours.has(mainColour(hero))) continue;
    colours.add(mainColour(hero));
    heroes.push(hero);
  }
  // Not enough different colours: fill up with any heroes not picked yet.
  for (const hero of pool) {
    if (heroes.length === HERO_PAIRS) break;
    if (!heroes.includes(hero)) heroes.push(hero);
  }
  const deck = shuffle(
    Array.from({ length: HERO_PAIRS * 2 }, (_, index) => index % HERO_PAIRS),
    random,
  );
  return { heroes, deck };
}

/** A finished game beats the best one: faster, or as fast in fewer moves. */
export function beatsBest(best: HeroPairsBest | undefined, ms: number, moves: number): boolean {
  if (!best) return true;
  return ms < best.bestMs || (ms === best.bestMs && moves < best.moves);
}

/**
 * Saves a finished game as the player's best if it beats it (unchanged otherwise). A game needs at least one move per
 * pair, and a positive time.
 */
export function saveHeroPairsOnState(state: GameState, characterId: CharacterId, ms: number, moves: number, now: number): GameState {
  if (!Number.isFinite(ms) || ms <= 0 || !Number.isInteger(moves) || moves < HERO_PAIRS) return state;
  const best = state.heroPairs?.[characterId];
  if (!beatsBest(best, Math.round(ms), moves)) return state;
  return { ...state, heroPairs: { ...state.heroPairs, [characterId]: { bestMs: Math.round(ms), moves, at: now } } };
}

/** "0:42" / "1:05" from milliseconds (whole seconds, rounded down). */
export function formatMatchTime(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
