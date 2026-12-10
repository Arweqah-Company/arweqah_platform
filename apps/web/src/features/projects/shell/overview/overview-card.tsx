import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** One card of the overview: a title, an optional link («All reports», «Plan»…) beside it, and the body. The same box on every card of both tabs. */
export function OverviewCard({ title, to, linkLabel, action, tour, children }: { title: string; to?: string; linkLabel?: string; action?: ReactNode; tour?: string; children: ReactNode }) {
  return (
    <section aria-label={title} data-tour={tour} className="flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="flex items-center gap-2">
          {action}
          {to && linkLabel && <Link className="text-sm font-medium text-link underline" to={to}>{linkLabel}</Link>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** The grey line a card shows when it has nothing to list. */
export function CardEmpty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-neutral-50 p-4 text-sm text-muted">{children}</p>;
}
