import type { CharacterId, GameState, SockMatchBest } from '../types';

/** Sock Match: 16 face-down cards hiding 8 pairs of socks. Match them all as fast as you can. */
export const SOCK_PAIRS = 8;
/** How long two different socks stay face up before turning back. */
export const SOCK_MISMATCH_MS = 800;

/**
 * A shuffled deck: each sock design (0-7) twice, in random order. Shuffled on the phone before a game (Fisher-Yates);
 * nothing random is ever saved, only the finished score.
 */
export function sockDeck(random: () => number = Math.random): number[] {
  const deck = Array.from({ length: SOCK_PAIRS * 2 }, (_, index) => index % SOCK_PAIRS);
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const pick = Math.floor(random() * (index + 1));
    [deck[index], deck[pick]] = [deck[pick], deck[index]];
  }
  return deck;
}

/** A finished game beats the best one: faster, or as fast in fewer moves. */
export function beatsBest(best: SockMatchBest | undefined, ms: number, moves: number): boolean {
  if (!best) return true;
  return ms < best.bestMs || (ms === best.bestMs && moves < best.moves);
}

/**
 * Saves a finished game as the player's best if it beats it (unchanged otherwise). A game needs at least one move per
 * pair, and a positive time.
 */
export function saveSockMatchOnState(state: GameState, characterId: CharacterId, ms: number, moves: number, now: number): GameState {
  if (!Number.isFinite(ms) || ms <= 0 || !Number.isInteger(moves) || moves < SOCK_PAIRS) return state;
  const best = state.sockMatch?.[characterId];
  if (!beatsBest(best, Math.round(ms), moves)) return state;
  return { ...state, sockMatch: { ...state.sockMatch, [characterId]: { bestMs: Math.round(ms), moves, at: now } } };
}

/** "0:42" / "1:05" from milliseconds (whole seconds, rounded down). */
export function formatMatchTime(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
