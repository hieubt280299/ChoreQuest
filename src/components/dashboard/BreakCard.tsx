import { Gamepad, Hourglass, Trophy } from 'pixelarticons/react';
import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatDay, parseDateKey } from '../../utils/calculations';
import { ChronicleSummaryModal } from '../chronicle/ChronicleSummaryModal';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { HeroPairsBests, HeroPairsModal } from './HeroPairsModal';

const pad = (value: number) => String(value).padStart(2, '0');

/** Time left until `ms` as days and "HH:MM:SS". */
function countdown(ms: number): { days: number; clock: string } {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86_400);
  const rest = total - days * 86_400;
  return { days, clock: `${pad(Math.floor(rest / 3600))}:${pad(Math.floor((rest % 3600) / 60))}:${pad(rest % 60)}` };
}

/**
 * Home during a break between chronicles, in place of the Today card: a live countdown to the next chronicle, Hero
 * Pairs with both players' best times, and the last chronicle's results. (The daily ticket stays on the wheel's card.)
 */
export function BreakCard({ onOpenRewards }: { onOpenRewards: () => void }) {
  const { t, locale } = useLanguage();
  const { state, activeCharacter, canActAs } = useGame();
  const { chronicle } = state;
  const [now, setNow] = useState(Date.now);
  const [pairsOpen, setPairsOpen] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { days, clock } = countdown(parseDateKey(chronicle.startDate).getTime() - now);
  const last = state.prizeHistory[0] ?? null;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-extrabold uppercase leading-none text-brick-600">
          <Icon as={Hourglass} size={24} />
          {t('break.title', { id: chronicle.id })}
        </h2>
        <p className="px-slot-dark px-3 py-1.5 font-arcade text-sm text-flame-300" role="timer">
          {days > 0 && <span className="mr-2">{days === 1 ? t('break.dayOne') : t('break.days', { days })}</span>}
          {clock}
        </p>
      </div>
      <p className="text-base leading-snug">{t('break.hint', { date: formatDay(chronicle.startDate, locale, false) })}</p>

      <div className="px-slot space-y-3 p-3">
        <HeroPairsBests />
        <Button className="w-full" onClick={() => setPairsOpen(true)} disabled={!canActAs(activeCharacter)}>
          <Icon as={Gamepad} size={24} />
          {t('pairs.play')}
        </Button>
      </div>

      {last && (
        <Button variant="secondary" className="w-full" onClick={() => setResultsOpen(true)}>
          <Icon as={Trophy} size={24} />
          {t('break.previousResults')}
        </Button>
      )}

      <HeroPairsModal open={pairsOpen} onClose={() => setPairsOpen(false)} />
      <ChronicleSummaryModal
        result={resultsOpen ? last : null}
        onClose={() => setResultsOpen(false)}
        onOpenRewards={() => {
          setResultsOpen(false);
          onOpenRewards();
        }}
      />
    </Card>
  );
}
