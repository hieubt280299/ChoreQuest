import { BOSS_WEAKNESS } from '../../constants/bosses';
import type { BossId } from '../../types';
import type { TranslationKey } from '../../utils/i18n';

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** What a boss is weak to, e.g. "Heavy", "Cleaning" or "Shopping and General" (the chip adds "quests"). */
export function weaknessLabel(boss: BossId, t: Translate): string {
  const { group, categories = [] } = BOSS_WEAKNESS[boss];
  if (group) return t(`group.short.${group}` as TranslationKey);
  const names = categories.map((category) => t(`category.${category}` as TranslationKey));
  return names.length > 1 ? t('skills.targetBoth', { first: names[0], second: names[1] }) : names[0];
}
