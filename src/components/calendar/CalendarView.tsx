import { Crown, Flag, Gift, Trophy } from 'pixelarticons/react';
import { useMemo, useState } from 'react';
import { useActiveAvatar, useGame } from '../../context/GameContext';
import { cardEvents } from '../../utils/bossCards';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import type { CharacterId, GameEvent, TaskLog } from '../../types';
import { dayMvp } from '../../utils/mvp';
import {
  addDays,
  calculatePayout,
  dayCount,
  formatDateRange,
  formatDay,
  characterXpProgress,
  localDateKey,
  parseDateKey,
} from '../../utils/calculations';
import { CharacterName } from '../ui/CharacterName';
import { Card } from '../ui/Card';
import { avatarFrames, CharacterAvatar } from '../ui/CharacterAvatar';
import { GoldCounter } from '../ui/GoldCounter';
import { Icon } from '../ui/Icon';
import { LevelRing } from '../ui/LevelRing';
import { PageHeader } from '../ui/PageHeader';
import { PixelSprite } from '../ui/pixel/PixelSprite';
import { Vnd } from '../ui/Vnd';
import { DayLog } from './DayLog';
import { CHARACTER_IDS } from '../../constants/characters';

/**
 * A day's MVP: their portrait on a plate edged in their colour, bigger on wide screens (`small`: always the phone size, for
 * the legend). One still frame, so a month of them costs nothing.
 */
function MvpPortrait({ id, small = false }: { id: CharacterId; small?: boolean }) {
  const frame = avatarFrames(id, useActiveAvatar(id)).slice(0, 1);
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center self-center p-px ${
        id === 'husband' ? 'bg-brick-500/30 shadow-[0_0_0_2px_rgb(var(--c-brick-500)),0_0_0_3px_#2b1a12]' : 'bg-plum-500/40 shadow-[0_0_0_2px_rgb(var(--c-plum-500)),0_0_0_3px_#2b1a12]'
      }`}
    >
      <PixelSprite frames={frame} scale={1} className={small ? '' : 'sm:hidden'} />
      {!small && <PixelSprite frames={frame} scale={2} className="hidden sm:block" />}
    </span>
  );
}

export function CalendarView() {
  const { t, locale, language } = useLanguage();
  const { state } = useGame();
  const { name } = useCharacterName();
  const { chronicle } = state;
  const today = localDateKey();
  const payout = calculatePayout(state.prizePool, state.characters.husband.gold, state.characters.wife.gold);
  // The grid spans the chronicle itself, which may cross month boundaries.
  const days = Array.from({ length: dayCount(chronicle.startDate, chronicle.endDate) }, (_, index) =>
    addDays(chronicle.startDate, index),
  );
  const firstWeekday = parseDateKey(chronicle.startDate).getDay();
  // Vietnamese month names are too long for a day tile ("thg 11"), and "T11" would look like the weekday headers.
  const monthShort = (date: string) =>
    language === 'vi' ? `Th${parseDateKey(date).getMonth() + 1}` : new Intl.DateTimeFormat(locale, { month: 'short' }).format(parseDateKey(date));
  const [selected, setSelected] = useState(() =>
    today >= chronicle.startDate && today <= chronicle.endDate ? today : chronicle.startDate,
  );
  // Keep the selection inside the chronicle when it rolls over or its end date moves.
  const selectedDay = selected >= chronicle.startDate && selected <= chronicle.endDate ? selected : chronicle.startDate;

  const logsByDay = useMemo(() => {
    const map = new Map<string, TaskLog[]>();
    for (const log of state.logs) map.set(log.date, [...(map.get(log.date) ?? []), log]);
    return map;
  }, [state.logs]);
  const eventsByDay = useMemo(() => {
    const map = new Map<string, GameEvent[]>();
    // Reward card gold (v1.11) is rebuilt from the boss weeks: it's never stored as an event.
    for (const event of [...state.events, ...cardEvents(state.raids)]) map.set(event.date, [...(map.get(event.date) ?? []), event]);
    return map;
  }, [state.events, state.raids]);
  // Best day: the most quest gold earned in one day (like the day's MVP, wheel and interest gold don't
  // count), once there are at least two active days to compare.
  const bestDay = useMemo(() => {
    const active = days
      .map((date) => ({
        date,
        gold: (logsByDay.get(date) ?? []).reduce((sum, log) => sum + log.goldAwarded.husband + log.goldAwarded.wife, 0),
      }))
      .filter((day) => day.gold > 0);
    if (active.length < 2) return null;
    return active.reduce((best, day) => (day.gold > best.gold ? day : best)).date;
  }, [days, logsByDay]);

  return (
    <section className="space-y-6">
      <PageHeader
        title={t('calendar.title')}
        subtitle={`${t('chronicle.label', { id: chronicle.id })} · ${formatDateRange(chronicle.startDate, chronicle.endDate, locale)}`}
      />
      <Card className="!p-2 sm:!p-5">
        <div className="mb-2 grid grid-cols-7 gap-1 text-center text-sm font-extrabold uppercase text-wood-700 sm:gap-2.5">
          {(language === 'vi'
            ? ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
            : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
          ).map((label) => (
            <div key={label}>{label}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2.5">
          {Array.from({ length: firstWeekday }).map((_, index) => (
            <div key={`pad-${index}`} />
          ))}
          {days.map((date, index) => {
            const day = parseDateKey(date).getDate();
            const dayLogs = logsByDay.get(date) ?? [];
            const count = dayLogs.length;
            const isToday = date === today;
            const isSelected = date === selectedDay;
            // A pip per character who did something that day: knight red, mage plum.
            const pips = CHARACTER_IDS.filter((id) =>
              dayLogs.some((log) => log.completedBy === id || log.completedBy === 'both'),
            );
            const mvp = dayMvp(dayLogs, date);
            // Label the month on the first cell and wherever a new month starts.
            const showMonth = index === 0 || day === 1;
            return (
              <button
                type="button"
                key={date}
                onClick={() => setSelected(date)}
                className={`px-focus relative flex min-h-16 flex-col justify-between gap-1 p-1 text-left sm:min-h-[5.5rem] sm:p-1.5 ${
                  isToday ? 'bg-ember-400 shadow-[inset_-3px_-3px_0_0_rgb(var(--c-ember-600)),inset_3px_3px_0_0_rgb(var(--c-ember-300)),0_0_0_3px_#2b1a12]' : 'px-slot'
                } ${date > today && !isSelected ? 'opacity-70' : ''} ${
                  isSelected ? 'z-10 outline outline-[3px] outline-offset-2 outline-flame-300' : 'hover:brightness-105'
                }`}
                aria-current={isToday ? 'date' : undefined}
                aria-pressed={isSelected}
                aria-label={`${t('calendar.tileLabel', { date: formatDay(date, locale), count })}${mvp ? ` · MVP: ${name(mvp)}` : ''}`}
              >
                {date === bestDay && (
                  <Icon as={Crown} size={12} className="absolute -right-1 -top-1.5 text-flame-300 drop-shadow-[1px_1px_0_#2b1a12]" />
                )}
                {date === chronicle.endDate && date !== bestDay && (
                  <Icon as={Flag} size={12} className="absolute -right-1 -top-1.5 text-brick-500 drop-shadow-[1px_1px_0_#2b1a12]" />
                )}
                <p className="font-arcade text-[10px] text-ink">{day}</p>
                {showMonth && <p className={`text-xs font-extrabold leading-none ${isToday ? 'text-ink' : 'text-brick-600'}`}>{monthShort(date)}</p>}
                {mvp && <MvpPortrait id={mvp} />}
                {count > 0 && (
                  <span className="flex items-end justify-between gap-0.5">
                    {/* Stacked on phones, so a two-digit count fits beside them. */}
                    <span className="flex flex-col gap-0.5 sm:flex-row">
                      {pips.map((id) => (
                        <span key={id} className={`h-1.5 w-1.5 sm:h-2 sm:w-2 ${id === 'husband' ? 'bg-brick-500' : 'bg-plum-500'} shadow-[0_0_0_1px_#2b1a12]`} />
                      ))}
                    </span>
                    <span className="bg-moss-700 px-px font-arcade min-[380px]:px-0.5 sm:px-1 text-[8px] leading-[14px] text-parchment-50 shadow-[0_0_0_2px_#2b1a12]">
                      {count}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {/* What the marks on a day mean. */}
        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm font-bold text-wood-700">
          {CHARACTER_IDS.map((id) => (
            <li key={id} className="flex items-center gap-1.5">
              <span className={`h-2 w-2 ${id === 'husband' ? 'bg-brick-500' : 'bg-plum-500'} shadow-[0_0_0_1px_#2b1a12]`} />
              <CharacterName id={id} />
            </li>
          ))}
          <li className="flex items-center gap-2.5">
            {CHARACTER_IDS.map((id) => (
              <MvpPortrait key={id} id={id} small />
            ))}
            {t('calendar.legendMvp')}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="bg-moss-700 px-1 font-arcade text-[8px] leading-[14px] text-parchment-50 shadow-[0_0_0_2px_#2b1a12]">3</span>
            {t('calendar.legendQuests')}
          </li>
          <li className="flex items-center gap-1">
            <Icon as={Crown} size={12} className="gold-ink" />
            {t('calendar.legendBest')}
          </li>
          <li className="flex items-center gap-1">
            <Icon as={Flag} size={12} className="text-brick-500" />
            {t('calendar.legendEnd')}
          </li>
        </ul>
      </Card>
      <DayLog
        date={selectedDay}
        logs={logsByDay.get(selectedDay) ?? []}
        events={eventsByDay.get(selectedDay) ?? []}
        bestDay={bestDay}
      />
      <Card>
        <div className="mb-3 flex items-center gap-2 text-brick-600">
          <Icon as={Trophy} size={24} />
          <h2 className="text-2xl font-extrabold uppercase">{t('calendar.share')}</h2>
        </div>
        <div className="px-slot-dark mb-4 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <span className="flex items-center gap-2 text-lg font-extrabold uppercase text-parchment-300">
            <Icon as={Gift} size={24} className="text-flame-300" />
            {t('dashboard.prizePool')}
          </span>
          <Vnd amount={state.prizePool} className="text-base text-flame-300" />
        </div>
        {state.characters.husband.gold + state.characters.wife.gold === 0 && (
          <p className="mb-3 text-base text-wood-600">{t('calendar.noGold')}</p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {CHARACTER_IDS.map((id) => {
            const character = state.characters[id];
            const progress = characterXpProgress(character);
            return (
              <div key={id} className="px-slot flex items-center gap-3 p-3 min-[360px]:gap-4">
                {/* Portrait with the level circle overlapping its corner, Dota-style */}
                <div className="relative shrink-0 pb-4 pl-4">
                  <CharacterAvatar id={id} scale={3} className="w-[66px] min-[360px]:w-[84px]" />
                  <LevelRing
                    xp={character.xp}
                    xpDebt={character.xpDebt}
                    size={36}
                    className="absolute bottom-0 left-0"
                    label={`${t('character.level', { level: progress.level })} · ${
                      progress.needed
                        ? t('character.xp', { current: Math.round(progress.currentInLevel), needed: progress.needed })
                        : t('character.maxLevel')
                    }`}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <p className="truncate text-xl font-extrabold uppercase leading-none"><CharacterName id={id} /></p>
                  <p className="flex items-center gap-2 text-sm font-bold uppercase text-wood-600">
                    {t('character.gold')}
                    <GoldCounter amount={character.gold} />
                  </p>
                  <div>
                    <p className="text-sm font-bold uppercase text-wood-600">{t('calendar.payout')}</p>
                    <Vnd amount={payout[id]} className="text-sm text-ink" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
