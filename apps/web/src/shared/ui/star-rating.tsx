import { Star } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/cn';

const STARS = [1, 2, 3, 4, 5] as const;

/** One star: filled (orange, a non-text mark) up to the value, an outline after it. */
function Mark({ filled, size }: { filled: boolean; size: string }) {
  return <Star aria-hidden className={cn(size, filled ? 'fill-orange-500 text-orange-500' : 'fill-transparent text-neutral-500')} />;
}

interface PickerProps {
  label: string;
  value: number | null;
  onChange: (stars: number) => void;
  disabled?: boolean;
}

/** Five stars to pick from: real radio buttons (the arrow keys move between them, in either text direction), the chosen one and those before it filled. */
export function StarPicker({ label, value, onChange, disabled }: PickerProps) {
  const { t } = useTranslation();
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1" disabled={disabled}>
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex gap-1" dir="ltr">
        {STARS.map((n) => (
          <label key={n} className="cursor-pointer rounded-md p-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-link">
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" aria-label={t('rating.stars', { count: n })} />
            <Mark filled={value !== null && n <= value} size="size-8" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The stars somebody gave, to look at: «4 of 5». */
export function StarsShown({ value, size = 'size-5' }: { value: number; size?: string }) {
  const { t } = useTranslation();
  return (
    <span role="img" aria-label={t('rating.of', { value, max: STARS.length })} className="inline-flex gap-0.5" dir="ltr">
      {STARS.map((n) => <Mark key={n} filled={n <= value} size={size} />)}
    </span>
  );
}
