import type { PlanRowDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatNumber } from '@/shared/lib/format-number';
import { ProgressBar } from '@/shared/ui';
import { useSetPlanProgress } from '../../api';

/** Progress of a row: a bar with «N%»; for an item with nothing under it that the person may update, a «complete» box and a number box that save at once (a parent is calculated, never typed). */
export function ProgressCell({ projectId, row, editable }: { projectId: string; row: PlanRowDto; editable: boolean }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSetPlanProgress(projectId);
  const [draft, setDraft] = useState<string | null>(null);
  const value = Math.round(row.progress);
  const commit = async (progress: number, done: string) => {
    try {
      await save.mutateAsync({ itemId: row.id, progress });
      toast.success(done);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
    setDraft(null);
  };
  if (!row.leaf || !editable) {
    return <span className="flex items-center gap-2"><ProgressBar value={row.progress} label={t('plan.col.progress')} className="w-16" /><span dir="ltr" className="text-sm">{formatNumber(value)}%</span></span>;
  }
  const typed = draft === null ? String(value) : draft;
  return (
    <span className="flex items-center gap-2">
      <input type="checkbox" className="size-5 accent-petrol-800" aria-label={t('plan.complete', { name: row.name })} checked={value >= 100} disabled={save.isPending} onChange={(e) => commit(e.target.checked ? 100 : 0, t(e.target.checked ? 'plan.markedDone' : 'plan.markedOpen'))} />
      <input type="number" min={0} max={100} dir="ltr" aria-label={t('plan.progressOf', { name: row.name })} className="h-9 w-16 rounded-lg border border-neutral-200 bg-white px-2 text-sm" value={typed} disabled={save.isPending} onChange={(e) => setDraft(e.target.value)} onBlur={() => { const n = Math.max(0, Math.min(100, Math.round(Number(typed)))); if (draft !== null && Number.isFinite(n) && n !== value) void commit(n, t('plan.progressSet', { n })); else setDraft(null); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
    </span>
  );
}
