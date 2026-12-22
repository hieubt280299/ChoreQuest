import type { Totem } from '../constants/bosses';
import type { CharacterId } from '../types';
import { shownHp, type BossFight } from './bossRaid';

/**
 * A line of the Boss screen's night scene: what the night did to the boss, or (`TODAY_KINDS`) what the twins do on the day
 * that begins. Two different days: Sulan's heal belongs to the day that just ended, Bulan's shield to the new one.
 */
export type NightChange =
  | { kind: 'heal'; who: 'boss' | 'sulan' | 'bulan'; hp: number }
  | { kind: 'frost' }
  | { kind: 'shield'; faces: CharacterId }
  | { kind: 'totem'; totem: Totem }
  | { kind: 'guards'; count: number }
  | { kind: 'twinShield' }
  | { kind: 'twinHeal' }
  | { kind: 'twinRest' };

const TODAY_KINDS: readonly NightChange['kind'][] = ['twinShield', 'twinHeal', 'twinRest'];
/** Whether a line is about the new day, not the night. */
export const isToday = (change: NightChange) => TODAY_KINDS.includes(change.kind);

/** What changed between the end of a day and the next morning (the same boss, no quest in between). */
export function nightChanges(before: BossFight, after: BossFight): NightChange[] {
  const changes: NightChange[] = [];
  const heal = (who: 'boss' | 'sulan' | 'bulan', from: number, to: number) => {
    const hp = shownHp(to) - shownHp(from);
    if (hp > 0) changes.push({ kind: 'heal', who, hp });
  };
  if (before.twins && after.twins) {
    heal('sulan', before.twins.a, after.twins.a);
    heal('bulan', before.twins.b, after.twins.b);
    if (after.twins.a > 0 && after.twins.b > 0) {
      changes.push({ kind: after.twinShield ? 'twinShield' : after.twinHeal ? 'twinHeal' : 'twinRest' });
    }
  } else {
    heal('boss', before.hp, after.hp);
  }
  if ((after.frost ?? 0) > (before.frost ?? 0)) changes.push({ kind: 'frost' });
  if (after.shieldFaces && after.shieldFaces !== before.shieldFaces) changes.push({ kind: 'shield', faces: after.shieldFaces });
  for (const totem of after.totems ?? []) if (!before.totems?.includes(totem)) changes.push({ kind: 'totem', totem });
  const guards = (after.guards?.length ?? 0) - (before.guards?.length ?? 0);
  if (guards > 0) changes.push({ kind: 'guards', count: guards });
  return changes;
}
