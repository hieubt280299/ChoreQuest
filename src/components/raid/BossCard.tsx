import { Clock, Gift, Sword, Zap } from 'pixelarticons/react';
import { useState } from 'react';
import { BOSS_WEAKNESS, TWIN_HEAL_DAYS } from '../../constants/bosses';
import { CHARACTER_IDS, spouseOf } from '../../constants/characters';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import type { BossId, CharacterId } from '../../types';
import { flipsLeft } from '../../utils/bossCards';
import { latestBossWeek, raidThisWeek, upcomingBoss, type BossFight } from '../../utils/bossRaid';
import { dayCount, formatDay, formatGold, parseDateKey } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { CharacterName } from '../ui/CharacterName';
import { Icon } from '../ui/Icon';
import { ProgressBar } from '../ui/ProgressBar';
import { BossArt } from './BossArt';
import { RewardCardsModal } from './RewardCardsModal';

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** What a boss is weak to, e.g. "Heavy tasks" or "Shopping and General". */
export function weaknessLabel(boss: BossId, t: Translate): string {
  const { group, categories = [] } = BOSS_WEAKNESS[boss];
  if (group) return t(`group.${group}` as TranslationKey);
  const names = categories.map((category) => t(`category.${category}` as TranslationKey));
  return names.length > 1 ? t('skills.targetBoth', { first: names[0], second: names[1] }) : names[0];
}

/** Today's strength in one line, e.g. "Frost ×3: −30%. A Heavy quest melts it". */
function strengthLine(fight: BossFight, today: string, t: Translate, name: (id: CharacterId) => string): string {
  switch (fight.boss) {
    case 'golem':
      return fight.frost ? t('raid.strength.golem', { n: fight.frost, cut: fight.frost * 10 }) : t('raid.strength.golemClear');
    case 'dragon': {
      const shielded = fight.shieldFaces ?? 'wife';
      return t('raid.strength.dragon', { shielded: name(shielded), exposed: name(spouseOf(shielded)) });
    }
    case 'twins': {
      const { a = 0, b = 0 } = fight.twins ?? {};
      if (a <= 0 || b <= 0) return t('raid.strength.twinsEnraged', { twin: t(a > 0 ? 'raid.twinA' : 'raid.twinB') });
      if (fight.twinShield) return t('raid.strength.twinsShield');
      return TWIN_HEAL_DAYS.includes(parseDateKey(today).getDay()) ? t('raid.strength.twinsHeal') : t('raid.strength.twinsSplit');
    }
    case 'ogre':
      return fight.totems?.length
        ? t('raid.strength.ogre', { totems: fight.totems.map((totem) => t(`raid.totem.${totem}` as TranslationKey)).join(', ') })
        : t('raid.strength.ogreNone');
    default: {
      const guards = fight.guards?.length ?? 0;
      return guards === 0 ? t('raid.strength.goblinNone') : guards === 1 ? t('raid.strength.goblinOne') : t('raid.strength.goblin', { count: guards });
    }
  }
}

/** An HP bar with its numbers ("312 / 480"), rounded up so it only reads 0 once the boss is down. */
function HpBar({ label, hp, max }: { label: string; hp: number; max: number }) {
  const shown = Math.ceil(hp - 1e-6);
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-sm font-extrabold uppercase">
        <span className="truncate">{label}</span>
        <span className="shrink-0 font-arcade text-[10px]">
          {formatGold(shown)} / {formatGold(Math.round(max))}
        </span>
      </div>
      <ProgressBar percent={(shown / max) * 100} tone="hp" label={label} />
    </div>
  );
}

/**
 * Home, under the Today card: this week's boss (sprite, level, HP, weakness, today's strength, each player's damage and
 * the days left), "Defeated!" with the reward cards once it's beaten, a quiet week after an escape, or who comes next.
 * During a break there's no boss raid: the card only shows if reward cards are waiting.
 */
export function BossCard() {
  const { t, locale } = useLanguage();
  const { state, today, bossNow, bossDay, rewardGrid, onBreak, activeCharacter } = useGame();
  const { name } = useCharacterName();
  const [cardsOpen, setCardsOpen] = useState(false);

  const bossName = (boss: BossId) => t(`boss.${boss}` as TranslationKey);
  const thisWeek = raidThisWeek(state, today);
  if (onBreak && !rewardGrid) return null;

  const cardsButton = rewardGrid && (
    <Button className="w-full" onClick={() => setCardsOpen(true)}>
      <Icon as={Gift} size={24} />
      {flipsLeft(rewardGrid, activeCharacter) > 0 && !onBreak ? t('raid.flipCards') : t('raid.seeCards')}
    </Button>
  );
  const modal = <RewardCardsModal open={cardsOpen} onClose={() => setCardsOpen(false)} />;
  const header = (level?: number) => (
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-xl font-extrabold uppercase leading-none text-brick-600">
        <Icon as={Sword} size={24} />
        {t('raid.title')}
      </h2>
      {level && (
        // Translated text stays out of the pixel font: it has no Vietnamese letters.
        <span className="bg-brick-600 px-1.5 py-0.5 text-sm font-extrabold uppercase leading-none text-parchment-50 shadow-[0_0_0_2px_#2b1a12]">
          {t('raid.level', { level })}
        </span>
      )}
    </div>
  );

  // The boss is down (this week's, or one beaten just before a break): its cards stay open until the next boss.
  const beaten = bossNow?.raid.result?.outcome === 'won' || bossNow?.fight.defeated ? bossNow.raid : !bossNow ? rewardGrid : null;
  if (beaten?.boss) {
    return (
      <Card className="space-y-3">
        {header(beaten.level)}
        <div className="flex items-center gap-4">
          <BossArt boss={beaten.boss} beaten scale={2} />
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold uppercase leading-tight">{bossName(beaten.boss)}</p>
            <p className="text-base font-extrabold uppercase text-moss-700">{t('raid.defeated')}</p>
          </div>
        </div>
        {onBreak && <p className="text-base leading-snug">{t('raid.cardsOnBreak', { date: formatDay(state.chronicle.startDate, locale, false) })}</p>}
        {cardsButton}
        {modal}
      </Card>
    );
  }

  if (!bossNow) {
    const next = upcomingBoss(state, today);
    const escaped = thisWeek?.rest ? latestBossWeek(state.raids) : undefined;
    const text = escaped?.boss
      ? t('raid.quiet', { boss: bossName(escaped.boss), next: bossName(next.boss), level: next.level })
      : t('raid.upcoming', { date: formatDay(next.week, locale, false), next: bossName(next.boss), level: next.level });
    return (
      <Card className="space-y-3">
        {header()}
        <div className="flex items-center gap-4">
          <span className="opacity-70">
            <BossArt boss={next.boss} scale={2} />
          </span>
          <p className="min-w-0 text-base leading-snug">{text}</p>
        </div>
      </Card>
    );
  }

  const { raid, fight } = bossNow;
  const boss = raid.boss!;
  // In the demo the fight can be shown as on another day of this week ("Try a boss").
  const daysLeft = dayCount(bossDay, fight.lastDay);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(parseDateKey(bossDay));
  return (
    <Card className="space-y-3">
      {header(raid.level)}
      {bossDay !== today && (
        <p className="inline-flex items-center gap-1 bg-plum-500 px-1.5 py-0.5 text-sm font-extrabold uppercase leading-tight text-parchment-50 shadow-[0_0_0_2px_#2b1a12]">
          <Icon as={Clock} size={12} />
          {t('raid.demoDay', { day: weekday })}
        </p>
      )}
      <div className="flex items-center gap-4">
        <BossArt boss={boss} fight={fight} scale={2} />
        <div className="min-w-0 space-y-1">
          <p className="text-lg font-extrabold uppercase leading-tight">{bossName(boss)}</p>
          <span className="inline-flex items-center gap-1 bg-ember-400 px-1.5 py-0.5 text-sm font-extrabold uppercase leading-tight text-ink shadow-[0_0_0_2px_#2b1a12]">
            <Icon as={Sword} size={12} />
            {t('raid.weakTo', { weakness: weaknessLabel(boss, t) })}
          </span>
        </div>
      </div>

      {fight.twins ? (
        <div className="space-y-2">
          <HpBar label={t('raid.twinA')} hp={fight.twins.a} max={fight.twins.max} />
          <HpBar label={t('raid.twinB')} hp={fight.twins.b} max={fight.twins.max} />
        </div>
      ) : (
        <div className="space-y-1">
          <HpBar label={t('raid.hpLabel', { boss: bossName(boss) })} hp={fight.hp} max={fight.maxHp} />
          {boss === 'goblin' && (
            <p className="flex items-center gap-1.5 text-sm font-bold uppercase text-wood-700">
              {t('raid.guards')}:
              {Array.from({ length: 4 }, (_, index) => (
                <span
                  key={index}
                  aria-hidden
                  className={`inline-block h-3 w-3 shadow-[0_0_0_2px_#2b1a12] ${index < (fight.guards?.length ?? 0) ? 'bg-wood-500' : 'bg-transparent'}`}
                />
              ))}
            </p>
          )}
        </div>
      )}

      <p className="flex items-start gap-2 text-base font-bold leading-snug">
        <Icon as={Zap} size={24} className="shrink-0 text-brick-600" />
        {strengthLine(fight, bossDay, t, name)}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t-2 border-ink/10 pt-2 text-sm font-bold">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="uppercase text-wood-700">{t('raid.damage')}:</span>
          {CHARACTER_IDS.map((id) => (
            <span key={id} className="inline-flex items-baseline gap-1">
              <CharacterName id={id} />
              <span className="font-arcade text-[10px] text-brick-600">{formatGold(fight.damageBy[id])}</span>
            </span>
          ))}
        </span>
        <span className="inline-flex items-center gap-1 uppercase text-wood-700">
          <Icon as={Clock} size={12} />
          {daysLeft <= 1 ? t('raid.lastDay') : t('raid.daysLeft', { days: daysLeft })}
        </span>
      </div>
      {modal}
    </Card>
  );
}
