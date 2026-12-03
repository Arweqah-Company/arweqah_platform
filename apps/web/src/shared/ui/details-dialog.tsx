import type { ReactNode } from 'react';
import { Dialog } from './dialog';

/** One record's view as a list of facts, for lists whose rows have no page of their own (a log entry, a sent e-mail); `footer` holds the record's actions and `children` any richer block under the facts (figures, a table). */
export function DetailsDialog({ title, description, rows, onClose, footer, children }: { title: string; description?: string; rows: [string, ReactNode][]; onClose: () => void; footer?: ReactNode; children?: ReactNode }) {
  return (
    <Dialog open wide onOpenChange={(open) => !open && onClose()} title={title} description={description}>
      {rows.length > 0 && (
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="break-words font-medium">{value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
      {footer && <div className="mt-5 flex justify-end gap-2">{footer}</div>}
    </Dialog>
  );
}
