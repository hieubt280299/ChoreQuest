import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getQuality, prefersReducedMotion } from '../../hooks/useQuality';
import type { Completer, DemoStrength, GameState, RaidWeek, TaskLog } from '../../types';
import { bossFight, type BossFight, type BossHit } from '../../utils/bossRaid';
import { addDays } from '../../utils/calculations';
import { readStorage, writeStorage } from '../../utils/storage';

/** At most this many hits replay when the Boss screen opens (older new ones are already in the HP bar). */
export const MAX_REPLAY = 6;
/** Time between two replayed hits, and before the first. */
export const REPLAY_STEP_MS = 950;
const LEAD_MS = 500;
/** The night scene: dusk falls, then at `NIGHT_DAWN_MS` the boss changes, and the scene clears at `NIGHT_MS`. */
export const NIGHT_MS = 5000;
export const NIGHT_DAWN_MS = 1200;

/** One moment of the replay: the fight as it stood after a hit, who struck, and what it did. */
export interface ReplayFrame {
  fight: BossFight;
  step: number;
  attacker?: Completer;
  hit?: BossHit;
  /** A night passing: `fight` is the boss at dusk, then as the night left it. */
  night?: { phase: 'dusk' | 'dawn'; before: BossFight };
}

type Step = { kind: 'hit'; log: TaskLog; at: number } | { kind: 'night'; at: number; set?: DemoStrength };

/** This week's on-time quests that hit the boss, in the order they landed. */
export function weekHits(state: Pick<GameState, 'logs'>, raid: RaidWeek, fight: BossFight): TaskLog[] {
  return state.logs
    .filter((log) => !log.late && log.date >= raid.week && log.date <= fight.lastDay && fight.hits[log.id])
    .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.timestamp - b.timestamp));
}

const keyFor = (scope: string, characterId: string) => `chorequest.bossReplay.${scope}.${characterId}`;
const nightKeyFor = (scope: string, characterId: string) => `chorequest.bossNight.${scope}.${characterId}`;

/**
 * Replays the hits this player hasn't seen yet (since their last visit to the Boss screen, on this device): each one as
 * the hero lunging, the boss flashing and shaking, and its damage popping up, with the HP bar and the strengths moving
 * hit by hit. A hit that lands while the screen is open (the partner's quest) replays too. The first visit of a day also
 * plays the night before it, in its place among the hits: dusk, what the night did to the boss, morning (the demo's "Skip to
 * next night" plays the same). Nothing moves with reduced motion or low graphics: it's all just marked seen.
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
  const lastNight = raid?.demo?.filter((set) => set.night).slice(-1)[0];
  const nightAt = lastNight?.at ?? 0;
  const latest = useRef({ state, onHit });
  latest.current = { state, onHit };

  // Before the first paint, so the screen never shows the end of the fight first (the HP bar would sweep back up).
  useLayoutEffect(() => {
    if (!raid?.boss || !fight || !scope) return;
    const key = keyFor(scope, characterId);
    const [seenWeek, seenAt] = (readStorage(key) ?? '').split('|');
    const since = seenWeek === raid.week ? Number(seenAt) || 0 : -Infinity;
    const newest = Math.max(0, ...hitLogs.map((log) => log.timestamp));
    const nightKey = nightKeyFor(scope, characterId);
    const [nightWeek, nightDay, nightSeen] = (readStorage(nightKey) ?? '').split('|');
    const sameWeek = nightWeek === raid.week;
    const markSeen = () => {
      if (hitLogs.length > 0) writeStorage(key, `${raid.week}|${newest}`);
      writeStorage(nightKey, `${raid.week}|${day}|${nightAt}`);
    };
    const hits = hitLogs.filter((log) => log.timestamp > since).slice(-MAX_REPLAY);
    const steps: Step[] = hits.map((log) => ({ kind: 'hit', log, at: log.timestamp }));
    if (!fight.over) {
      // Last night, if this is the first visit since; then a night skipped to in the demo.
      if (sameWeek && nightDay < day) {
        const first = hits.findIndex((log) => log.date >= day);
        steps.splice(first < 0 ? steps.length : first, 0, { kind: 'night', at: Date.parse(`${day}T00:00:00`) });
      }
      if (lastNight && lastNight.date === day && lastNight.at > (sameWeek ? Number(nightSeen) || 0 : 0)) {
        const first = steps.findIndex((step) => step.at > lastNight.at);
        steps.splice(first < 0 ? steps.length : first, 0, { kind: 'night', at: lastNight.at, set: lastNight });
      }
    }
    // Won, then a winning quest was undone: the hits left don't beat the boss, so replaying them would stand it up again.
    const undone = fight.defeated && !bossFight(state, raid, day).defeated;
    if (steps.length === 0 || undone || prefersReducedMotion() || getQuality() === 'low') {
      markSeen();
      return;
    }
    const { state: current } = latest.current;
    // The fight after the first `count` steps: later hits taken out of the quest log, a night still to come not there yet.
    const fightAfter = (count: number) => {
      const pending = steps.slice(count);
      const later = new Set(pending.flatMap((step) => (step.kind === 'hit' ? [step.log.id] : [])));
      const until = pending[0]?.at ?? Infinity;
      // Demo: a strength set by hand after this moment isn't there yet either.
      const then = raid.demo ? { ...raid, demo: raid.demo.filter((set) => set.at <= until && !pending.some((step) => step.kind === 'night' && step.set === set)) } : raid;
      const asOf = pending.some((step) => step.kind === 'night' && !step.set) ? addDays(day, -1) : day;
      return bossFight({ ...current, logs: current.logs.filter((log) => !later.has(log.id)) }, then, asOf);
    };
    const at = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
    setFrame({ fight: fightAfter(0), step: -1 });
    let time = LEAD_MS;
    steps.forEach((step, index) => {
      if (step.kind === 'night') {
        const before = fightAfter(index);
        at(time, () => setFrame({ fight: before, step: index, night: { phase: 'dusk', before } }));
        at(time + NIGHT_DAWN_MS, () => setFrame({ fight: fightAfter(index + 1), step: index, night: { phase: 'dawn', before } }));
        time += NIGHT_MS;
        return;
      }
      at(time, () => {
        const after = fightAfter(index + 1);
        const hit = after.hits[step.log.id];
        setFrame({ fight: after, step: index, attacker: step.log.completedBy, hit });
        if (hit) latest.current.onHit?.(hit);
      });
      time += REPLAY_STEP_MS;
    });
    at(time + 200, () => {
      setFrame(null);
      markSeen();
    });
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
      setFrame(null);
    };
    // Replays again only when a new hit lands or a night passes (or another week, player or household).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raid?.week, raid?.boss, hitsKey, nightAt, day, scope, characterId]);

  return frame;
}
