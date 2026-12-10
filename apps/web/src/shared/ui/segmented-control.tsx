import { cn } from '../lib/cn';

export interface SegmentChoice<T extends string> {
  id: T;
  label: string;
}

/** A short switch between two or three states of one list, with words (the view switch uses icons): the chosen one is `aria-pressed`. `outlined` is the framed look (one border, the chosen one tinted) used for a setting inside a card. */
export function SegmentedControl<T extends string>({ value, onChange, choices, label, tour, variant = 'soft' }: { value: T; onChange: (id: T) => void; choices: SegmentChoice<T>[]; label: string; tour?: string; variant?: 'soft' | 'outlined' }) {
  const outlined = variant === 'outlined';
  return (
    <div role="group" aria-label={label} data-tour={tour} className={cn('flex', outlined ? 'w-fit overflow-hidden rounded-xl border border-neutral-500 bg-white' : 'w-fit rounded-xl border border-neutral-200 bg-neutral-50 p-1')}>
      {choices.map(({ id, label: text }) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={cn('min-h-9 px-3 text-sm font-medium transition-colors duration-150', outlined ? (value === id ? 'bg-petrol-50 px-4 font-bold text-link' : 'px-4 text-muted hover:text-fg') : cn('rounded-lg', value === id ? 'bg-white text-link shadow-sm' : 'text-muted hover:text-fg'))}>
          {text}
        </button>
      ))}
    </div>
  );
}
