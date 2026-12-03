import type { CharacterId, Completer } from '../types';

/** Both characters, husband first: the order they're always shown and processed in. */
export const CHARACTER_IDS: readonly CharacterId[] = ['husband', 'wife'];

/** The other character of the couple. */
export const spouseOf = (id: CharacterId): CharacterId => (id === 'husband' ? 'wife' : 'husband');

/** Who a quest's rewards go to: both players for a "Both" quest, otherwise the one who did it. */
export const recipientsOf = (completer: Completer): CharacterId[] => (completer === 'both' ? [...CHARACTER_IDS] : [completer]);
