import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { AppView, CharacterId } from '../../types';
import { formatGold, getLevelFromXp } from '../../utils/calculations';
import { CharacterName } from '../ui/CharacterName';
import { LevelBadge } from '../ui/LevelBadge';
import { PageHeader } from '../ui/PageHeader';
import { BreakCard } from './BreakCard';
import { CabinScene } from './CabinScene';
import { CharacterCard } from './CharacterCard';
import { ChronicleHeader } from './ChronicleHeader';
import { TodayCard } from './TodayCard';
import { BossBanner } from '../raid/BossBanner';
import { WheelOfFortune } from './WheelOfFortune';
import { CHARACTER_IDS } from '../../constants/characters';

export function DashboardView({ onNavigate, onOpenRewards }: { onNavigate: (view: AppView) => void; onOpenRewards: () => void }) {
  const { t } = useLanguage();
  const { state, today, activeCharacter, onBreak } = useGame();

  // Party summary for today, e.g. "Today: 3 quests · 120 gold" (the chronicle banner below has the time left).
  const logsToday = state.logs.filter((log) => log.date === today);
  const goldToday = logsToday.reduce((sum, log) => sum + log.goldAwarded.husband + log.goldAwarded.wife, 0);
  const subtitle =
    logsToday.length === 1
      ? t('dashboard.todayOne', { gold: formatGold(goldToday) })
      : t('dashboard.today', { quests: logsToday.length, gold: formatGold(goldToday) });

  // Phones already show names and levels on the cards below, so the scene stays clean there.
  const plate = (id: CharacterId) => (
    <span className="hidden flex-col items-center gap-1 md:flex">
      <span className="max-w-[9rem] truncate bg-ink/80 px-1.5 text-sm font-bold uppercase leading-tight text-parchment-50">
        <CharacterName id={id} />
      </span>
      <LevelBadge level={getLevelFromXp(state.characters[id].xp)} />
    </span>
  );

  return (
    <section className="space-y-6">
      <PageHeader title={t('dashboard.title')} subtitle={subtitle} />
      {onBreak ? <BreakCard onOpenRewards={onOpenRewards} /> : <TodayCard onNavigate={onNavigate} />}
      {/* The Weekly Boss Raid (v1.11): a banner that opens the Boss screen; during a break only waiting cards show. */}
      <BossBanner onOpen={() => onNavigate('boss')} />
      {/* The scene fills its frame: only the panel's 4px edge shows around it. */}
      <div className="px-panel px-panel-wood p-1">
        <CabinScene labels={{ husband: plate('husband'), wife: plate('wife') }} />
      </div>
      {/* During a break the Break card counts down instead (the new chronicle's gold is all zero). */}
      {!onBreak && <ChronicleHeader />}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {CHARACTER_IDS.map((id) => (
          // On phones your own card comes first.
          <div key={id} className={activeCharacter === id ? 'order-first md:order-none' : ''}>
            <CharacterCard character={state.characters[id]} active={activeCharacter === id} />
          </div>
        ))}
      </div>
      <WheelOfFortune />
    </section>
  );
}
