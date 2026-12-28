import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, DateInput } from '@/shared/ui';

interface Props {
  label: string;
  previous: { label: string; go: () => void };
  next: { label: string; go: () => void; disabled: boolean };
  /** The calendar: picking any day jumps to its week or month. */
  picker: { label: string; value: string; max: string; go: (day: string) => void };
  /** At the start of the line: the search box, or the total. */
  start: ReactNode;
  children?: ReactNode;
}

/** The top bar of the week or the month card, on one line: search at the start; filters, export and the calendar together at the end. */
export function PeriodBar({ label, previous, next, picker, start, children }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-5 pt-5">
      <div className="min-w-48 flex-1">{start}</div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <Button variant="secondary" size="icon" aria-label={previous.label} title={previous.label} onClick={previous.go}><ChevronLeft aria-hidden className="size-4 rtl:-scale-x-100" /></Button>
        <strong role="status" className="text-sm tabular-nums">{label}</strong>
        <Button variant="secondary" size="icon" aria-label={next.label} title={next.label} disabled={next.disabled} onClick={next.go}><ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" /></Button>
        <div className="w-40">
          <DateInput aria-label={picker.label} max={picker.max} value={picker.value} onChange={(e) => e.target.value && picker.go(e.target.value)} />
        </div>
      </div>
    </div>
  );
}
