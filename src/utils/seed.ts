// Seeded randomness: every device must pick the same Lucky Quest, boss totem or card shuffle, so random picks are worked
// out from stable text (a date, a week, a quest id) instead of Math.random.

/** FNV-1a: a small, stable 32-bit string hash. */
export function hashString(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value;
}

/** A number in [0, 1) from a text seed, the same on every device. */
export function seededUnit(text: string): number {
  return seededRandom(hashString(text))();
}

/** A small seeded random generator (mulberry32): numbers in [0, 1), the same sequence for the same seed. */
export function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle of a copy of `items`, seeded from text. */
export function seededShuffle<T>(items: readonly T[], seedText: string): T[] {
  const random = seededRandom(hashString(seedText));
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const pick = Math.floor(random() * (index + 1));
    [result[index], result[pick]] = [result[pick], result[index]];
  }
  return result;
}
