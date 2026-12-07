import * as Popover from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';
import { useState, type ComponentProps, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/cn';
import { control } from './control-style';

type SuggestInputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'list'> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Examples shown in the popup; the person may still type anything else. */
  suggestions: string[];
};

/** Suggestions that contain what was typed; every one when the box is empty or already holds a suggestion. */
const matching = (suggestions: string[], typed: string): string[] => {
  const q = typed.trim().toLowerCase();
  if (q === '' || suggestions.some((s) => s.toLowerCase() === q)) return suggestions;
  return suggestions.filter((s) => s.toLowerCase().includes(q));
};

/**
 * A free-text box with a list of examples (the same rounded popup as `Combobox`, never the browser's own `datalist`).
 * Typing always works; a suggestion only fills the box. Arrow keys move, Enter picks, Esc closes.
 */
export function SuggestInput({ value, onValueChange, suggestions, className, onKeyDown, ...rest }: SuggestInputProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const shown = matching(suggestions, value);
  const pick = (next: string) => { onValueChange(next); setOpen(false); setActive(-1); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (shown.length === 0 ? -1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length));
    } else if (e.key === 'Enter' && open && shown[active] !== undefined) {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    }
  };
  return (
    <Popover.Root open={open && shown.length > 0} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <div className={cn('relative h-12', className)}>
          <input {...rest} role="combobox" aria-expanded={open} aria-autocomplete="list" autoComplete="off" value={value} onKeyDown={onKey} onFocus={() => setOpen(true)} onChange={(e) => { onValueChange(e.target.value); setOpen(true); setActive(-1); }} className={cn(control, 'h-full pe-10')} />
          <button type="button" tabIndex={-1} aria-label={t('combobox.suggestions')} onClick={() => setOpen(!open)} className="absolute end-3 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-link">
            <ChevronDown className={cn('size-4 transition-transform duration-150', open && 'rotate-180')} aria-hidden />
          </button>
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={4} onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => { if ((e.target as HTMLElement).closest('[role="combobox"]')) e.preventDefault(); }} className="animate-fade-in z-50 max-h-64 w-[var(--radix-popover-trigger-width)] min-w-40 overflow-y-auto rounded-[var(--radius-control)] border border-neutral-200 bg-white p-1 shadow-lg shadow-ink/10" role="listbox">
          {shown.map((s, i) => <SuggestItem key={s} text={s} current={i === active} selected={s === value} onPick={pick} />)}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SuggestItem({ text, current, selected, onPick }: { text: string; current: boolean; selected: boolean; onPick: (v: string) => void }) {
  return (
    <div role="option" aria-selected={selected} data-selected={current} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(text)} className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-sm transition-colors hover:bg-petrol-50 data-[selected=true]:bg-petrol-50">
      <span className="min-w-0 break-words">{text}</span>
      {selected && <span aria-hidden className="size-1.5 rounded-full bg-link" />}
    </div>
  );
}
