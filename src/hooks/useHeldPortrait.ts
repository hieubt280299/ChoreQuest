import { useSyncExternalStore } from 'react';
import type { AvatarId, CharacterId } from '../types';

// The top bar's portrait keeps the old avatar while the one just unlocked flies to it.
let held: { id: CharacterId; avatar: AvatarId } | null = null;
const listeners = new Set<() => void>();

/** Keep showing this avatar in the top bar until `holdPortrait(null)`. */
export function holdPortrait(next: typeof held) {
  held = next;
  listeners.forEach((listener) => listener());
}

/** The avatar the top bar shows for this character instead of the one it wears, if one is held. */
export function useHeldPortrait(id: CharacterId): AvatarId | undefined {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => held,
  );
  return current?.id === id ? current.avatar : undefined;
}
