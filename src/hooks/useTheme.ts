import { useEffect, useSyncExternalStore } from 'react';
import { DEFAULT_THEME, isThemeId } from '../constants/cosmetics';
import { useGame } from '../context/GameContext';
import { useHousehold } from '../context/HouseholdContext';
import { loadTheme, STATUS_BAR } from '../themes';
import type { ThemeId } from '../types';
import { activeTrial, themeAvailable } from '../utils/trials';
import { readStorage, writeStorage } from '../utils/storage';

// Each player's theme is a preference on their own device, kept per household: themes are unlocked by a
// household, so joining another one starts back on the default.

const listeners = new Set<() => void>();
const keyFor = (scope: string) => `chorequest.theme.${scope}`;

function read(scope: string): ThemeId {
  const stored = readStorage(keyFor(scope));
  return isThemeId(stored) ? stored : DEFAULT_THEME;
}

/** The storage scope for the current player: their household, or the offline demo. */
export function useThemeScope(): string | null {
  const { status, household } = useHousehold();
  if (status === 'demo') return 'demo';
  return status === 'ready' && household ? household.id : null;
}

/**
 * The theme this player picked. It falls back to the default while it can't be worn: not unlocked in this household,
 * nor free in a running trial. The choice stays saved, so a theme unlocked later comes straight back.
 */
export function useTheme(): { theme: ThemeId; setTheme: (theme: ThemeId) => void } {
  const scope = useThemeScope();
  const { state, today } = useGame();
  const chosen = useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => (scope ? read(scope) : DEFAULT_THEME),
  );
  const theme = themeAvailable(state.cosmetics, chosen, today) ? chosen : DEFAULT_THEME;
  const setTheme = (next: ThemeId) => {
    if (!scope) return;
    // Storage unavailable: the theme still changes until the page reloads.
    writeStorage(keyFor(scope), next);
    listeners.forEach((listener) => listener());
  };
  return { theme, setTheme };
}

/** Marks that this device has been put on a trial's theme (per household), so it happens once. */
export const trialSeenKey = (trialId: string, scope: string) => `chorequest.trial.${trialId}.${scope}`;

/**
 * Puts this device on a running trial's theme the first time the app opens during it (once per trial and household).
 * The player can switch away right after; the trial never switches them back.
 */
export function useTrialTheme(ready: boolean) {
  const scope = useThemeScope();
  const { today } = useGame();
  const { setTheme } = useTheme();
  const trial = activeTrial(today);
  useEffect(() => {
    if (!ready || !scope || !trial) return;
    const key = trialSeenKey(trial.id, scope);
    // Once per trial and household; if it can't be remembered, don't switch at all (it would every launch).
    if (readStorage(key) || !writeStorage(key, '1')) return;
    setTheme(trial.theme);
    // Runs once per trial and household; `setTheme` is a fresh function each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, scope, trial?.id]);
}

/** The status bar outside the game (sign-in, loading): the page's own brown, as in index.html. */
const PLAIN_STATUS_BAR = '#3d2518';
const paintStatusBar = (color: string) => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);

/**
 * Applies a theme to the page (`<html data-theme>`, and the phone's status bar) once its lazily loaded CSS is in, back to
 * the default when unmounted.
 */
export function useApplyTheme(theme: ThemeId) {
  useEffect(() => {
    let alive = true;
    void loadTheme(theme).then(() => {
      if (!alive) return;
      document.documentElement.dataset.theme = theme;
      paintStatusBar(STATUS_BAR[theme]);
    });
    return () => {
      alive = false;
      document.documentElement.dataset.theme = DEFAULT_THEME;
      paintStatusBar(PLAIN_STATUS_BAR);
    };
  }, [theme]);
}
