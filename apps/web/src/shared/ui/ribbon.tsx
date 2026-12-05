import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface RibbonGroup {
  id: string;
  label: string;
  children: ReactNode;
}

export interface RibbonTab {
  id: string;
  label: string;
  groups: RibbonGroup[];
}

/** A toolbar with tabs, like the ribbon of Excel or MS Project: a row of tabs, and under the chosen one its groups of buttons, each group named at its foot. The tabs follow the tabs pattern (`role="tablist"`, arrow keys are the browser's). */
export function Ribbon({ label, tabs, value, onChange }: { label: string; tabs: RibbonTab[]; value: string; onChange: (id: string) => void }) {
  const current = tabs.find((t) => t.id === value) ?? tabs[0];
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white">
      <div role="tablist" aria-label={label} className="flex gap-1 rounded-t-2xl border-b border-neutral-200 bg-neutral-50 px-3 pt-2">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={tab.id === current?.id} onClick={() => onChange(tab.id)} className={cn('rounded-t-xl px-4 py-2 text-sm font-semibold', tab.id === current?.id ? 'bg-white text-link shadow-[inset_0_-3px_0_var(--color-link)]' : 'text-muted hover:text-fg')}>
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="flex flex-wrap items-stretch gap-y-2 px-4 py-3">
        {current?.groups.map((group) => (
          <div key={group.id} role="group" aria-label={group.label} className="flex flex-col items-center gap-1 border-e border-neutral-200 px-3.5 first:ps-0 last:border-e-0">
            <div className="flex min-h-14 flex-wrap items-center justify-center gap-0.5">{group.children}</div>
            <span className="text-[0.7rem] font-semibold text-muted">{group.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** One button of a ribbon group: its icon over its name; `tip` is the explanation shown on hover and focus. */
export function RibbonButton({ icon: Icon, label, tip, onClick, disabled, tone = 'plain', pressed }: { icon: LucideIcon; label: string; tip?: string; onClick: () => void; disabled?: boolean; tone?: 'plain' | 'primary' | 'danger'; pressed?: boolean }) {
  return (
    <button type="button" title={tip ?? label} aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick} className={cn('flex min-w-16 flex-col items-center gap-1 rounded-lg border border-transparent px-2 py-1.5 text-[0.7rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45', tone === 'primary' ? 'bg-primary text-on-primary hover:bg-primary-hover' : 'text-fg hover:border-neutral-200 hover:bg-neutral-50', pressed && 'border-link bg-petrol-50', tone === 'danger' && 'hover:bg-danger-50')}>
      <Icon className={cn('size-5', tone === 'primary' ? '' : tone === 'danger' ? 'text-danger-text' : 'text-link')} aria-hidden />
      <span className="max-w-20 text-center leading-tight">{label}</span>
    </button>
  );
}
