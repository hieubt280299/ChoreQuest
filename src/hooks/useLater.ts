import { useCallback, useEffect, useRef } from 'react';

/**
 * Runs something once after a delay, for short UI states ("Copied!", a button cooling down). A new call replaces the
 * pending one, so a quick second tap isn't cut short by the first timer, and leaving the screen cancels it.
 */
export function useLater(): (action: () => void, ms: number) => void {
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return useCallback((action: () => void, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(action, ms);
  }, []);
}
