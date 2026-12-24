import { useEffect, useRef } from 'react';
import { useGame } from '../../context/GameContext';
import { useDialogOpen } from '../../hooks/useDialogOpen';
import { useThemeScope } from '../../hooks/useTheme';
import { useWheelBusy } from '../../hooks/useWheelBusy';
import { readStorage, writeStorage } from '../../utils/storage';

const seenKey = (scope: string, characterId: string) => `chorequest.bossSeen.${scope}.${characterId}`;
/** A moment for the quest's toast before the Boss screen opens on the winning hit. */
const DELAY_MS = 1200;

/**
 * After the household beats a boss, the first time each player opens the app (the last hitter right away) it goes to
 * the Boss screen, which replays the winning hits and plays the victory, then shows the reward cards. Remembered on the
 * device by boss week. It waits until no dialog is open (a level-up card, What's New), so it never interrupts one, and
 * until the Wheel has stopped: no screen can be opened while it turns.
 */
export function BossVictoryWatcher({ onVictory }: { onVictory: () => void }) {
  const { rewardGrid, activeCharacter, canActAs } = useGame();
  const scope = useThemeScope();
  const otherDialog = useDialogOpen();
  const wheelBusy = useWheelBusy();
  const week = rewardGrid?.week ?? null;
  const key = scope ? seenKey(scope, activeCharacter) : null;
  const victory = useRef(onVictory);
  victory.current = onVictory;

  useEffect(() => {
    if (otherDialog || wheelBusy || !week || !key || !canActAs(activeCharacter)) return;
    if (readStorage(key) === week) return;
    const id = window.setTimeout(() => {
      // Storage unavailable: it may show again on the next launch.
      writeStorage(key, week);
      victory.current();
    }, DELAY_MS);
    return () => window.clearTimeout(id);
  }, [otherDialog, wheelBusy, week, key, activeCharacter, canActAs]);

  return null;
}
