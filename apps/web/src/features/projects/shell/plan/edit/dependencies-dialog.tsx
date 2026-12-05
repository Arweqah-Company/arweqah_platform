import { DEPENDENCY_TYPES, dependencyProblem, type PlanDependencyInput, type PlanRowDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Dialog, DialogFooter, RowAction, Select } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import type { EditRow } from './plan-edit';
import { calcRows, type Ctx } from './plan-schedule-ops';

interface Props {
  open: boolean;
  /** The row whose dependencies are edited. */
  row: EditRow | null;
  rows: EditRow[];
  ctx: Ctx;
  onSave: (dependencies: PlanDependencyInput[]) => void;
  onClose: () => void;
}

/** The first thing wrong with these links, as an error code the dialog translates (`plan.deps.error.<code>`). */
function wrong(row: EditRow, links: PlanDependencyInput[], rows: EditRow[], calc: PlanRowDto[]): string | null {
  if (links.some((l) => !l.pred)) return 'pickPred';
  const nodes = rows.map((r, i) => ({ id: r.key, leaf: (calc[i] as PlanRowDto).leaf, start: r.start, end: r.end, links: (r.key === row.key ? links : r.dependencies).map((d) => ({ pred: d.pred, type: d.type, lag: d.lag })) }));
  const found = dependencyProblem(nodes);
  return found ? found.code : null;
}

/** «Dependencies: <activity>»: the predecessor (only activities with nothing under them, shown «WBS · name»), the type (FS, SS, FF, SF) and the lag in days, add and remove; refuses itself, repeats and circles. */
export function DependenciesDialog({ open, row, rows, ctx, onSave, onClose }: Props) {
  const { t } = useTranslation('projects');
  const [links, setLinks] = useState<PlanDependencyInput[]>(row?.dependencies ?? []);
  const [error, setError] = useState<string | null>(null);
  const calc = calcRows(rows, ctx);
  if (!row) return null;
  const options = rows.flatMap((r, i) => ((calc[i] as PlanRowDto).leaf && r.key !== row.key ? [{ key: r.key, label: `${(calc[i] as PlanRowDto).num} · ${r.name}` }] : []));
  const patch = (i: number, p: Partial<PlanDependencyInput>) => setLinks((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const save = () => {
    const code = wrong(row, links, rows, calc);
    if (code) return setError(code);
    onSave(links);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={t('plan.deps.title', { name: row.name })} wide>
      <div className="flex flex-col gap-3">
        <Alert tone="info">{t('plan.deps.lastLevelNote')}</Alert>
        <Alert tone="info">{t('plan.deps.typesNote')}</Alert>
        {links.length === 0 && <p className="text-sm text-muted">{t('plan.deps.none')}</p>}
        {links.map((l, i) => (
          <div key={`${l.pred}-${i}`} className="grid grid-cols-[1fr_auto_5rem_auto] items-end gap-2">
            <Select aria-label={t('plan.deps.pred')} value={l.pred} onChange={(e) => patch(i, { pred: e.target.value })}>
              <option value="">{t('plan.deps.pickPred')}</option>
              {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </Select>
            <Select aria-label={t('plan.deps.type')} value={l.type} onChange={(e) => patch(i, { type: e.target.value as PlanDependencyInput['type'] })}>
              {DEPENDENCY_TYPES.map((x) => <option key={x} value={x}>{t(`plan.deps.types.${x}`)}</option>)}
            </Select>
            <input type="number" dir="ltr" aria-label={t('plan.deps.lag')} title={t('plan.deps.lagHint')} className="h-10 rounded-lg border border-neutral-200 bg-white px-2 text-sm" value={l.lag} onChange={(e) => patch(i, { lag: Math.max(-365, Math.min(365, Math.round(Number(e.target.value) || 0))) })} />
            <RowAction label={t('plan.deps.remove')} icon={TrashBin} danger onClick={() => setLinks((x) => x.filter((_, k) => k !== i))} />
          </div>
        ))}
        <div><Button variant="secondary" size="sm" onClick={() => setLinks((l) => [...l, { pred: '', type: 'FS', lag: 0 }])}><Plus className="size-4" aria-hidden />{t('plan.deps.add')}</Button></div>
        {error && <Alert tone="danger">{t(`plan.deps.error.${error}`)}</Alert>}
      </div>
      <DialogFooter>
        <Button onClick={save}>{t('plan.deps.save')}</Button>
        <Button variant="secondary" onClick={onClose}>{t('plan.deps.cancel')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
