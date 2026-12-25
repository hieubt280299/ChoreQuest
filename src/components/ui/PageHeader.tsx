import type { ReactNode } from 'react';

/** A page's title, a line under it (text, or text with an info button), and an optional action on the right. */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="px-title text-3xl sm:text-4xl">{title}</h1>
        {subtitle && <p className="px-subtitle text-lg">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
