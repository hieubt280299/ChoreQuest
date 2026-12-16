import { CircleInfo, Sword } from 'pixelarticons/react';
import { useLanguage } from '../../context/LanguageContext';
import type { BossId } from '../../types';
import type { TranslationKey } from '../../utils/i18n';
import { Icon } from '../ui/Icon';
import { Tooltip } from '../ui/Tooltip';
import { weaknessLabel } from './weakness';

/**
 * The (i) next to the boss's name on the Boss screen: what it's weak to, its strength, how to counter it, and the goal.
 * Opens on hover or tap, like the other info buttons.
 */
export function BossInfo({ boss, level }: { boss: BossId; level?: number }) {
  const { t } = useLanguage();
  const weakness = weaknessLabel(boss, t);
  return (
    <Tooltip
      label={<Icon as={CircleInfo} size={24} className="text-parchment-300" />}
      ariaLabel={t('raid.info.label', { boss: t(`boss.${boss}` as TranslationKey) })}
      triggerClassName="px-hit align-middle"
      content={
        <span className="block max-w-[18rem] space-y-1.5 text-left normal-case">
          <span className="block font-extrabold uppercase">
            {t(`boss.${boss}` as TranslationKey)}
            {level ? ` · ${t('raid.level', { level })}` : ''}
          </span>
          <span className="flex items-start gap-1.5">
            <Icon as={Sword} size={12} className="mt-1 text-ember-500" />
            <span>{t('raid.info.weakness', { weakness })}</span>
          </span>
          <span className="block">{t(`raid.info.${boss}.strength` as TranslationKey, { weakness })}</span>
          <span className="block text-wood-700">{t(`raid.info.${boss}.counter` as TranslationKey, { weakness })}</span>
          <span className="block text-wood-700">{t('raid.info.goal')}</span>
        </span>
      }
    />
  );
}
