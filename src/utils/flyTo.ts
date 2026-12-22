import { getQuality, prefersReducedMotion } from '../hooks/useQuality';

/** Each thing swells for a moment where it is, then flies, in ms; the next one follows a little later. */
const SWELL_MS = 160;
const FLY_MS = 640;
const FOLLOW_MS = 110;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeIn = (t: number) => t * t;
const between = (from: number, to: number, part: number) => from + (to - from) * part;

/** The first of these on screen (a phone's bottom bar and a computer's side menu are never both shown). */
export const shownOf = (selector: string): Element | null =>
  [...document.querySelectorAll(selector)].find((element) => element.getClientRects().length > 0) ?? null;

/**
 * Flies copies of small pictures (a heart, an avatar, prizes) to where they now live, and gives that place a bump as the
 * first arrives. For things a player does once in a while, never for something repeated: it's a moment, not a habit
 * (AGENT_GUIDE, Motion). It lies over the page and never takes a tap. `land` always runs: as the first one arrives, or
 * at once with reduced motion or low graphics, or when there's nothing to fly or nowhere to fly to.
 */
export function flyTo(pictures: (Element | null | undefined)[], place: () => Element | null, land: () => void = () => undefined) {
  const still = prefersReducedMotion() || getQuality() === 'low';
  const from = still ? [] : pictures.flatMap((picture) => (picture && picture.getClientRects().length > 0 ? [{ picture, box: picture.getBoundingClientRect() }] : []));
  if (from.length === 0 || !place()) {
    land();
    return;
  }
  const flying = from.map(({ picture, box }) => {
    const copy = document.createElement('span');
    copy.className = 'fly-item';
    copy.setAttribute('aria-hidden', 'true');
    copy.style.color = getComputedStyle(picture).color;
    copy.style.transform = `translate(${box.left}px, ${box.top}px)`;
    const inner = picture.cloneNode(true) as Element;
    inner.setAttribute('width', String(box.width));
    inner.setAttribute('height', String(box.height));
    copy.append(inner);
    document.body.append(copy);
    return { copy, box };
  });

  let begun = 0;
  let landed = false;
  const step = (now: number) => {
    begun ||= now;
    const target = place();
    // The place left the screen (another tab was opened): what's flying just goes.
    const to = target?.getBoundingClientRect();
    let left = 0;
    flying.forEach(({ copy, box }, index) => {
      const time = now - begun - index * FOLLOW_MS;
      const part = Math.max(0, Math.min(1, (time - SWELL_MS) / FLY_MS));
      if (!to || part === 1) {
        copy.remove();
        return;
      }
      left += 1;
      const swell = 1 + 0.35 * Math.max(0, Math.min(1, time / SWELL_MS)) * (1 - part);
      // It ends at the size of the place (or smaller): an avatar shrinks into its portrait.
      const scale = swell * between(1, Math.min(1, to.height / box.height), part);
      // Sideways at an even pace, up or down slowly at first: a curved path.
      const x = between(box.left + box.width / 2, to.left + to.width / 2, easeInOut(part)) - box.width / 2;
      const y = between(box.top + box.height / 2, to.top + to.height / 2, easeIn(part)) - box.height / 2;
      copy.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    });
    if (!landed && left < flying.length) {
      landed = true;
      // `scale`, apart from `transform`: the place keeps its own position while it bumps.
      target?.animate?.({ scale: ['1', '1.2', '1'] }, { duration: 280, easing: 'ease-out' });
      land();
    }
    if (left > 0) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
