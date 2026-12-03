import { Gift } from 'pixelarticons/react';
import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useThemeScope } from '../../hooks/useTheme';
import { formatDay } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { activeTrial } from '../../utils/trials';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { CharacterAvatar } from '../ui/CharacterAvatar';
import { Icon } from '../ui/Icon';

const hiddenKey = (trialId: string, scope: string) => `chorequest.trialBanner.${trialId}.${scope}`;

function readHidden(key: string | null): boolean {
  if (!key) return false;
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/** While a cosmetic trial runs: what's free and until when, with a shortcut to the Wardrobe. Hidden per device once closed. */
export function TrialBanner({ onOpenWardrobe }: { onOpenWardrobe: () => void }) {
  const { t, locale } = useLanguage();
  const { today, activeCharacter } = useGame();
  const scope = useThemeScope();
  const trial = activeTrial(today);
  const key = trial && scope ? hiddenKey(trial.id, scope) : null;
  const [hidden, setHidden] = useState(() => readHidden(key));
  useEffect(() => setHidden(readHidden(key)), [key]);
  if (!trial || hidden) return null;

  const hide = () => {
    setHidden(true);
    try {
      if (key) localStorage.setItem(key, '1');
    } catch {
      // Storage unavailable: it shows again on the next launch.
    }
  };

  return (
    <Card tone="ember" className="flex flex-wrap items-center gap-3 p-4">
      <span className="flex items-end gap-1">
        <Icon as={Gift} size={36} className="text-brick-700" />
        <CharacterAvatar id={activeCharacter} avatar={trial.avatars[activeCharacter]} scale={2} framed={false} />
      </span>
      <div className="min-w-[12rem] flex-1">
        <p className="text-lg font-extrabold uppercase leading-tight">{t(`trial.${trial.theme}.title` as TranslationKey)}</p>
        <p className="text-base">{t(`trial.${trial.theme}.banner` as TranslationKey, { date: formatDay(trial.to, locale, false) })}</p>
      </div>
      <div className="flex w-full gap-3 sm:w-auto">
        <Button className="flex-1 sm:flex-none" onClick={onOpenWardrobe}>
          {t('cosmetics.title')}
        </Button>
        <Button className="flex-1 sm:flex-none" variant="secondary" onClick={hide}>
          {t('trial.hide')}
        </Button>
      </div>
    </Card>
  );
}
