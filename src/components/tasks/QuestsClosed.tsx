import { Moon } from 'pixelarticons/react';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatDay } from '../../utils/calculations';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { PageHeader } from '../ui/PageHeader';

/** The Quests page during a break between chronicles: closed until the new one starts (streaks are safe meanwhile). */
export function QuestsClosed() {
  const { t, locale } = useLanguage();
  const { state } = useGame();
  return (
    <section className="space-y-6">
      <PageHeader title={t('nav.tasks')} />
      <Card className="flex items-start gap-3">
        <Icon as={Moon} size={36} className="shrink-0 text-brick-600" />
        <div>
          <h2 className="text-xl font-extrabold uppercase leading-tight text-brick-600">{t('break.questsTitle')}</h2>
          <p className="mt-1 text-lg leading-snug">
            {t('break.questsClosed', { date: formatDay(state.chronicle.startDate, locale, false), id: state.chronicle.id })}
          </p>
        </div>
      </Card>
    </section>
  );
}
