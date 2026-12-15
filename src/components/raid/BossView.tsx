import { Clock, Sword, Trophy } from 'pixelarticons/react';
import { useEffect, useRef, useState } from 'react';
import { useSfx } from '../../context/AudioContext';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import { getQuality, prefersReducedMotion } from '../../hooks/useQuality';
import { useThemeScope } from '../../hooks/useTheme';
import type { BossId } from '../../types';
import { latestBossWeek, raidThisWeek, upcomingBoss, type BossHit } from '../../utils/bossRaid';
import { dayCount, formatDay, parseDateKey } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { Icon } from '../ui/Icon';
import { PageHeader } from '../ui/PageHeader';
import { BattleLog } from './BattleLog';
import { BossArena } from './BossArena';
import { weaknessLabel } from './weakness';
import { RewardGrid } from './RewardGrid';
import { useBossReplay, weekHits } from './useBossReplay';

/** How long the victory collapse takes before the boss lies knocked flat. */
const COLLAPSE_MS = 1300;

/**
 * The Boss screen (v1.11): this week's boss in its lair, towering over the two heroes, with its HP and strength drawn;
 * the hits since your last visit replayed; the reward cards once it's beaten; and the battle log. A quiet week (or the
 * first boss still to come) shows the empty arena with the next boss lurking in the dark. No boss raids during a break.
 * `celebrate`: the first visit after a win (the fanfare and the boss collapsing, after the replay).
 */
export function BossView({ celebrate, onCelebrated }: { celebrate: boolean; onCelebrated: () => void }) {
  const { t, locale } = useLanguage();
  const { state, today, bossNow, bossDay, rewardGrid, onBreak, activeCharacter } = useGame();
  const { name } = useCharacterName();
  const scope = useThemeScope();
  const { playBossVictorySFX, playBossHitSFX, playClickSFX } = useSfx();
  const live = bossNow?.raid.boss && !onBreak ? bossNow : null;
  const boss = live?.raid.boss ?? null;
  const onHit = useRef((hit: BossHit) => (hit.missed ? playClickSFX() : playBossHitSFX()));
  onHit.current = (hit: BossHit) => (hit.missed ? playClickSFX() : playBossHitSFX());
  const frame = useBossReplay({
    state,
    raid: live?.raid ?? null,
    fight: live?.fight ?? null,
    day: bossDay,
    scope,
    characterId: activeCharacter,
    onHit: (hit) => onHit.current(hit),
  });
  const beaten = !!live && (live.raid.result?.outcome === 'won' || live.fight.defeated);
  const shownFight = frame?.fight ?? live?.fight ?? null;
  // During the replay the boss still stands until its last hit lands.
  const shownBeaten = beaten && (!frame || !!frame.fight.defeated);

  // The victory: after the replay, the fanfare and the boss collapsing (still with reduced motion or low graphics).
  const [collapsing, setCollapsing] = useState(false);
  useEffect(() => {
    if (!celebrate || !beaten || frame) return;
    playBossVictorySFX();
    if (prefersReducedMotion() || getQuality() === 'low') {
      onCelebrated();
      return;
    }
    setCollapsing(true);
    const id = window.setTimeout(() => {
      setCollapsing(false);
      onCelebrated();
    }, COLLAPSE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrate, beaten, frame === null]);

  const bossName = (id: BossId) => t(`boss.${id}` as TranslationKey);
  const thisWeek = raidThisWeek(state, today);
  const next = upcomingBoss(state, today);
  const escaped = thisWeek?.rest ? latestBossWeek(state.raids) : undefined;
  const caption = onBreak
    ? t('raid.breakNone')
    : escaped?.boss
      ? t('raid.quiet', { boss: bossName(escaped.boss), next: bossName(next.boss), level: next.level })
      : t('raid.upcoming', { date: formatDay(next.week, locale, false), next: bossName(next.boss), level: next.level });
  const lastHit = live?.raid.result?.lastHit ?? [];
  const daysLeft = live ? dayCount(bossDay, live.fight.lastDay) : 0;
  const hits = live ? weekHits(state, live.raid, live.fight) : [];

  return (
    <section className="space-y-4">
      <PageHeader title={t('raid.title')} subtitle={boss ? bossName(boss) : t('raid.subtitleNone')} />
      <div className="raid-panel overflow-hidden p-1.5">
        <BossArena
          boss={boss}
          next={!boss && !onBreak ? next.boss : null}
          fight={shownFight}
          level={live?.raid.level}
          day={bossDay}
          beaten={shownBeaten}
          collapsing={collapsing}
          frame={frame}
          weakness={boss ? weaknessLabel(boss, t) : ''}
        >
          {!boss && (
            <p className="absolute inset-x-3 top-3 bg-[#140c16]/85 px-3 py-2 text-center text-base font-bold leading-snug text-[#fffbeb] shadow-[0_0_0_1px_#3a2208]">
              {caption}
            </p>
          )}
          {shownBeaten && boss && (
            // The victory banner.
            <div className="pointer-events-none absolute inset-x-2 top-[38%] flex flex-col items-center gap-1 text-center">
              <p className="text-4xl font-extrabold uppercase leading-none text-[#ffd700] [text-shadow:0_3px_0_#7a2e0a,0_0_12px_rgb(255_215_0/0.6)]">
                {t('raid.victory.title')}
              </p>
              <p className="bg-[#140c16]/80 px-2 py-0.5 text-sm font-extrabold uppercase text-[#fffbeb]">{t('raid.victory.beaten', { boss: bossName(boss) })}</p>
              {lastHit.length > 0 && (
                <p className="flex items-center gap-1 bg-[#140c16]/80 px-2 py-0.5 text-sm font-bold text-[#fffbeb]">
                  <Icon as={Trophy} size={12} className="text-[#f59e0b]" />
                  {t('raid.victory.lastHit', { who: lastHit.length > 1 ? t('tasks.both') : name(lastHit[0]) })}
                </p>
              )}
            </div>
          )}
        </BossArena>
        {live && boss && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-1.5 pb-1 pt-2">
            <span className="inline-flex items-center gap-1 bg-[#d97706] px-1.5 py-0.5 text-sm font-extrabold uppercase leading-tight text-[#140c16] shadow-[0_0_0_2px_#140c16]">
              <Icon as={Sword} size={12} />
              {t('raid.weakTo', { weakness: weaknessLabel(boss, t) })}
            </span>
            <span className="flex flex-wrap items-center gap-2">
              {bossDay !== today && (
                <span className="inline-flex items-center gap-1 bg-plum-500 px-1.5 py-0.5 text-xs font-extrabold uppercase leading-tight text-parchment-50">
                  {t('raid.demoDay', { day: new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(parseDateKey(bossDay)) })}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-sm font-extrabold uppercase text-[#fffbeb]">
                <Icon as={Clock} size={12} />
                {beaten ? t('raid.defeated') : daysLeft <= 1 ? t('raid.lastDay') : t('raid.daysLeft', { days: daysLeft })}
              </span>
            </span>
          </div>
        )}
      </div>
      {rewardGrid && <RewardGrid grid={rewardGrid} />}
      {live && boss && live.fight && <BattleLog boss={boss} fight={live.fight} hits={hits} />}
    </section>
  );
}
