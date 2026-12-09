import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useDialogOpen } from '../../hooks/useDialogOpen';
import { useThemeScope } from '../../hooks/useTheme';
import { readStorage, writeStorage } from '../../utils/storage';
import { RewardCardsModal } from './RewardCardsModal';

const seenKey = (scope: string, characterId: string) => `chorequest.bossSeen.${scope}.${characterId}`;

/**
 * The victory screen, the first time each player opens the app after their household beat a boss (the last hitter right
 * away), remembered on the device by boss week. It waits until no other dialog is open (a level-up card, What's New), so
 * it never stacks on top of one. After that the Boss card reopens it.
 */
export function BossVictoryWatcher() {
  const { rewardGrid, activeCharacter, canActAs } = useGame();
  const scope = useThemeScope();
  const otherDialog = useDialogOpen();
  const [open, setOpen] = useState(false);
  const week = rewardGrid?.week ?? null;
  const key = scope ? seenKey(scope, activeCharacter) : null;

  useEffect(() => {
    if (open || otherDialog || !week || !key || !canActAs(activeCharacter)) return;
    if (readStorage(key) === week) return;
    // Storage unavailable: it may show again on the next launch.
    writeStorage(key, week);
    setOpen(true);
  }, [open, otherDialog, week, key, activeCharacter, canActAs]);

  return <RewardCardsModal open={open} onClose={() => setOpen(false)} celebrate />;
}
