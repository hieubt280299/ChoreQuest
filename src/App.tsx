import { useCallback, useEffect, useState } from 'react';
import { AuthScreen } from './components/auth/AuthScreen';
import { CosmeticPicker } from './components/cosmetics/CosmeticPicker';
import { RewardBanner } from './components/cosmetics/RewardBanner';
import { RewardPickerModal } from './components/cosmetics/RewardPickerModal';
import { TrialBanner } from './components/cosmetics/TrialBanner';
import { QuestsClosed } from './components/tasks/QuestsClosed';
import { BottomNav, SideNav } from './components/auth/Navigation';
import { OnboardingScreen } from './components/auth/OnboardingScreen';
import { ProfileSwitcher } from './components/auth/ProfileSwitcher';
import { CalendarView } from './components/calendar/CalendarView';
import { DashboardView } from './components/dashboard/DashboardView';
import { HeartToast } from './components/dashboard/HeartToast';
import { InviteBanner } from './components/dashboard/InviteBanner';
import { HistoryView } from './components/history/HistoryView';
import { SettingsView } from './components/settings/SettingsView';
import { SkillPickerModal } from './components/skills/SkillPickerModal';
import { SkillsView } from './components/skills/SkillsView';
import { RewardModal } from './components/tasks/RewardModal';
import { TasksView } from './components/tasks/TasksView';
import { AudioToggle } from './components/ui/AudioToggle';
import { LanguageToggle } from './components/ui/LanguageToggle';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { OfflineBadge } from './components/ui/OfflineBadge';
import { SyncErrorToast } from './components/ui/SyncErrorToast';
import { StartupNotices } from './components/chronicle/StartupNotices';
import { BossVictoryWatcher } from './components/raid/BossVictoryWatcher';
import { BossView } from './components/raid/BossView';
import { DemoView } from './components/demo/DemoView';
import { useAudio } from './context/AudioContext';
import { useAuth } from './context/AuthContext';
import { useGame } from './context/GameContext';
import { useHousehold } from './context/HouseholdContext';
import { useApplyTheme, useTheme, useTrialTheme } from './hooks/useTheme';
import { usePushRefresh } from './hooks/usePushRefresh';
import { isWheelBusy } from './hooks/useWheelBusy';
import type { AppView, CharacterId } from './types';
import { getLevelFromXp, skillPointsAvailable } from './utils/calculations';
import { clearInvite } from './utils/invite';
import { CHARACTER_IDS } from './constants/characters';

export default function App() {
  const { user, demoMode, loading: authLoading } = useAuth();
  // The demo's Christmas music preview stops when the demo does.
  const { setSongPreview } = useAudio();
  useEffect(() => {
    if (!demoMode) setSongPreview(null);
  }, [demoMode, setSongPreview]);
  const { status } = useHousehold();
  // An invite link has done its job once the player is in a household.
  useEffect(() => {
    if (status === 'ready') clearInvite();
  }, [status]);
  const { state, loading: gameLoading, activeCharacter, canActAs, onBreak } = useGame();
  const [view, setViewState] = useState<AppView>('dashboard');
  // The Demo mode tab is only there in demo mode: leaving the demo goes back Home.
  useEffect(() => {
    if (!demoMode && view === 'demo') setViewState('dashboard');
  }, [demoMode, view]);
  // No leaving the Home tab while the wheel spins: its result card would never show.
  const setView = (next: AppView) => {
    if (!isWheelBusy()) setViewState(next);
  };
  const [skillCharacter, setSkillCharacter] = useState<CharacterId | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  // Chronicle rewards have their own dialog, apart from the Wardrobe.
  const [rewardsOpen, setRewardsOpen] = useState(false);
  // The Boss screen plays the victory (fanfare, the boss collapsing) the first time it opens after a win.
  const [bossCelebrate, setBossCelebrate] = useState(false);
  const closeRewards = useCallback(() => setRewardsOpen(false), []);
  // This player's theme (per device), applied to the whole page.
  const { theme } = useTheme();
  useApplyTheme(status === 'ready' || status === 'demo' ? theme : 'hearth');
  // During a cosmetic trial, this device starts on the trial's theme once.
  useTrialTheme((status === 'ready' || status === 'demo') && !gameLoading);
  // Keeps this device's notification subscription current.
  usePushRefresh();

  if (authLoading) return <LoadingScreen />;
  if (!user && !demoMode) return <AuthScreen />;
  // Online play requires a household; only the offline demo skips this.
  if (status === 'loading') return <LoadingScreen />;
  if (status === 'none') return <OnboardingScreen />;
  if (gameLoading) return <LoadingScreen />;

  return (
    <div className="max-w-full overflow-x-clip">
      {/* Fixed top bar: sound and character controls stay in reach while the page scrolls. */}
      <header data-app-bar className="px-panel-wood fixed inset-x-0 top-0 z-50 border-b-4 border-ink [transform:translateZ(0)]">
        {/* Phones: the controls come first; the wordmark only shows when there's room for it (the app's name is on the
            bottom bar's screens and the desktop menu anyway), so nothing ever runs off the bar. */}
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4 md:justify-end">
          <p className="px-wordmark hidden min-w-0 truncate text-[11px] min-[480px]:block md:hidden">ChoreQuest</p>
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3 md:ml-0">
            <LanguageToggle />
            <AudioToggle />
            <ProfileSwitcher onOpenWardrobe={() => setWardrobeOpen(true)} />
          </div>
        </div>
      </header>
      <div className="mx-auto flex min-h-screen max-w-6xl gap-8 px-4 pb-32 pt-20 md:pb-10">
        <SideNav view={view} onChange={setView} onOpenWardrobe={() => setWardrobeOpen(true)} />
        <main className="min-w-0 flex-1 space-y-6">
          <OfflineBadge />
          <InviteBanner />
          <RewardBanner onOpen={() => setRewardsOpen(true)} />
          <TrialBanner onOpenWardrobe={() => setWardrobeOpen(true)} />
          {/* Each page fades in (opacity only: a transform here would trap the pages' fixed toasts and dialogs). */}
          <div key={view} className="view-in">
            {view === 'dashboard' && <DashboardView onNavigate={setView} onOpenRewards={() => setRewardsOpen(true)} />}
            {view === 'tasks' && (onBreak ? <QuestsClosed /> : <TasksView />)}
            {view === 'boss' && <BossView celebrate={bossCelebrate} onCelebrated={() => setBossCelebrate(false)} />}
            {view === 'skills' && <SkillsView />}
            {view === 'history' && <HistoryView />}
            {view === 'calendar' && <CalendarView />}
            {view === 'settings' && <SettingsView />}
            {view === 'demo' && demoMode && <DemoView onWatchBoss={() => setView('boss')} />}
          </div>
        </main>
      </div>
      <BottomNav view={view} onChange={setView} onOpenWardrobe={() => setWardrobeOpen(true)} />
      <RewardModal
        onAssignSkills={() => {
          const leveled = CHARACTER_IDS.find((id) => {
            const character = state.characters[id];
            return canActAs(id) && skillPointsAvailable(getLevelFromXp(character.xp), character.skills) > 0;
          });
          setSkillCharacter(leveled ?? activeCharacter);
          setView('skills');
        }}
      />
      <SkillPickerModal open={!!skillCharacter} characterId={skillCharacter} onClose={() => setSkillCharacter(null)} />
      <CosmeticPicker
        open={wardrobeOpen}
        onClose={() => setWardrobeOpen(false)}
        onOpenRewards={() => {
          setWardrobeOpen(false);
          setRewardsOpen(true);
        }}
      />
      <RewardPickerModal open={rewardsOpen} onClose={closeRewards} />
      <SyncErrorToast />
      <HeartToast />
      <StartupNotices onOpenRewards={() => setRewardsOpen(true)} onOpenSkills={() => setView('skills')} />
      <BossVictoryWatcher
        onVictory={() => {
          setBossCelebrate(true);
          setView('boss');
        }}
      />
    </div>
  );
}
