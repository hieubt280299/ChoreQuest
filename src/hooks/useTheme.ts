import { useEffect, useSyncExternalStore } from 'react';
import { DEFAULT_THEME, isThemeId } from '../constants/cosmetics';
import { useGame } from '../context/GameContext';
import { useHousehold } from '../context/HouseholdContext';
import { loadTheme } from '../themes';
import type { ThemeId } from '../types';
import { activeTrial, themeAvailable } from '../utils/trials';

// Each player's theme is a preference on their own device, kept per household: themes are unlocked by a
// household, so joining another one starts back on the default.

const listeners = new Set<() => void>();
const keyFor = (scope: string) => `chorequest.theme.${scope}`;

function read(scope: string): ThemeId {
  try {
    const stored = localStorage.getItem(keyFor(scope));
    return isThemeId(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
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
    try {
      localStorage.setItem(keyFor(scope), next);
    } catch {
      // Storage unavailable: the theme still changes until the page reloads.
    }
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
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      return;
    }
    setTheme(trial.theme);
    // Runs once per trial and household; `setTheme` is a fresh function each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, scope, trial?.id]);
}

/**
 * Applies a theme to the page (`<html data-theme>`) once its lazily loaded CSS is in, back to the default
 * when unmounted.
 */
export function useApplyTheme(theme: ThemeId) {
  useEffect(() => {
    let alive = true;
    void loadTheme(theme).then(() => {
      if (alive) document.documentElement.dataset.theme = theme;
    });
    return () => {
      alive = false;
      document.documentElement.dataset.theme = DEFAULT_THEME;
    };
  }, [theme]);
}
