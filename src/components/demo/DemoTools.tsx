import { DoorClosed, Hourglass, Lock, Shield, Sword, Trophy, Unlock } from 'pixelarticons/react';
import { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../hooks/useTheme';
import type { TranslationKey } from '../../utils/i18n';
import { themeAvailable } from '../../utils/trials';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

// The demo's tools (demo mode only), on the Demo mode tab: end the Chronicle with a sample month, try a break, beat
// this week's boss, get a Streak Shield, unlock
// the whole Wardrobe. Try a boss is in DemoTryBoss.

/** Demo only: end the chronicle with a month of sample quests, to see its results right away. */
export function FinishDemoChronicle() {
  const { t } = useLanguage();
  const { finishDemoChronicle } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t('settings.demoFinishHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = finishDemoChronicle();
          setError(result.ok ? null : result.error);
        }}
      >
        <Icon as={Trophy} size={24} />
        {t('settings.demoFinish')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/** Demo only: beat this week's boss with sample quests, to try the victory screen and the reward cards (v1.11). */
export function DemoBoss() {
  const { t } = useLanguage();
  const { beatDemoBoss } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t('settings.demoBossHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = beatDemoBoss();
          setError(result.ok ? null : result.error);
        }}
      >
        <Icon as={Sword} size={24} />
        {t('settings.demoBoss')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/**
 * Demo only: this week's boss escapes, shown as last week's boss not beaten by Sunday, so this week is the quiet week
 * after an escape (v1.11).
 */
export function DemoEscape() {
  const { t } = useLanguage();
  const { escapeDemoBoss } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t('settings.demoEscapeHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = escapeDemoBoss();
          setError(result.ok ? null : result.error);
        }}
      >
        <Icon as={DoorClosed} size={24} />
        {t('settings.demoEscape')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/**
 * Demo only: a Streak Shield for the player you're playing as (and a 3-day streak if none needs one yet), so the Today
 * card offers it right away (v1.11).
 */
export function DemoShield() {
  const { t } = useLanguage();
  const { getDemoShield, shieldsOwned, activeCharacter } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  const [given, setGiven] = useState(false);
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t('settings.demoShieldHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = getDemoShield();
          setError(result.ok ? null : result.error);
          setGiven(result.ok);
        }}
      >
        <Icon as={Shield} size={24} />
        {t('settings.demoShield')}
      </Button>
      {given && !error && (
        <p className="text-base font-bold text-moss-700" role="status">
          {t('settings.demoShieldDone', { count: shieldsOwned(activeCharacter) })}
        </p>
      )}
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/**
 * Demo only: every theme and avatar can be worn from the Wardrobe; the same button locks them again and puts back what was
 * worn before, if what's worn now is locked again (v1.11).
 */
export function DemoWardrobe() {
  const { t } = useLanguage();
  const { state, today, setDemoUnlock } = useGame();
  const { theme, setTheme } = useTheme();
  const [error, setError] = useState<TranslationKey | null>(null);
  const { demoUnlock, ...cosmetics } = state.cosmetics;
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t(demoUnlock ? 'settings.demoLockHint' : 'settings.demoUnlockHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = setDemoUnlock(!demoUnlock, theme);
          setError(result.ok ? null : result.error);
          if (result.ok && demoUnlock && !themeAvailable(cosmetics, theme, today)) setTheme(demoUnlock.theme);
        }}
      >
        <Icon as={demoUnlock ? Lock : Unlock} size={24} />
        {t(demoUnlock ? 'settings.demoLock' : 'settings.demoUnlock')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/**
 * Demo only: check a break from both ends. "Try a break" ends the chronicle and starts a short break; during it, "End the
 * break now" starts the new chronicle today.
 */
export function DemoBreak() {
  const { t } = useLanguage();
  const { onBreak, startDemoBreak, endDemoBreak } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t(onBreak ? 'settings.demoEndBreakHint' : 'settings.demoBreakHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = onBreak ? endDemoBreak() : startDemoBreak();
          setError(result.ok ? null : result.error);
        }}
      >
        <Icon as={Hourglass} size={24} />
        {t(onBreak ? 'settings.demoEndBreak' : 'settings.demoBreak')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}
