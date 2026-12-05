import { cn } from '../lib/cn';

/** One bar for a percentage (0 to 100): petrol on a neutral track; it fills from the start side in both directions. */
export function ProgressBar({ value, label, className, tone = 'petrol' }: { value: number; label: string; className?: string; tone?: 'petrol' | 'green' }) {
  const percent = Math.max(0, Math.min(100, value));
  return (
    <svg role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} viewBox="0 0 100 4" preserveAspectRatio="none" className={cn('h-2 w-24 overflow-hidden rounded-full bg-neutral-50 ring-1 ring-neutral-200 rtl:-scale-x-100', className)}>
      <rect x={0} y={0} width={percent} height={4} className={tone === 'green' ? 'fill-green-400' : 'fill-petrol-800'} />
    </svg>
  );
}
