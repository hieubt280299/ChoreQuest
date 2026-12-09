import { Check, Lock } from 'pixelarticons/react';
import type { ReactNode } from 'react';
import { Icon } from '../ui/Icon';

/**
 * A theme or avatar tile. In the Wardrobe it is active, owned or locked; in the reward dialog every tile is a reward
 * to pick ("pick"), highlighted once selected. A `badge` (e.g. "Trial · until 25/12") marks one worn for free for now.
 */
export function Tile({
  label,
  state,
  selected,
  badge,
  onClick,
  children,
}: {
  label: string;
  state: 'active' | 'owned' | 'locked' | 'pick';
  selected?: boolean;
  badge?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const disabled = state === 'locked';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={state === 'active' || selected}
      className={`px-slot px-focus relative flex min-w-0 flex-col items-center gap-1.5 p-2 text-center ${
        state === 'active' || selected ? 'shadow-[0_0_0_3px_#ffd166]' : ''
      } ${disabled ? 'cursor-not-allowed opacity-70 saturate-50' : 'cursor-pointer hover:brightness-105'}`}
    >
      {children}
      <span className="w-full break-words text-sm font-extrabold uppercase leading-tight">{label}</span>
      {badge && <span className="bg-moss-700 px-1 text-[11px] font-extrabold uppercase leading-tight text-parchment-50">{badge}</span>}
      {(state === 'active' || selected) && <Icon as={Check} size={24} className="absolute right-0.5 top-0.5 text-moss-600" />}
      {state === 'locked' && <Icon as={Lock} size={12} className="absolute right-1 top-1 text-wood-600" />}
    </button>
  );
}
