import { Calendar, Check, CircleInfo, Coins, Hourglass, Lock, Monitor, Pencil, Script, Sparkles, Sword, Trophy } from 'pixelarticons/react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { TASK_GROUPS } from '../../constants/gameRules';
import { TASK_CATEGORIES, useGame, type ActionResult } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { LanguageCode, TaskGroup } from '../../types';
import { addDays, formatDateRange, localDateKey } from '../../utils/calculations';
import { nextStartRange, pickedNextStart } from '../../utils/chronicleBreak';
import { PixelSwitch } from '../ui/PixelSwitch';
import type { TranslationKey } from '../../utils/i18n';
import { taskName } from '../../utils/taskNames';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { MoneyInput } from '../ui/MoneyInput';
import { PageHeader } from '../ui/PageHeader';
import { Tooltip } from '../ui/Tooltip';
import { AudioSettingsCard } from './AudioSettingsCard';
import { ChangePasswordForm } from './ChangePassword';
import { SettingsQualityToggle } from './SettingsQualityToggle';
import { DeleteAccountButton } from './DeleteAccountButton';
import { SignInMethods } from './SignInMethods';
import { HouseholdCard } from './HouseholdCard';
import { InstallAppCard } from './InstallAppCard';
import { NewLegendCard } from './NewLegendCard';
import { NotificationsSetting } from './NotificationsSetting';
import { ResetQuestsButton } from './ResetQuestsButton';
import { PatchNotesModal } from './PatchNotesModal';
import { APP_VERSION } from '../../constants/patchNotes';
import { DemoTryBoss } from './DemoTryBoss';

function SectionTitle({ icon, children }: { icon: typeof Coins; children: string }) {
  return (
    <h3 className="mb-4 flex items-center gap-2 text-xl font-extrabold uppercase tracking-wide text-brick-600">
      <Icon as={icon} size={24} />
      {children}
    </h3>
  );
}

/** Heading of a group of settings cards (Preferences / Household / Account), on the page background. */
function GroupTitle({ children }: { children: string }) {
  return <h2 className="px-title pt-2 text-2xl">{children}</h2>;
}

/** Small uppercase label for one setting inside a card. */
function FieldLabel({ children }: { children: string }) {
  return <p className="mb-2 text-base font-extrabold uppercase tracking-wide text-wood-700">{children}</p>;
}


/** Shown on household settings a non-moderator can view but not change. */
function ModeratorOnlyNote() {
  const { t } = useLanguage();
  return (
    <p className="mb-4 flex items-center gap-2 text-base font-bold text-wood-600">
      <Icon as={Lock} size={24} />
      {t('household.moderatorOnly')}
    </p>
  );
}

/** The chronicle's rules in one card: its end date and the prize pool. */
/** Demo only: end the chronicle with a month of sample quests, to see its results right away. */
function FinishDemoChronicle() {
  const { t } = useLanguage();
  const { finishDemoChronicle } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t('settings.demoFinishHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = finishDemoChronicle();
          setError(result.ok ? null : result.error);
        }}
      >
        <Icon as={Trophy} size={24} />
        {t('settings.demoFinish')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/** Demo only: beat this week's boss with sample quests, to try the victory screen and the reward cards (v1.11). */
function DemoBoss() {
  const { t } = useLanguage();
  const { beatDemoBoss } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t('settings.demoBossHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = beatDemoBoss();
          setError(result.ok ? null : result.error);
        }}
      >
        <Icon as={Sword} size={24} />
        {t('settings.demoBoss')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/**
 * Demo only: check a break from both ends. "Try a break" ends the chronicle and starts a short break; during it, "End the
 * break now" starts the new chronicle today.
 */
function DemoBreak() {
  const { t } = useLanguage();
  const { onBreak, startDemoBreak, endDemoBreak } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  return (
    <div className="mt-5 space-y-2 border-t-2 border-ink/10 pt-4">
      <p className="text-sm text-wood-600">{t(onBreak ? 'settings.demoEndBreakHint' : 'settings.demoBreakHint')}</p>
      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          const result = onBreak ? endDemoBreak() : startDemoBreak();
          setError(result.ok ? null : result.error);
        }}
      >
        <Icon as={Hourglass} size={24} />
        {t(onBreak ? 'settings.demoEndBreak' : 'settings.demoBreak')}
      </Button>
      {error && (
        <p className="text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/** A date field that saves on "Save" (a draft until then), for the chronicle's dates. */
function DateField({
  label,
  value,
  min,
  max,
  disabled,
  onSave,
}: {
  label: string;
  value: string;
  min: string;
  max?: string;
  disabled: boolean;
  onSave: (date: string) => ActionResult;
}) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<TranslationKey | null>(null);
  useEffect(() => {
    setDraft(value);
    setError(null);
  }, [value]);
  return (
    <div className="mt-5">
      <FieldLabel>{label}</FieldLabel>
      <form
        className="flex flex-wrap items-center gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const result = onSave(draft);
          setError(result.ok ? null : result.error);
        }}
      >
        <input
          type="date"
          className="px-input min-w-0 flex-1"
          aria-label={label}
          value={draft}
          min={min}
          max={max}
          disabled={disabled}
          onChange={(event) => {
            setDraft(event.target.value);
            setError(null);
          }}
        />
        {!disabled && draft !== value && (
          <Button type="submit" disabled={!draft}>
            {t('tasks.save')}
          </Button>
        )}
      </form>
      {error && (
        <p className="mt-3 text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}

/**
 * The break option (v1.10): off, the next chronicle starts the day after this one ends; on, a moderator picks a later
 * start (up to 31 days after), and the days between are a break. During a break only the upcoming start can move: the
 * option is hidden, so a start is never set two chronicles ahead.
 */
function NextStartSettings() {
  const { t } = useLanguage();
  const { state, onBreak, canEditSettings, setNextChronicleStart, moveBreakStart } = useGame();
  const { chronicle } = state;
  const today = localDateKey();
  const { min, max } = nextStartRange(chronicle.endDate);
  const picked = pickedNextStart(state) ?? '';
  const last = state.prizeHistory[0];
  return (
    <>
      {onBreak && last && (
        <DateField
          label={t('chronicle.breakStart', { id: chronicle.id })}
          value={chronicle.startDate}
          min={addDays(today, 1)}
          max={nextStartRange(last.endDate).max}
          disabled={!canEditSettings}
          onSave={moveBreakStart}
        />
      )}
      {!onBreak && (
        <div className="mt-5 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <FieldLabel>{t('chronicle.chooseNext')}</FieldLabel>
            <p className="text-sm text-wood-600">{t('chronicle.chooseNextHint')}</p>
          </div>
          <PixelSwitch
            checked={!!state.chooseNextStart}
            onChange={(checked) => setNextChronicleStart(checked)}
            label={t('chronicle.chooseNext')}
            disabled={!canEditSettings}
          />
        </div>
      )}
      {!onBreak && state.chooseNextStart && (
        <DateField
          label={t('chronicle.nextStart')}
          value={picked}
          min={min}
          max={max}
          disabled={!canEditSettings}
          onSave={(date) => setNextChronicleStart(true, date)}
        />
      )}
    </>
  );
}

function ChronicleCard() {
  const { t, locale } = useLanguage();
  const { demoMode } = useAuth();
  const { state, canEditSettings, setChronicleEndDate, setPrizePool } = useGame();
  const [error, setError] = useState<TranslationKey | null>(null);
  const { chronicle } = state;
  const today = localDateKey();
  const min = chronicle.startDate > today ? chronicle.startDate : today;
  // Edits stay a draft until Save, so picking a date doesn't end the chronicle mid-typing.
  const [draft, setDraft] = useState(chronicle.endDate);
  useEffect(() => {
    setDraft(chronicle.endDate);
    setError(null);
  }, [chronicle.endDate]);
  const dirty = draft !== chronicle.endDate;

  const save = () => {
    const result = setChronicleEndDate(draft);
    setError(result.ok ? null : result.error);
  };

  return (
    <Card>
      <SectionTitle icon={Calendar}>{t('settings.chronicle')}</SectionTitle>
      {!canEditSettings && <ModeratorOnlyNote />}
      <p className="mb-4 text-lg font-extrabold">
        {t('chronicle.label', { id: chronicle.id })}
        <span className="ml-2 text-base font-bold text-wood-600">{formatDateRange(chronicle.startDate, chronicle.endDate, locale)}</span>
        <Tooltip
          label={<Icon as={CircleInfo} size={24} className="text-wood-600" />}
          ariaLabel={t('common.info')}
          content={t('chronicle.endHint')}
          triggerClassName="px-hit ml-2 align-middle"
          align="right"
        />
      </p>
      <FieldLabel>{t('chronicle.endDate')}</FieldLabel>
      <form
        className="flex flex-wrap items-center gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <input
          type="date"
          className="px-input min-w-0 flex-1"
          aria-label={t('chronicle.endDate')}
          value={draft}
          min={min}
          disabled={!canEditSettings}
          onChange={(event) => {
            setDraft(event.target.value);
            setError(null);
          }}
        />
        {canEditSettings && dirty && (
          <Button type="submit" disabled={!draft}>
            {t('tasks.save')}
          </Button>
        )}
      </form>
      {error && (
        <p className="mt-3 text-base font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
      <div className="mt-5">
        <FieldLabel>{t('settings.prize')}</FieldLabel>
        <MoneyInput
          value={state.prizePool}
          onChange={(amount) => setPrizePool(amount)}
          locale={locale}
          disabled={!canEditSettings}
          aria-label={t('settings.prize')}
        />
      </div>
      <NextStartSettings />
      {demoMode && <FinishDemoChronicle />}
      {demoMode && <DemoBreak />}
      {demoMode && <DemoTryBoss />}
      {demoMode && <DemoBoss />}
    </Card>
  );
}

export function SettingsView() {
  const { t, language, setLanguage } = useLanguage();
  const [changingPassword, setChangingPassword] = useState(false);
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [showAllQuests, setShowAllQuests] = useState(false);
  const { state, canEditSettings, upsertTask } = useGame();
  const { demoMode, user, logout, exitDemo } = useAuth();

  return (
    <section className="space-y-6">
      <PageHeader title={t('settings.title')} />
      <InstallAppCard />

      {/* This device only: sound, graphics, language and notifications. */}
      <GroupTitle>{t('settings.group.preferences')}</GroupTitle>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <AudioSettingsCard />
        <Card>
          <SectionTitle icon={Monitor}>{t('settings.display')}</SectionTitle>
          <SettingsQualityToggle />
          <div className="mt-5 border-t-[3px] border-ink/15 pt-5">
            <FieldLabel>{t('settings.language')}</FieldLabel>
            <div className="flex flex-wrap gap-3">
              {(['en', 'vi'] as LanguageCode[]).map((code) => (
                <Button
                  key={code}
                  variant={language === code ? 'primary' : 'secondary'}
                  aria-pressed={language === code}
                  onClick={() => setLanguage(code)}
                >
                  {code === 'en' ? 'English' : 'Tiếng Việt'}
                </Button>
              ))}
            </div>
          </div>
          <NotificationsSetting />
        </Card>
      </div>

      {/* Shared by the household; changes are moderator-only. */}
      <GroupTitle>{t('settings.group.household')}</GroupTitle>
      <HouseholdCard />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <ChronicleCard />
        <Card>
          <SectionTitle icon={Script}>{t('settings.tasks')}</SectionTitle>
          {!canEditSettings && <ModeratorOnlyNote />}
          {/* The quest list opens in a dialog, so it never stretches this card (or the one beside it on wide screens);
              resetting lives inside it. */}
          <Button variant="secondary" className="w-full" aria-haspopup="dialog" onClick={() => setShowAllQuests(true)}>
            <Icon as={canEditSettings ? Pencil : Script} size={24} />
            {t(canEditSettings ? 'settings.editQuests' : 'settings.showAllQuests', { count: state.tasks.length })}
          </Button>
          <Modal wide open={showAllQuests} onClose={() => setShowAllQuests(false)} title={t('settings.tasks')}>
            <div className="space-y-4">
            <fieldset id="quest-config" disabled={!canEditSettings} className="space-y-4 disabled:opacity-70">
              {state.tasks.map((task) => {
                const name = taskName(task, language);
                return (
                  <div key={task.id} className="px-slot flex flex-wrap items-center gap-3 p-3">
                    <p className="min-w-40 flex-1 text-lg font-extrabold">{name}</p>
                    <select
                      value={task.group}
                      aria-label={`${name}: ${t('tasks.group')}`}
                      onChange={(event) => upsertTask({ ...task, group: event.target.value as TaskGroup })}
                      className="px-input w-auto py-1 text-base"
                    >
                      {TASK_GROUPS.map((group) => (
                        <option key={group} value={group}>
                          {t(`group.${group}`)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={task.category}
                      aria-label={`${name}: ${t('tasks.category')}`}
                      onChange={(event) =>
                        upsertTask({ ...task, category: event.target.value as (typeof TASK_CATEGORIES)[number] })
                      }
                      className="px-input w-auto py-1 text-base"
                    >
                      {TASK_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {t(`category.${category}` as TranslationKey)}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-sm font-extrabold uppercase text-moss-700">
                      XP
                      <input
                        type="number"
                        className="px-input w-20 py-1 text-base"
                        value={task.xp}
                        onChange={(event) => upsertTask({ ...task, xp: Number(event.target.value) })}
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-sm font-extrabold uppercase text-ember-700">
                      {t('tasks.gold')}
                      <input
                        type="number"
                        className="px-input w-20 py-1 text-base"
                        value={task.gold}
                        onChange={(event) => upsertTask({ ...task, gold: Number(event.target.value) })}
                      />
                    </label>
                    <label className="flex items-center gap-2 text-base font-bold">
                      <input
                        type="checkbox"
                        className="px-check"
                        checked={task.enabled}
                        onChange={(event) => upsertTask({ ...task, enabled: event.target.checked })}
                      />
                      {t('settings.enabled')}
                    </label>
                    {/* Moderate quests can ask for effort (Light / Normal / Heavy) when completed; off by default. */}
                    {task.group === 'main' && (
                      <label className="flex items-center gap-2 text-base font-bold">
                        <input
                          type="checkbox"
                          className="px-check"
                          checked={task.intensityEnabled === true}
                          onChange={(event) => upsertTask({ ...task, intensityEnabled: event.target.checked })}
                        />
                        {t('settings.intensity')}
                      </label>
                    )}
                  </div>
                );
              })}
            </fieldset>
              <ResetQuestsButton />
            </div>
          </Modal>
        </Card>
      </div>
      {/* Only once a player reaches the level cap (the mastery card points here). */}
      <NewLegendCard />

      {/* Account, with its rarely used action in a quiet footer. */}
      <GroupTitle>{t('settings.group.account')}</GroupTitle>
      <Card>
        {user?.email && <p className="text-lg font-extrabold [overflow-wrap:anywhere]">{user.email}</p>}
        <p className="text-base text-wood-600">{demoMode ? t('settings.demo') : t('settings.cloud')}</p>
        {user && (
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void logout()}>
              {t('auth.logout')}
            </Button>
            {user.hasPassword && (
              <Button
                variant="secondary"
                aria-expanded={changingPassword}
                onClick={() => {
                  setChangingPassword((value) => !value);
                  setPasswordChanged(false);
                }}
              >
                <Icon as={Lock} size={24} />
                {t('password.title')}
              </Button>
            )}
          </div>
        )}
        {passwordChanged && (
          <p className="mt-4 flex items-center gap-2 text-base font-extrabold text-moss-700" role="status">
            <Icon as={Check} size={24} />
            {t('password.changed')}
          </p>
        )}
        {user?.hasPassword && changingPassword && (
          <ChangePasswordForm
            onCancel={() => setChangingPassword(false)}
            onDone={() => {
              setChangingPassword(false);
              setPasswordChanged(true);
            }}
          />
        )}
        {demoMode && !user && (
          <Button className="mt-4" variant="secondary" onClick={exitDemo}>
            {t('auth.exitDemo')}
          </Button>
        )}
        <SignInMethods />
        {user && (
          <div className="mt-5 flex justify-end border-t-[3px] border-ink/15 pt-2">
            <DeleteAccountButton />
          </div>
        )}
      </Card>

      {/* The app itself: which version this is, and what changed. */}
      <GroupTitle>{t('settings.group.about')}</GroupTitle>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-arcade text-xs text-wood-700">{t('settings.version', { version: APP_VERSION })}</span>
        <Button variant="secondary" onClick={() => setPatchNotesOpen(true)}>
          <Icon as={Sparkles} size={24} />
          {t('patch.open')}
        </Button>
        <PatchNotesModal open={patchNotesOpen} onClose={() => setPatchNotesOpen(false)} />
      </Card>
    </section>
  );
}
