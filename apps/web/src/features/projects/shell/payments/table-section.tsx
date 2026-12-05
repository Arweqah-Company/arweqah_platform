import type { ReactNode } from 'react';

/** A titled table of the payments tab: the title and its main action above, then the table taking the whole width (the table is its own panel, so no card around it). */
export function TableSection({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${id}-title`} className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
