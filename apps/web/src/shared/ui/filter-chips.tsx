import { cn } from '../lib/cn';

export interface Chip {
  value: string;
  label: string;
  count: number;
}

/** A row of toggle chips above a list: one is chosen at a time; the first («all») carries the empty value. The count is shown inside each chip. */
export function FilterChips({ label, chips, value, onChange }: { label: string; chips: Chip[]; value: string; onChange: (value: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {chips.map((c) => (
        <button
          key={c.value}
          type="button"
          aria-pressed={value === c.value}
          onClick={() => onChange(c.value)}
          className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol-800', value === c.value ? 'border-primary bg-primary text-on-primary' : 'border-neutral-200 bg-white text-fg hover:bg-neutral-50')}
        >
          <span>{c.label}</span>
          <span dir="ltr" className="text-xs opacity-80">{c.count}</span>
        </button>
      ))}
    </div>
  );
}
