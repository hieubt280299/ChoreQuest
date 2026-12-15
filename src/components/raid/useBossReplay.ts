import { useEffect, useMemo, useRef, useState } from 'react';
import { getQuality, prefersReducedMotion } from '../../hooks/useQuality';
import type { Completer, GameState, RaidWeek, TaskLog } from '../../types';
import { bossFight, type BossFight, type BossHit } from '../../utils/bossRaid';
import { readStorage, writeStorage } from '../../utils/storage';

/** At most this many hits replay when the Boss screen opens (older new ones are already in the HP bar). */
export const MAX_REPLAY = 6;
/** Time between two replayed hits, and before the first. */
export const REPLAY_STEP_MS = 950;
const LEAD_MS = 500;

/** One moment of the replay: the fight as it stood after a hit, who struck, and what it did. */
export interface ReplayFrame {
  fight: BossFight;
  step: number;
  attacker?: Completer;
  hit?: BossHit;
}

/** This week's on-time quests that hit the boss, in the order they landed. */
export function weekHits(state: Pick<GameState, 'logs'>, raid: RaidWeek, fight: BossFight): TaskLog[] {
  return state.logs
    .filter((log) => !log.late && log.date >= raid.week && log.date <= fight.lastDay && fight.hits[log.id])
    .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.timestamp - b.timestamp));
}

const keyFor = (scope: string, characterId: string) => `chorequest.bossReplay.${scope}.${characterId}`;

/**
 * Replays the hits this player hasn't seen yet (since their last visit to the Boss screen, on this device): each one as
 * the hero lunging, the boss flashing and shaking, and its damage popping up, with the HP bar and the strengths moving
 * hit by hit. A hit that lands while the screen is open (the partner's quest) replays too. Nothing moves with reduced
 * motion or low graphics: the hits are just marked seen.
 */
export function useBossReplay({
  state,
  raid,
  fight,
  day,
  scope,
  characterId,
  onHit,
}: {
  state: GameState;
  raid: RaidWeek | null;
  fight: BossFight | null;
  day: string;
  scope: string | null;
  characterId: string;
  onHit?: (hit: BossHit) => void;
}): ReplayFrame | null {
  const [frame, setFrame] = useState<ReplayFrame | null>(null);
  const timers = useRef<number[]>([]);
  const hitLogs = useMemo(() => (raid?.boss && fight ? weekHits(state, raid, fight) : []), [state, raid, fight]);
  const hitsKey = hitLogs.map((log) => log.id).join(',');
  const latest = useRef({ state, onHit });
  latest.current = { state, onHit };

  useEffect(() => {
    if (!raid?.boss || !scope || hitLogs.length === 0) return;
    const key = keyFor(scope, characterId);
    const [seenWeek, seenAt] = (readStorage(key) ?? '').split('|');
    const since = seenWeek === raid.week ? Number(seenAt) || 0 : -Infinity;
    const newest = Math.max(...hitLogs.map((log) => log.timestamp));
    const markSeen = () => writeStorage(key, `${raid.week}|${newest}`);
    const fresh = hitLogs.filter((log) => log.timestamp > since);
    if (fresh.length === 0) return;
    if (prefersReducedMotion() || getQuality() === 'low') {
      markSeen();
      return;
    }
    const replay = fresh.slice(-MAX_REPLAY);
    const { state: current } = latest.current;
    // The fight after the first `count` replayed hits: the later ones taken out of the quest log.
    const fightAfter = (count: number) => {
      const later = new Set(replay.slice(count).map((log) => log.id));
      return bossFight({ ...current, logs: current.logs.filter((log) => !later.has(log.id)) }, raid, day);
    };
    setFrame({ fight: fightAfter(0), step: -1 });
    replay.forEach((log, index) => {
      timers.current.push(
        window.setTimeout(() => {
          const after = fightAfter(index + 1);
          const hit = after.hits[log.id];
          setFrame({ fight: after, step: index, attacker: log.completedBy, hit });
          if (hit) latest.current.onHit?.(hit);
        }, LEAD_MS + index * REPLAY_STEP_MS),
      );
    });
    timers.current.push(
      window.setTimeout(() => {
        setFrame(null);
        markSeen();
      }, LEAD_MS + replay.length * REPLAY_STEP_MS + 200),
    );
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
      setFrame(null);
    };
    // Replays again only when a new hit lands (or another week, player or household).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raid?.week, hitsKey, scope, characterId]);

  return frame;
}
