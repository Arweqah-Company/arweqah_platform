import { cn } from '../lib/cn';

/** An on / off switch with its label beside it (a setting that takes effect at once): a real button with `role="switch"` and `aria-checked`, so the keyboard and screen readers work. */
export function Switch({ checked, onChange, label, disabled, className }: { checked: boolean; onChange: (checked: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className={cn('relative h-6 w-[2.6rem] shrink-0 rounded-full border transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55', checked ? 'border-link bg-link' : 'border-neutral-500 bg-neutral-50', className)}>
      <span aria-hidden className={cn('absolute top-0.5 size-[1.1rem] rounded-full transition-[inset-inline-start] duration-150', checked ? 'bg-white [inset-inline-start:calc(100%-1.1rem-2px)]' : 'bg-neutral-500 [inset-inline-start:2px]')} />
    </button>
  );
}
