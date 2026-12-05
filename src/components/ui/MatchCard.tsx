import type { ReactNode } from 'react';

/** How long a card takes to turn over (ms). Wait this long before changing what's on a card's face. */
export const CARD_FLIP_MS = 200;

/**
 * A pixel card that flips between a face-down back and its face (Hero Pairs; built so other card games can reuse it).
 * The flip is a short 3D turn, off with reduced motion.
 */
export function MatchCard({
  faceUp,
  matched = false,
  disabled = false,
  label,
  onClick,
  children,
}: {
  faceUp: boolean;
  /** Found its pair: stays face up, dimmed a little. */
  matched?: boolean;
  disabled?: boolean;
  /** Screen-reader name (what is visible: "Card 3, face down" / "Card 3: Toymaker"). */
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="px-focus relative aspect-[3/4] w-full [perspective:400px] disabled:cursor-default"
    >
      <span
        className={`absolute inset-0 transition-transform [transform-style:preserve-3d] motion-reduce:transition-none ${
          faceUp ? '[transform:rotateY(180deg)]' : ''
        }`}
        style={{ transitionDuration: `${CARD_FLIP_MS}ms` }}
      >
        {/* Back: a dark slot with a pixel diamond pattern. */}
        <span
          className="px-slot-dark absolute inset-0 [backface-visibility:hidden]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgb(var(--c-flame-300) / 0.25) 0 2px, transparent 2px 8px), repeating-linear-gradient(-45deg, rgb(var(--c-flame-300) / 0.25) 0 2px, transparent 2px 8px)',
          }}
        />
        {/* Face */}
        <span
          className={`px-slot absolute inset-0 flex items-center justify-center [backface-visibility:hidden] [transform:rotateY(180deg)] ${
            matched ? 'opacity-70' : ''
          }`}
        >
          {children}
        </span>
      </span>
    </button>
  );
}
