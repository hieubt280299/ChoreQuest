import { useCallback, useEffect, useRef } from 'react';
import { getQuality, prefersReducedMotion } from './useQuality';

/** The card lifts off its place, then flies (longer for a longer way), in ms. */
const LIFT_MS = 200;
const FLY_MIN_MS = 750;
const FLY_MAX_MS = 1150;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const between = (from: number, to: number, part: number) => from + (to - from) * part;

/** Where the page scrolls to so the element sits in the middle of the screen; where it is now if it's already in view. */
function scrollFor(element: HTMLElement): number {
  const box = element.getBoundingClientRect();
  // Clear of the top bar and the phone's bottom bar.
  if (box.top >= 90 && box.bottom <= window.innerHeight - 110) return window.scrollY;
  const most = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(most, window.scrollY + box.top + box.height / 2 - window.innerHeight / 2));
}

/**
 * Flies a copy of a card to its new place on the page while the page scrolls there with it (a learned skill moving to the
 * Learned list). Call it before the change that moves the card, and `start` once it's made. The copy stays on screen
 * and follows the place itself, so a scroll or a layout change on the way never makes it miss; scrolling by hand stops the page's own scroll.
 * With reduced motion or low graphics nothing flies: the page jumps straight there.
 */
export function useCardFlight() {
  const stop = useRef<() => void>(() => undefined);
  useEffect(() => () => stop.current(), []);

  return useCallback((card: HTMLElement | null) => {
    stop.current();
    const still = !card || prefersReducedMotion() || getQuality() === 'low';
    const from = card?.getBoundingClientRect();
    const copy = still ? null : (card.cloneNode(true) as HTMLElement);
    if (copy && from) {
      copy.setAttribute('aria-hidden', 'true');
      copy.setAttribute('inert', '');
      copy.removeAttribute('data-skill');
      copy.classList.add('card-flight');
      Object.assign(copy.style, { width: `${from.width}px`, height: `${from.height}px`, transform: `translate(${from.left}px, ${from.top}px)` });
    }

    /** `place` finds the card's new place; `land` runs when it gets there (not if the player leaves the page first). */
    const start = (place: () => HTMLElement | null, land: () => void) => {
      let frame = 0;
      let byHand = false;
      const takeOver = () => {
        byHand = true;
      };
      const events = ['wheel', 'touchmove', 'keydown'] as const;
      stop.current = () => {
        cancelAnimationFrame(frame);
        copy?.remove();
        events.forEach((name) => window.removeEventListener(name, takeOver));
        stop.current = () => undefined;
      };
      if (copy) document.body.append(copy);
      events.forEach((name) => window.addEventListener(name, takeOver, { passive: true }));

      let begun = 0;
      let scrollFrom = 0;
      let scrollTo = 0;
      let flyMs = 0;
      // Set when the player scrolls by hand: how far the page still had to go, and how far along the flight was.
      let left: { way: number; part: number } | null = null;
      const step = (now: number) => {
        const target = place();
        if (!target || !copy || !from) {
          if (target) window.scrollTo(0, scrollFor(target));
          stop.current();
          land();
          return;
        }
        if (!begun) {
          begun = now;
          scrollFrom = window.scrollY;
          scrollTo = scrollFor(target);
          flyMs = Math.min(FLY_MAX_MS, FLY_MIN_MS + Math.abs(scrollTo - scrollFrom) / 5);
        }
        const time = now - begun;
        const part = easeInOut(Math.max(0, Math.min(1, (time - LIFT_MS) / flyMs)));
        if (!byHand) window.scrollTo(0, between(scrollFrom, scrollTo, part));
        else left ??= { way: window.scrollY - scrollTo, part };
        const to = target.getBoundingClientRect();
        // Aim at where the place will be once the page has scrolled, so the card stays on screen all the way.
        const ahead = left ? (left.way * (1 - part)) / Math.max(0.001, 1 - left.part) : window.scrollY - scrollTo;
        // It lifts a little, sways on the way, and settles flat.
        const lift = Math.min(1, time / LIFT_MS) * (1 - part ** 4);
        const sway = Math.sin(Math.PI * part);
        copy.style.transform = `translate(${between(from.left, to.left, part) + sway * 5}px, ${between(from.top, to.top + ahead, part)}px) rotate(${sway}deg) scale(${1 + lift * 0.04})`;
        if (time < LIFT_MS + flyMs) {
          frame = requestAnimationFrame(step);
          return;
        }
        stop.current();
        land();
      };
      frame = requestAnimationFrame(step);
    };
    return { start };
  }, []);
}
