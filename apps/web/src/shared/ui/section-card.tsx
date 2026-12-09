import type { ReactNode } from 'react';

/** A titled group of fields (one section of a long form); `variant="inset"` is the quiet grey box for an optional part inside a window; `action` is a button shown beside the title. `id` lets the section menu scroll to it. */
export function SectionCard({ id, title, description, action, variant = 'card', children }: { id: string; title: string; description?: string; action?: ReactNode; variant?: 'card' | 'inset'; children: ReactNode }) {
  const inset = variant === 'inset';
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={inset ? 'rounded-2xl bg-neutral-50 p-4' : 'scroll-mt-24 rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-6 shadow-sm shadow-ink/5'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${id}-title`} className={inset ? 'text-base font-bold' : 'text-lg font-bold'}>{title}</h2>
        {action}
      </div>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className={inset ? 'mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2' : 'mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-2'}>{children}</div>
    </section>
  );
}
