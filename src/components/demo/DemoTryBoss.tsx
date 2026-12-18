import { Sword } from 'pixelarticons/react';
import { useState } from 'react';
import { BOSS_ORDER, MAX_BOSS_LEVEL } from '../../constants/bosses';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { BossId, BossLevel } from '../../types';
import { weekStart } from '../../utils/bossRaid';
import { addDays, parseDateKey } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

const LEVELS = Array.from({ length: MAX_BOSS_LEVEL }, (_, index) => (index + 1) as BossLevel);

function Choices<T extends string | number>({
  label,
  options,
  value,
  onChange,
  text,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  text: (value: T) => string;
}) {
  return (
    <div>
      <p className="mb-2 text-base font-extrabold uppercase tracking-wide text-wood-700">{label}</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <Button
            key={option}
            role="radio"
            aria-checked={option === value}
            variant={option === value ? 'primary' : 'secondary'}
            className="min-h-11 !px-3 !text-base"
            onClick={() => onChange(option)}
          >
            {text(option)}
          </Button>
        ))}
      </div>
    </div>
  );
}

/**
 * Demo only ("Try a boss", v1.11): bring any boss at any level this week, at full HP, and show its fight as on any day
 * of the week, so each boss's look and strength can be checked without waiting for the rotation. "Beat this week's
 * boss" below then beats it, for the victory screen and the reward cards.
 */
export function DemoTryBoss() {
  const { t, locale } = useLanguage();
  const { today, bossDay, bossNow, tryDemoBoss, previewBossDay } = useGame();
  // Start from this week's boss, so coming back here shows what's on.
  const [boss, setBoss] = useState<BossId>(bossNow?.raid.boss ?? BOSS_ORDER[0]);
  const [level, setLevel] = useState<BossLevel>(bossNow?.raid.level ?? 1);
  const [error, setError] = useState<TranslationKey | null>(null);
  const week = weekStart(today);
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });

  return (
    <div className="mt-5 space-y-4 border-t-2 border-ink/10 pt-4">
      <div>
        <p className="text-lg font-extrabold uppercase text-brick-600">{t('settings.demoTryBoss')}</p>
        <p className="text-sm text-wood-600">{t('settings.demoTryBossHint')}</p>
      </div>
      <Choices label={t('settings.demoBossPick')} options={BOSS_ORDER} value={boss} onChange={setBoss} text={(id) => t(`boss.${id}` as TranslationKey)} />
      <Choices label={t('settings.demoLevelPick')} options={LEVELS} value={level} onChange={setLevel} text={String} />
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = tryDemoBoss(boss, level);
          setError(result.ok ? null : result.error);
        }}
      >
        <Icon as={Sword} size={24} />
        {t('settings.demoTryBossStart')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
      <div className="space-y-2">
        <Choices
          label={t('settings.demoBossDay')}
          options={days}
          value={bossDay}
          onChange={(day) => previewBossDay(day === today ? null : day)}
          text={(day) => weekday.format(parseDateKey(day))}
        />
        <p className="text-sm text-wood-600">{t('settings.demoBossDayHint')}</p>
      </div>
    </div>
  );
}
