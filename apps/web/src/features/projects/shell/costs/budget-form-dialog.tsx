import { EXPENSE_STAGES, isSpentStage, type BudgetLineDto, type ExpenseStage, type ProjectCostsDto } from '@arweqah-platform/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Combobox, DateInput, Dialog, DialogFooter, FormField, Input, Select } from '@/shared/ui';
import { formatNumber } from '@/shared/lib/format-number';
import { useCostCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

interface Row {
  key: number;
  itemId: string;
  description: string;
  planned: string;
  expectedOn: string;
  beneficiary: string;
  stage: ExpenseStage;
  spent: string;
}

let counter = 0;
const blank = (): Row => ({ key: (counter += 1), itemId: '', description: '', planned: '', expectedOn: '', beneficiary: '', stage: 'planned', spent: '' });
const fromLine = (l: BudgetLineDto): Row => ({ key: (counter += 1), itemId: l.expenseItemId, description: l.description, planned: String(l.planned), expectedOn: l.expectedOn ?? '', beneficiary: l.beneficiary, stage: l.stage, spent: isSpentStage(l.stage) ? String(l.spent ?? l.planned) : '' });
const amount = (v: string): number => (v.trim() === '' || Number.isNaN(Number(v)) ? 0 : Number(v));
const toInput = (r: Row) => ({ expenseItemId: r.itemId, description: r.description.trim(), planned: amount(r.planned), expectedOn: r.expectedOn || null, beneficiary: r.beneficiary.trim(), stage: r.stage, spent: isSpentStage(r.stage) ? amount(r.spent) : null });

/** What is wrong in the form now, field by field (a line's fields end with the line's key): the same rules the save button used to wait for. */
function budgetErrors(deliverable: string, rows: Row[], say: { pick: string; planned: string; spent: string }): Record<string, string | undefined> {
  const errors: Record<string, string | undefined> = { deliverable: deliverable === '' ? say.pick : undefined };
  for (const r of rows) {
    errors[`item:${r.key}`] = r.itemId === '' ? say.pick : undefined;
    errors[`planned:${r.key}`] = amount(r.planned) > 0 ? undefined : say.planned;
    errors[`spent:${r.key}`] = !isSpentStage(r.stage) || amount(r.spent) > 0 ? undefined : say.spent;
  }
  return errors;
}

/** The stages this person may put a line in (a stage needs its own key); a line that already has a stage keeps it in the list. */
function useAllowedStages(projectId: string, current?: ExpenseStage): ExpenseStage[] {
  const { can } = useProjectKeys(projectId);
  const key = { planned: PROJECT_KEYS.costStatus, due: PROJECT_KEYS.costStatus, spent: PROJECT_KEYS.costSpent, unsettled: PROJECT_KEYS.costSpent, cancelled: PROJECT_KEYS.costCancel };
  return EXPENSE_STAGES.filter((s) => s === current || can(key[s]));
}

function LineFields({ row, set, options, stages, error }: { row: Row; set: (patch: Partial<Row>) => void; options: { value: string; label: string; hint?: string }[]; stages: ExpenseStage[]; error: (field: string) => string | undefined }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label={`${t('costs.form.item')} *`} error={error('item')}>{(p) => <Combobox id={p.id} invalid={p['aria-invalid']} aria-describedby={p['aria-describedby']} label={t('costs.form.item')} value={row.itemId} options={options} onChange={(v) => set({ itemId: v ?? '' })} placeholder={t('costs.form.itemPlaceholder')} />}</FormField>
      <FormField label={`${t('costs.form.planned')} *`} error={error('planned')}>{(p) => <Input {...p} dir="ltr" inputMode="decimal" value={row.planned} onChange={(e) => set({ planned: e.target.value })} />}</FormField>
      <FormField label={t('costs.form.description')}>{(p) => <Input {...p} maxLength={300} placeholder={t('costs.form.descriptionPlaceholder')} value={row.description} onChange={(e) => set({ description: e.target.value })} />}</FormField>
      <FormField label={t('costs.form.expectedOn')}>{(p) => <DateInput {...p} value={row.expectedOn} onChange={(e) => set({ expectedOn: e.target.value })} />}</FormField>
      <FormField label={t('costs.form.beneficiary')}>{(p) => <Input {...p} maxLength={200} value={row.beneficiary} onChange={(e) => set({ beneficiary: e.target.value })} />}</FormField>
      <FormField label={t('costs.form.stage')} hint={t(`costs.hint.${row.stage}`)}>{(p) => <Select {...p} value={row.stage} onChange={(e) => set({ stage: e.target.value as ExpenseStage })}>{stages.map((s) => <option key={s} value={s}>{t(`costs.stage.${s}`)}</option>)}</Select>}</FormField>
      {isSpentStage(row.stage) && <FormField label={`${t('costs.form.spent')} *`} hint={t('costs.form.spentHint')} error={error('spent')}>{(p) => <Input {...p} dir="ltr" inputMode="decimal" value={row.spent} onChange={(e) => set({ spent: e.target.value })} />}</FormField>}
    </div>
  );
}

/** The form's state: the deliverable, the rows, which items each row may still pick, the sum, and the save. */
function useBudgetForm(projectId: string, data: ProjectCostsDto, line: BudgetLineDto | null, onClose: () => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useCostCall(projectId);
  const [deliverable, setDeliverable] = useState(line?.deliverableId ?? '');
  const [rows, setRows] = useState<Row[]>([line ? fromLine(line) : blank()]);
  const taken = new Set(data.lines.filter((l) => l.deliverableId === deliverable && l.id !== line?.id).map((l) => l.expenseItemId));
  const optionsFor = (row: Row) => data.catalog.filter((c) => c.id === row.itemId || (!taken.has(c.id) && !rows.some((o) => o.key !== row.key && o.itemId === c.id))).map((c) => ({ value: c.id, label: c.name, hint: c.path.slice(0, -1).join(' › ') }));
  const guard = useSubmitGuard(budgetErrors(deliverable, rows, { pick: tc('validation.pick'), planned: t('costs.form.problem.planned'), spent: t('costs.form.problem.spent') }));
  const submit = async () => {
    try {
      if (line) await call.mutateAsync({ lineId: line.id, method: 'put', body: toInput(rows[0] as Row) });
      else await call.mutateAsync({ method: 'post', body: { deliverableId: deliverable, lines: rows.map(toInput) } });
      toast.success(t(line ? 'costs.saved' : 'costs.added'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const patch = (key: number) => (p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const total = rows.filter((r) => r.stage !== 'cancelled').reduce((n, r) => n + amount(r.planned), 0);
  return { deliverable, setDeliverable, rows, setRows, optionsFor, patch, total, submit, guard, busy: call.isPending };
}

/** The rows with their remove button and the «another line» button. */
function Rows({ f, stages, editing }: { f: ReturnType<typeof useBudgetForm>; stages: ExpenseStage[]; editing: boolean }) {
  const { t } = useTranslation('projects');
  return (
    <>
      {f.rows.map((row, index) => (
        <div key={row.key} className="flex flex-col gap-2 rounded-2xl border border-neutral-200 p-3">
          <LineFields row={row} set={f.patch(row.key)} options={f.optionsFor(row)} stages={stages} error={(field) => f.guard.error(`${field}:${row.key}`)} />
          {f.rows.length > 1 && !editing && <Button variant="ghost" size="sm" className="self-end text-danger-text" onClick={() => f.setRows(f.rows.filter((r) => r.key !== row.key))}><Trash2 className="size-4" aria-hidden />{t('costs.form.removeLine', { n: index + 1 })}</Button>}
        </div>
      ))}
      {!editing && <Button variant="secondary" className="self-start" onClick={() => f.setRows([...f.rows, blank()])}><Plus className="size-4" aria-hidden />{t('costs.form.another')}</Button>}
    </>
  );
}

/** «Add budget lines to a deliverable» (one deliverable, several lines in the same form) and «Edit a budget line» (one line, its stage included). */
export function BudgetFormDialog({ projectId, data, line, onClose }: { projectId: string; data: ProjectCostsDto; line: BudgetLineDto | null; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const f = useBudgetForm(projectId, data, line, onClose);
  const stages = useAllowedStages(projectId, line?.stage);
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(line ? 'costs.form.editTitle' : 'costs.form.addTitle')}>
      <div className="grid gap-4" data-tour="project-costs-form">
        {!line && <Alert tone="info">{t('costs.form.tip')}</Alert>}
        <FormField label={`${t('costs.form.deliverable')} *`} error={f.guard.error('deliverable')}>{(p) => <Select {...p} disabled={!!line} value={f.deliverable} onChange={(e) => f.setDeliverable(e.target.value)}><option value="">{t('costs.form.pickDeliverable')}</option>{data.deliverables.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}</Select>}</FormField>
        <Rows f={f} stages={stages} editing={!!line} />
        <p className="text-sm text-muted" dir="auto">{t('costs.form.total', { n: f.rows.length, sum: formatNumber(f.total) })}</p>
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={f.busy} onClick={f.guard.run(f.submit)}>{t(line ? 'costs.form.save' : 'costs.form.saveLines')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
