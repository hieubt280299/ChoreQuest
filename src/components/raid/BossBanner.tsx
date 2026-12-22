import { ChevronRight } from 'pixelarticons/react';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { BossId } from '../../types';
import { flipsLeft, gridRevealed } from '../../utils/bossCards';
import { latestBossWeek, raidThisWeek, shownHp, upcomingBoss } from '../../utils/bossRaid';
import { dayCount, formatDay, formatGold } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { FirstGlint } from '../ui/Glint';
import { Icon } from '../ui/Icon';
import { BossArt } from './BossArt';

/**
 * Home, under the Today card: a slim banner for this week's boss that opens the Boss screen. The boss, its HP and the
 * days left while it stands; knocked out, with the flips you have left, once it's beaten; who comes next in a quiet week
 * or once both players have flipped their cards (the beaten boss has crawled away). During a break there's no boss
 * raid: it only shows if reward cards are waiting.
 */
export function BossBanner({ onOpen }: { onOpen: () => void }) {
  const { t, locale } = useLanguage();
  const { state, today, bossNow, bossDay, rewardGrid, onBreak, activeCharacter } = useGame();
  if (onBreak && !rewardGrid) return null;
  const bossName = (id: BossId) => t(`boss.${id}` as TranslationKey);
  const live = bossNow?.raid.boss && !onBreak ? bossNow : null;
  const beaten = !!live && (live.raid.result?.outcome === 'won' || live.fight.defeated);
  const flips = rewardGrid && !onBreak ? flipsLeft(rewardGrid, activeCharacter) : 0;
  const cardsDone = beaten && !!rewardGrid && rewardGrid.week === live?.raid.week && gridRevealed(rewardGrid);
  const shown = cardsDone ? null : (live?.raid.boss ?? rewardGrid?.boss ?? null);
  const next = upcomingBoss(state, today);
  const escaped = raidThisWeek(state, today)?.rest ? latestBossWeek(state.raids) : undefined;

  let line: string;
  let action: string;
  if (live && !beaten) {
    const daysLeft = dayCount(bossDay, live.fight.lastDay);
    line = daysLeft <= 1 ? t('raid.lastDay') : t('raid.daysLeft', { days: daysLeft });
    action = t('raid.fight');
  } else if (shown) {
    line = flips > 0 ? t('raid.flipsLeft', { count: flips }) : t('raid.defeated');
    action = flips > 0 ? t('raid.flipCards') : t('raid.view');
  } else {
    line = escaped?.boss
      ? t('raid.quiet', { boss: bossName(escaped.boss), date: formatDay(next.week, locale, false) })
      : t('raid.upcoming', { date: formatDay(next.week, locale, false) });
    action = t('raid.view');
  }
  const fight = live?.fight;
  const hp = fight ? (fight.twins ? fight.twins.a + fight.twins.b : fight.hp) : 0;

  // Crimson when a boss stands, gold once its cards are waiting: a glint the first time each shows.
  const glint = flips > 0 ? 'gold' : live && !beaten ? 'crimson' : null;
  const glintId = `boss:${live?.raid.week ?? rewardGrid?.week}:${glint}`;

  return (
    <button type="button" onClick={onOpen} className="raid-panel raid-banner px-focus relative isolate flex w-full items-center gap-3 p-3 text-left">
      {glint && <FirstGlint key={glintId} id={glintId} tone={glint} />}
      <span className="flex h-16 w-20 shrink-0 items-end justify-center overflow-hidden">
        <BossArt boss={shown ?? next.boss} scale={1} shadow={!shown} beaten={!!shown && (beaten || !live)} />
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-base font-extrabold uppercase leading-tight text-[#ffd700]">{shown ? bossName(shown) : t('raid.title')}</span>
          {shown && live?.raid.level && <span className="shrink-0 bg-[#a3121f] px-1 text-xs font-extrabold uppercase text-[#fffbeb]">{t('raid.level', { level: live.raid.level })}</span>}
        </span>
        {fight && !beaten && (
          <span className="block">
            <span className="block h-2 w-full bg-[#140c16] p-px shadow-[0_0_0_1px_#4a1e10]">
              <span className="block h-full bg-gradient-to-b from-[#ff3b2f] to-[#a3121f] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.max(0, Math.min(100, (shownHp(hp) / fight.maxHp) * 100))}%` }} />
            </span>
            <span className="mt-0.5 block font-arcade text-[11px] text-[#fffbeb]/80">
              {formatGold(shownHp(hp))}/{formatGold(fight.maxHp)}
            </span>
          </span>
        )}
        <span className="block text-sm font-bold leading-snug text-[#fffbeb]">{line}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-0.5 bg-[#c2410c] px-2 py-1 text-sm font-extrabold uppercase text-[#fffbeb] shadow-[0_0_0_2px_#140c16]">
        {action}
        <Icon as={ChevronRight} size={12} />
      </span>
    </button>
  );
}
