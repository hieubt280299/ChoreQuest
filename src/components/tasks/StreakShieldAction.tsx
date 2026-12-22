import { Fire, Shield } from 'pixelarticons/react';
import { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { TranslationKey } from '../../utils/i18n';
import { taskName } from '../../utils/taskNames';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';

/**
 * The Streak Shield on the Quests tab (v1.11), above the search: "Use Streak Shield (n)" while the player owns one,
 * hasn't used one today and has a 3+ day streak not done yet today; once used, "Shield up: n streaks safe today" counts the
 * ones still not done (the azure rows below), then says all are safe. It
 * always asks first, listing the streaks it will keep and that it can't be taken back. Not in the Yesterday view.
 */
export function StreakShieldAction() {
  const { t, language } = useLanguage();
  const { state, activeCharacter, canActAs, shieldsOwned, shieldUsedToday, shieldableStreaks, shieldedStreaks, activateStreakShield } = useGame();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);
  const shields = shieldsOwned(activeCharacter);
  const keepable = shieldableStreaks(activeCharacter);
  const usedToday = shieldUsedToday(activeCharacter);
  const offer = canActAs(activeCharacter) && shields > 0 && !usedToday && keepable.length > 0;

  if (usedToday) {
    const safe = shieldedStreaks(activeCharacter).length;
    return (
      // The same azure as the shielded quests below, so the two read as one thing.
      <p className="shield-banner shield-sheen relative isolate flex items-center gap-3 overflow-hidden px-3 py-2 text-base font-extrabold leading-tight" role="status">
        <span aria-hidden className="shield-emblem fx-pop h-9 w-9 shrink-0">
          <Icon as={Shield} size={24} />
        </span>
        {safe === 0 ? t('shield.doneAll') : safe === 1 ? t('shield.doneOne') : t('shield.done', { count: safe })}
      </p>
    );
  }
  if (!offer) return null;
  const confirm = () => {
    const result = activateStreakShield(activeCharacter);
    setError(result.ok ? null : result.error);
    setOpen(false);
  };
  return (
    <>
      <Button variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        <Icon as={Shield} size={24} />
        {t('shield.useCount', { count: shields })}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={t('shield.confirmTitle')}>
        <div className="space-y-4">
          <p className="text-base leading-snug">{t('shield.confirmBody')}</p>
          <ul className="px-slot space-y-1 p-3">
            {keepable.map((streak) => {
              const task = state.tasks.find((item) => item.id === streak.taskId);
              return (
                <li key={streak.taskId} className="flex items-center gap-2 text-base font-bold">
                  <Icon as={Fire} size={12} className="shrink-0 text-brick-600" />
                  {t('shield.streakDays', { quest: task ? taskName(task, language) : streak.taskId, days: streak.days })}
                </li>
              );
            })}
          </ul>
          <p className="text-sm font-bold text-wood-600">{t('shield.help')}</p>
          <p className="text-base font-extrabold text-brick-600">{t('shield.noUndo')}</p>
          <div className="flex gap-3">
            <Button className="flex-1" onClick={confirm}>
              <Icon as={Shield} size={24} />
              {t('shield.use')}
            </Button>
            <Button className="flex-1" variant="secondary" onClick={() => setOpen(false)}>
              {t('tasks.cancel')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
