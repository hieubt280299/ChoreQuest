import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Calendar, Gamepad, Home, MoreHorizontal, Shirt, Skull, Sliders, Sword, TreePine } from 'pixelarticons/react';
import { useRef, useState } from 'react';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import { useWheelBusy } from '../../hooks/useWheelBusy';
import { useAuth } from '../../context/AuthContext';
import { FIRE } from '../../assets/sprites';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { AppView } from '../../types';
import { formatDay, getLevelFromXp, skillPointsAvailable } from '../../utils/calculations';
import { flipsLeft } from '../../utils/bossCards';
import type { TranslationKey } from '../../utils/i18n';
import { Icon } from '../ui/Icon';
import { InstallButton } from '../ui/InstallButton';
import { pixelEase } from '../ui/Modal';
import { PixelSprite } from '../ui/pixel/PixelSprite';

/** The app's sections. `demoOnly`: shown only in demo mode (the Demo mode tab). */
const items: { id: AppView; icon: typeof Home; label: TranslationKey; demoOnly?: boolean }[] = [
  { id: 'dashboard', icon: Home, label: 'nav.dashboard' },
  { id: 'tasks', icon: Sword, label: 'nav.tasks' },
  // The Weekly Boss Raid's own screen (v1.11).
  { id: 'boss', icon: Skull, label: 'nav.boss' },
  { id: 'skills', icon: TreePine, label: 'nav.skills' },
  { id: 'history', icon: BookOpen, label: 'nav.history' },
  { id: 'calendar', icon: Calendar, label: 'nav.calendar' },
  { id: 'settings', icon: Sliders, label: 'nav.settings' },
  { id: 'demo', icon: Gamepad, label: 'nav.demo', demoOnly: true },
];

/** The sections this player can open: the Demo mode tab only in demo mode. */
function useNavItems() {
  const { demoMode } = useAuth();
  return items.filter((item) => !item.demoOnly || demoMode);
}

/** Unspent skill points of the character this player controls (0 when they can't act). */
function useUnspentPoints(): number {
  const { state, activeCharacter, canActAs } = useGame();
  if (!canActAs(activeCharacter)) return 0;
  const character = state.characters[activeCharacter];
  return skillPointsAvailable(getLevelFromXp(character.xp), character.skills);
}

/** Reward card flips this player has left on a beaten boss (0 during a break, when cards can't be flipped). */
function useFlipsLeft(): number {
  const { rewardGrid, activeCharacter, canActAs, onBreak } = useGame();
  if (!rewardGrid || onBreak || !canActAs(activeCharacter)) return 0;
  return flipsLeft(rewardGrid, activeCharacter);
}

/** Quests are closed during a break between chronicles: the tab is greyed, with the opening day as its hint. */
function useQuestsClosed(): string | null {
  const { t, locale } = useLanguage();
  const { state, onBreak } = useGame();
  return onBreak ? t('break.opensOn', { date: formatDay(state.chronicle.startDate, locale, false) }) : null;
}

/** Pixel count bubble on a nav tab, e.g. unspent skill points on Skills, reward card flips on Boss. */
function TabBadge({ count, label, className = '' }: { count: number; label?: string; className?: string }) {
  const { t } = useLanguage();
  if (count <= 0) return null;
  return (
    <span
      className={`bg-brick-600 px-1 font-arcade text-[9px] leading-[16px] text-parchment-50 shadow-[0_0_0_2px_#2b1a12] ${className}`}
      aria-label={label ?? t('character.skillPoints', { count })}
    >
      {count}
    </span>
  );
}

/** Phone tabs: four main sections, the rest live in the "More" drawer. */
const PRIMARY: AppView[] = ['dashboard', 'tasks', 'boss', 'skills'];

/**
 * Phone navigation, fixed to the bottom edge: Home, Quests, Boss, Skills and a "More" tab that opens a drawer
 * with History, Calendar, Settings, the Wardrobe and, in demo mode, the Demo mode tab.
 */
export function BottomNav({
  view,
  onChange,
  onOpenWardrobe,
}: {
  view: AppView;
  onChange: (view: AppView) => void;
  onOpenWardrobe: () => void;
}) {
  const { t } = useLanguage();
  const points = useUnspentPoints();
  const flips = useFlipsLeft();
  const locked = useWheelBusy();
  const questsClosed = useQuestsClosed();
  const [moreOpen, setMoreOpen] = useState(false);
  const drawer = useRef<HTMLDivElement>(null);
  useDialogA11y(moreOpen, drawer, () => setMoreOpen(false));
  const shown = useNavItems();
  const MORE = shown.filter((item) => !PRIMARY.includes(item.id));
  const inMore = MORE.some((item) => item.id === view);
  const tabClass = (active: boolean) =>
    `px-tab relative flex-1 flex-col gap-0.5 px-1 py-1.5 text-[15px] leading-none ${active ? '-translate-y-1.5' : ''}`;

  return (
    <>
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            className="fixed inset-0 z-40 bg-wood-950/60 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12, ease: pixelEase(3) }}
            onClick={() => setMoreOpen(false)}
          >
            <motion.div
              ref={drawer}
              id="more-drawer"
              role="menu"
              aria-label={t('nav.more')}
              tabIndex={-1}
              className="px-panel px-panel-wood absolute inset-x-0 bottom-0 space-y-3 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-4 outline-none"
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              exit={{ y: 40 }}
              transition={{ duration: 0.18, ease: pixelEase(4) }}
              onClick={(event) => event.stopPropagation()}
            >
              {MORE.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  disabled={locked}
                  onClick={() => {
                    onChange(item.id);
                    setMoreOpen(false);
                  }}
                  aria-current={view === item.id ? 'page' : undefined}
                  className="px-tab w-full px-4 py-3 text-lg"
                >
                  <Icon as={item.icon} size={24} />
                  {t(item.label)}
                </button>
              ))}
              <button
                type="button"
                role="menuitem"
                disabled={locked}
                onClick={() => {
                  onOpenWardrobe();
                  setMoreOpen(false);
                }}
                className="px-tab w-full px-4 py-3 text-lg"
              >
                <Icon as={Shirt} size={24} />
                {t('cosmetics.title')}
              </button>
              <InstallButton variant="menu" menuItem onPrompted={() => setMoreOpen(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Own compositing layer, so the wheel's animation never repaints it. */}
      <nav data-app-bar className="px-panel-wood fixed bottom-0 left-0 right-0 z-50 border-t-4 border-ink px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 [transform:translateZ(0)] md:hidden">
        <div className="mx-auto flex max-w-lg justify-between gap-1.5">
          {shown
            .filter((item) => PRIMARY.includes(item.id))
            .map((item) => {
              const active = view === item.id;
              const closed = item.id === 'tasks' && !!questsClosed;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={(locked && !active) || closed}
                  title={closed ? questsClosed! : undefined}
                  onClick={() => {
                    onChange(item.id);
                    setMoreOpen(false);
                  }}
                  data-nav={item.id}
                  aria-current={active ? 'page' : undefined}
                  className={tabClass(active)}
                >
                  <Icon as={item.icon} size={24} />
                  {item.id === 'skills' && <TabBadge count={points} className="absolute right-1 top-1" />}
                  {item.id === 'boss' && <TabBadge count={flips} label={t('raid.flipsLeft', { count: flips })} className="absolute right-1 top-1" />}
                  <span className="max-w-full truncate">{t(item.label)}</span>
                </button>
              );
            })}
          <button
            type="button"
            disabled={locked && !inMore}
            onClick={() => setMoreOpen((value) => !value)}
            aria-expanded={moreOpen}
            aria-controls="more-drawer"
            aria-current={inMore ? 'page' : undefined}
            className={tabClass(inMore || moreOpen)}
          >
            <Icon as={inMore ? (MORE.find((item) => item.id === view)?.icon ?? MoreHorizontal) : MoreHorizontal} size={24} />
            <span className="max-w-full truncate">{inMore ? t(MORE.find((item) => item.id === view)!.label) : t('nav.more')}</span>
          </button>
        </div>
      </nav>
    </>
  );
}

export function SideNav({
  view,
  onChange,
  onOpenWardrobe,
}: {
  view: AppView;
  onChange: (view: AppView) => void;
  onOpenWardrobe: () => void;
}) {
  const { t } = useLanguage();
  const shown = useNavItems();
  const points = useUnspentPoints();
  const flips = useFlipsLeft();
  const locked = useWheelBusy();
  const questsClosed = useQuestsClosed();
  return (
    <aside className="hidden w-56 shrink-0 md:block">
      <div className="sticky top-24 space-y-5">
        <div className="px-panel px-panel-wood flex flex-col items-center gap-2 px-3 pb-3 pt-4">
          <PixelSprite frames={FIRE} fps={6} scale={3} />
          <p className="px-wordmark text-[13px]">ChoreQuest</p>
        </div>
        <div className="space-y-3 px-1">
          {shown.map((item) => {
            const active = view === item.id;
            const closed = item.id === 'tasks' && !!questsClosed;
            return (
              <button
                key={item.id}
                type="button"
                disabled={(locked && !active) || closed}
                title={closed ? questsClosed! : undefined}
                onClick={() => onChange(item.id)}
                data-nav={item.id}
                aria-current={active ? 'page' : undefined}
                className={`px-tab w-full px-4 py-2.5 text-lg ${active ? 'translate-x-2' : ''}`}
              >
                <Icon as={item.icon} size={24} />
                {t(item.label)}
                {item.id === 'skills' && <TabBadge count={points} className="ml-auto" />}
                {item.id === 'boss' && <TabBadge count={flips} label={t('raid.flipsLeft', { count: flips })} className="ml-auto" />}
              </button>
            );
          })}
          <button type="button" disabled={locked} onClick={onOpenWardrobe} className="px-tab w-full px-4 py-2.5 text-lg">
            <Icon as={Shirt} size={24} />
            {t('cosmetics.title')}
          </button>
          <InstallButton variant="menu" />
        </div>
      </div>
    </aside>
  );
}
