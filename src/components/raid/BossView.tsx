import { Clock, Sword, Trophy } from 'pixelarticons/react';
import { useEffect, useRef, useState } from 'react';
import { useSfx } from '../../context/AudioContext';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import { getQuality, prefersReducedMotion } from '../../hooks/useQuality';
import { useThemeScope } from '../../hooks/useTheme';
import type { BossId } from '../../types';
import { gridRevealed } from '../../utils/bossCards';
import { latestBossWeek, raidThisWeek, upcomingBoss, type BossHit } from '../../utils/bossRaid';
import { dayCount, formatDay, parseDateKey } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { Icon } from '../ui/Icon';
import { PageHeader } from '../ui/PageHeader';
import { BattleLog } from './BattleLog';
import { BossArena, KO_ENTRANCE_MS, KO_LEAVE_MS } from './BossArena';
import { BossInfo } from './BossInfo';
import { RewardGrid } from './RewardGrid';
import { useBossReplay, weekHits } from './useBossReplay';
import { weaknessLabel } from './weakness';

const stillMotion = () => prefersReducedMotion() || getQuality() === 'low';

/**
 * The Boss screen (v1.11): this week's boss in its lair, towering over the two heroes, with its HP and strength drawn;
 * the hits since your last visit replayed; the reward cards once it's beaten; and the battle log. A beaten boss stays
 * knocked out in its lair until both players have flipped their cards, then crawls away and the arena shows who comes
 * next, in the dark (as in a quiet week). No boss raids during a break.
 *
 * Phones: one column (arena, reward cards, battle log). Wide screens: the arena and the cards on the left, the battle log
 * beside them.
 *
 * `celebrate`: the first visit after a win (the fanfare, and the boss knocked back onto the ground).
 */
export function BossView({ celebrate, onCelebrated }: { celebrate: boolean; onCelebrated: () => void }) {
  const { t, locale } = useLanguage();
  const { state, today, bossNow, bossDay, rewardGrid, onBreak, activeCharacter } = useGame();
  const { name } = useCharacterName();
  const scope = useThemeScope();
  const { playBossVictorySFX, playBossHitSFX, playClickSFX } = useSfx();
  const live = bossNow?.raid.boss && !onBreak ? bossNow : null;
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

  // Opened by a win (from any screen, at any scroll position): start at the top, where the boss goes down.
  useEffect(() => {
    if (celebrate) window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The victory: the fanfare as the boss is knocked down, then the celebration is done.
  useEffect(() => {
    if (!celebrate || !shownBeaten) return;
    playBossVictorySFX();
    const id = window.setTimeout(onCelebrated, stillMotion() ? 0 : KO_ENTRANCE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrate, shownBeaten]);

  // Once both players have flipped their cards, the beaten boss crawls away (seen live: it leaves on screen).
  const cardsDone = beaten && !!rewardGrid && rewardGrid.week === live?.raid.week && gridRevealed(rewardGrid);
  // `pending`: the cards were just finished; it leaves once it's knocked out on screen (after any replay).
  const [pending, setPending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const wasDone = useRef(cardsDone);
  useEffect(() => {
    const was = wasDone.current;
    wasDone.current = cardsDone;
    if (cardsDone && !was && !stillMotion()) setPending(true);
  }, [cardsDone]);
  useEffect(() => {
    if (!pending || !shownBeaten || frame || celebrate) return;
    setPending(false);
    setLeaving(true);
  }, [pending, shownBeaten, frame, celebrate]);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => setLeaving(false), KO_LEAVE_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);
  const gone = cardsDone && !leaving && !pending;
  const boss = live?.raid.boss && !gone ? live.raid.boss : null;

  const bossName = (id: BossId) => t(`boss.${id}` as TranslationKey);
  const thisWeek = raidThisWeek(state, today);
  const next = upcomingBoss(state, today);
  // Who comes next stays a surprise: only the day it arrives is told (its shape lurks in the dark).
  const nextDate = formatDay(next.week, locale, false);
  const escaped = thisWeek?.rest ? latestBossWeek(state.raids) : undefined;
  const caption = onBreak
    ? t('raid.breakNone')
    : gone && live?.raid.boss
      ? t('raid.left', { boss: bossName(live.raid.boss), date: nextDate })
      : escaped?.boss
        ? t('raid.quiet', { boss: bossName(escaped.boss), date: nextDate })
        : t('raid.upcoming', { date: nextDate });
  // Who dealt the most damage (the extra card flip); a win recorded before that was kept names its last hitter.
  const topDamage = live?.raid.result?.mostDamage ?? live?.raid.result?.lastHit ?? [];
  const daysLeft = live ? dayCount(bossDay, live.fight.lastDay) : 0;
  const hits = live ? weekHits(state, live.raid, live.fight) : [];

  return (
    <section className="space-y-4">
      <PageHeader
        title={t('raid.title')}
        subtitle={
          boss ? (
            <span className="inline-flex items-center gap-1.5">
              {bossName(boss)}
              <BossInfo boss={boss} level={live?.raid.level} />
            </span>
          ) : gone && live?.raid.boss ? (
            `${bossName(live.raid.boss)} · ${t('raid.defeated')}`
          ) : (
            t('raid.subtitleNone')
          )
        }
      />
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(17rem,2fr)] lg:items-start lg:gap-4 lg:space-y-0">
        <div className="space-y-4">
          <div className="raid-panel overflow-hidden p-1.5">
            <BossArena
              boss={boss}
              next={!boss && !onBreak ? next.boss : null}
              fight={shownFight}
              level={live?.raid.level}
              day={bossDay}
              beaten={shownBeaten}
              entrance={celebrate}
              leaving={leaving}
              frame={frame}
              weakness={boss ? weaknessLabel(boss, t) : ''}
            >
              {!boss && (
                <p className="absolute inset-x-3 top-3 bg-[#140c16]/85 px-3 py-2 text-center text-base font-bold leading-snug text-[#fffbeb] shadow-[0_0_0_1px_#3a2208]">
                  {caption}
                </p>
              )}
              {shownBeaten && boss && !leaving && (
                // The victory banner, over the heroes (the knocked-out boss stays in view on the right).
                <div
                  className={`pointer-events-none absolute left-2 top-[22%] flex w-[58%] flex-col items-center gap-1 text-center ${celebrate ? 'raid-banner-in' : ''}`}
                >
                  <p className="text-4xl font-extrabold uppercase leading-none text-[#ffd700] [text-shadow:0_3px_0_#7a2e0a,0_0_12px_rgb(255_215_0/0.6)]">
                    {t('raid.victory.title')}
                  </p>
                  <p className="bg-[#140c16]/80 px-2 py-0.5 text-sm font-extrabold uppercase text-[#fffbeb]">{t('raid.victory.beaten', { boss: bossName(boss) })}</p>
                  {topDamage.length > 0 && (
                    <p className="flex items-center gap-1 bg-[#140c16]/80 px-2 py-0.5 text-sm font-bold text-[#fffbeb]">
                      <Icon as={Trophy} size={12} className="text-[#f59e0b]" />
                      {t('raid.victory.mostDamage', { who: topDamage.length > 1 ? t('tasks.both') : name(topDamage[0]) })}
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
        </div>
        {live?.raid.boss && live.fight && (
          <div className="lg:sticky lg:top-4">
            <BattleLog boss={live.raid.boss} fight={live.fight} hits={hits} />
          </div>
        )}
      </div>
    </section>
  );
}
