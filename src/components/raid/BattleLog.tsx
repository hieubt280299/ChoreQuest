import { Script, Sword } from 'pixelarticons/react';
import { WEAKNESS_MULTIPLIER } from '../../constants/bosses';
import { recipientsOf } from '../../constants/characters';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { BossId, TaskLog } from '../../types';
import { isWeakTo, type BossFight } from '../../utils/bossRaid';
import { formatGold, parseDateKey } from '../../utils/calculations';
import { taskName } from '../../utils/taskNames';
import { CharacterAvatar } from '../ui/CharacterAvatar';
import { Icon } from '../ui/Icon';

/**
 * This week's hits on the boss, newest first: who struck (both avatars for a quest done together), the quest, its day,
 * a sword "x2" on the boss's weakness, and the damage (or "Miss" on the Ogre's Wind).
 */
export function BattleLog({ boss, fight, hits }: { boss: BossId; fight: BossFight; hits: TaskLog[] }) {
  const { t, language, locale } = useLanguage();
  const { state } = useGame();
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const rows = [...hits].reverse();
  return (
    <section className="raid-panel space-y-2 p-4" aria-labelledby="battle-log">
      <h3 id="battle-log" className="flex items-center gap-2 text-xl font-extrabold uppercase leading-none text-[#f59e0b]">
        <Icon as={Script} size={24} />
        {t('raid.log.title')}
      </h3>
      {rows.length === 0 ? (
        <p className="text-base font-bold text-[#fffbeb]/80">{t('raid.log.empty')}</p>
      ) : (
        <ul className="px-scroll max-h-72 space-y-1.5 overflow-y-auto overscroll-contain pr-1" tabIndex={0} aria-label={t('raid.log.title')}>
          {rows.map((log) => {
            const hit = fight.hits[log.id];
            const task = state.tasks.find((item) => item.id === log.taskId);
            return (
              <li key={log.id} className="flex items-center gap-2 bg-[#140c16]/70 px-2 py-1.5 shadow-[0_0_0_1px_#3a2208]">
                <span className="flex shrink-0 items-end">
                  {recipientsOf(log.completedBy).map((id) => (
                    <CharacterAvatar key={id} id={id} scale={1} framed={false} />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-extrabold leading-tight text-[#fffbeb]">{task ? taskName(task, language) : log.taskId}</span>
                  <span className="text-xs font-bold uppercase text-[#fffbeb]/60">{weekday.format(parseDateKey(log.date))}</span>
                </span>
                {isWeakTo(boss, log) && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 bg-[#a3121f] px-1 py-0.5 leading-none text-[#fffbeb]" title={t('raid.weakChip')}>
                    <Icon as={Sword} size={12} />
                    <span className="font-arcade text-[9px]">x{WEAKNESS_MULTIPLIER}</span>
                  </span>
                )}
                <span className={`shrink-0 ${hit?.missed ? 'text-sm font-extrabold uppercase text-[#a0a8b0]' : 'font-arcade text-[11px] text-[#ffd700]'}`}>
                  {hit?.missed ? t('raid.miss') : `-${formatGold(hit?.damage ?? 0)}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
