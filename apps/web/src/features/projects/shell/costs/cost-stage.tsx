import type { ExpenseStage } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui';
import { STAGE_TONE, STAGES } from './costs-model';

export function StageBadge({ stage }: { stage: ExpenseStage }) {
  const { t } = useTranslation('projects');
  return <Badge tone={STAGE_TONE[stage]}>{t(`costs.stage.${stage}`)}</Badge>;
}

/** The chips above the budget table: «all stages» and the five, each with its count. */
export function StageChips({ value, counts, total, onChange }: { value: string; counts: Record<ExpenseStage, number>; total: number; onChange: (stage: string) => void }) {
  const { t } = useTranslation('projects');
  const chip = (id: string, label: string, n: number) => (
    <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={cn('inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm transition-colors', value === id ? 'border-link bg-petrol-50 font-bold text-link' : 'border-neutral-200 bg-white text-muted hover:text-fg')}>
      {label}
      <span className="rounded-full bg-neutral-50 px-2 text-xs" dir="ltr">{n}</span>
    </button>
  );
  return (
    <div role="group" aria-label={t('costs.stageFilter')} className="flex flex-wrap gap-2">
      {chip('', t('costs.allStages'), total)}
      {STAGES.map((s) => chip(s, t(`costs.stage.${s}`), counts[s]))}
    </div>
  );
}
