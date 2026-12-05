import { useTranslation } from 'react-i18next';
import { Button, Dialog, DialogFooter } from '@/shared/ui';
import { useColumnWidths } from './column-widths';
import { PLAN_COLUMNS, type PlanColumn } from './plan-columns';

/** «Plan columns»: a check box per optional column; the item and its number always stay. */
export function PlanColumnsDialog({ open, visible, onChange, onReset, onClose }: { open: boolean; visible: ReadonlySet<PlanColumn>; onChange: (next: Set<PlanColumn>) => void; onReset: () => void; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const sizes = useColumnWidths();
  const toggle = (c: PlanColumn, on: boolean) => {
    const next = new Set(visible);
    if (on) next.add(c);
    else next.delete(c);
    onChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={t('plan.columns.title')}>
      <p className="mb-3 text-sm text-muted">{t('plan.columns.note')}</p>
      <ul className="grid gap-1 sm:grid-cols-2">
        {PLAN_COLUMNS.map((c) => (
          <li key={c}>
            <label className="flex min-h-11 items-center gap-3 rounded-xl border border-neutral-200 px-3">
              <input type="checkbox" className="size-5 accent-petrol-800" checked={visible.has(c)} onChange={(e) => toggle(c, e.target.checked)} />
              {t(`plan.col.${c}`)}
            </label>
          </li>
        ))}
      </ul>
      <DialogFooter>
        <Button variant="secondary" onClick={() => { onReset(); sizes.clear(); }}>{t('plan.columns.reset')}</Button>
        <Button onClick={onClose}>{t('plan.columns.done')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
