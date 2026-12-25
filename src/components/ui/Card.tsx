import type { HTMLAttributes, ReactNode, Ref } from 'react';

const tones = {
  parchment: 'px-panel',
  wood: 'px-panel px-panel-wood',
  ember: 'px-panel px-panel-ember',
  moss: 'px-panel px-panel-moss',
  // Completed quests.
  done: 'px-panel px-panel-done',
  // Yesterday's unfinished quests.
  past: 'px-panel px-panel-past',
};

export function Card({
  children,
  className = '',
  tone = 'parchment',
  panelRef,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  className?: string;
  tone?: keyof typeof tones;
  panelRef?: Ref<HTMLDivElement>;
}) {
  return <div ref={panelRef} className={`${tones[tone]} p-5 ${className}`} {...rest}>{children}</div>;
}
