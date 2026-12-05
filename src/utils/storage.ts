// Device storage (localStorage) that never throws. It can be unavailable (private mode, storage turned off) or full, and
// every caller treats that the same way: reads see nothing, writes are skipped, and the app keeps working for the session.

/** The stored string, or null when it's missing or storage can't be read. */
export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Stores a string; false when storage can't be written (the value then lasts only for this session). */
export function writeStorage(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** Forgets a stored value (nothing to do if storage can't be reached). */
export function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage unavailable: nothing was kept.
  }
}

/** A stored JSON value, or null when it's missing, unreadable or not valid JSON. Callers still check its shape. */
export function readJson(key: string): unknown {
  const raw = readStorage(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
