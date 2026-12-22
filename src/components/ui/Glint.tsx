import { useEffect, useRef, useState } from 'react';

/**
 * What a glint means, one colour each across the app: gold = a reward or luck, moss = done, arcane = a skill grows,
 * crimson = the boss, azure = protected (Streak Shield). It never carries the meaning alone: an icon or words do too.
 */
export type GlintTone = 'gold' | 'moss' | 'arcane' | 'crimson' | 'azure';

/**
 * A band of light that sweeps across its parent once, then leaves nothing behind. It's drawn under the text, so the
 * parent needs `relative isolate`; `over` puts it on top instead (a bar with no text). Plays when mounted, and again
 * whenever `play` changes; 0 or false shows nothing. `slow` gives a finished quest time to be seen before its row leaves. Never loops, and stays invisible with reduced motion or low graphics.
 */
export function Glint({ tone, play = 1, over = false, slow = false }: { tone: GlintTone; play?: number | boolean; over?: boolean; slow?: boolean }) {
  if (!play) return null;
  return <span key={Number(play)} aria-hidden className={`fx-glint fx-${tone} ${over ? 'z-10' : '-z-10'} ${slow ? 'fx-slow' : ''}`} />;
}

/** How many times a value has gone up since this mounted (0 at first, so nothing plays just by opening a page). */
export function useRise(value: number): number {
  const previous = useRef(value);
  const [rises, setRises] = useState(0);
  useEffect(() => {
    if (value > previous.current) setRises((count) => count + 1);
    previous.current = value;
  }, [value]);
  return rises;
}

/** A glint each time the value goes up. */
export function RiseGlint({ value, ...glint }: { value: number; tone: GlintTone; over?: boolean }) {
  return <Glint {...glint} play={useRise(value)} />;
}

const seen = new Set<string>();

/**
 * A glint the first time something shows since the app opened (today's Lucky Quest, this week's boss), not on every
 * visit to its page. Give it `key={id}` when the id can change while it's on screen.
 */
export function FirstGlint({ id, tone }: { id: string; tone: GlintTone }) {
  const [first] = useState(() => !seen.has(id));
  useEffect(() => {
    seen.add(id);
  }, [id]);
  return <Glint tone={tone} play={first} />;
}
