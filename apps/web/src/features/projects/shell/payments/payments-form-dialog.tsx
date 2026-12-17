import type { ProjectPaymentsPageDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatNumber } from '@/shared/lib/format-number';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { Alert, Badge, Button, DateInput, Dialog, DialogFooter, FormField, Input, MultiCombobox, RowAction } from '@/shared/ui';
import { useSavePayments } from '../../api';
import { useValueReason, ValueReasonField } from '../value-reason/value-reason-field';
import { amountOfRow, amountValid, blankRow, percentText, rowOf, rowsTotal, standing, toInput, type PaymentRow } from './payments-list-model';

type Errors = (field: string) => string | undefined;
/** What is wrong with each payment, by field and row: `name:<key>`, `amount:<key>`, `due:<key>`. */
function rowErrors(rows: PaymentRow[], t: (key: string) => string): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const r of rows) {
    out[`name:${r.key}`] = r.name.trim() === '' ? t('payments.pay.problem.name') : undefined;
    out[`amount:${r.key}`] = amountValid(r) ? undefined : t('payments.pay.problem.amount');
    out[`due:${r.key}`] = r.dueOn === '' || /^\d{4}-\d{2}-\d{2}$/.test(r.dueOn) ? undefined : t('payments.pay.problem.date');
  }
  return out;
}

/** Every payment's fields, the empty list and the missing reason. */
const formErrors = (rows: PaymentRow[], reasonMissing: boolean, t: (key: string) => string): Record<string, string | undefined> => ({
  ...rowErrors(rows, t),
  rows: rows.length === 0 ? t('payments.pay.problem.rows') : undefined,
  reason: reasonMissing ? t('valueReason.problem') : undefined,
});

function RowFields({ row, page, set, remove, error }: { row: PaymentRow; page: ProjectPaymentsPageDto; set: (patch: Partial<PaymentRow>) => void; remove: () => void; error: Errors }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-3 rounded-2xl border border-neutral-200 p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-end">
      <FormField label={`${t('payments.pay.name')} *`} error={error(`name:${row.key}`)}>{(p) => <Input {...p} maxLength={200} value={row.name} onChange={(e) => set({ name: e.target.value })} />}</FormField>
      <FormField label={`${t('payments.pay.amountField')} *`} error={error(`amount:${row.key}`)} hint={`${t('payments.pay.shareOf')}: ${percentText(page.contractValue ?? 0, amountOfRow(row))}%`}>{(p) => <Input {...p} dir="ltr" inputMode="decimal" value={row.amount} onChange={(e) => set({ amount: e.target.value })} />}</FormField>
      <FormField label={t('payments.pay.due')} error={error(`due:${row.key}`)}>{(p) => <DateInput {...p} value={row.dueOn} onChange={(e) => set({ dueOn: e.target.value })} />}</FormField>
      <RowAction label={t('payments.pay.remove')} icon={TrashBin} danger onClick={remove} />
      <div className="sm:col-span-4"><FormField label={t('payments.pay.deliverables')}>{(p) => <MultiCombobox id={p.id} label={t('payments.pay.deliverables')} values={row.deliverableIds} onChange={(deliverableIds) => set({ deliverableIds })} options={page.deliverables.map((d) => ({ value: d.id, label: d.name, hint: d.code }))} />}</FormField></div>
    </div>
  );
}

/** The total of the amounts, as money and as a share of the contract, with its standing against the contract value: complete, short by so much, or over by so much (FR-287). */
function PaymentsSummary({ count, total, contractValue }: { count: number; total: number; contractValue: number }) {
  const { t } = useTranslation('projects');
  const { state, gap } = standing(total, contractValue);
  const tone = { complete: 'success', short: 'warning', over: 'danger' } as const;
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
      {t('payments.pay.sum', { n: count })} <b dir="ltr">{formatNumber(total)}</b> <bdi dir="ltr">({percentText(contractValue, total)}%)</bdi>
      <Badge tone={tone[state]}>{t(`payments.pay.standing.${state}`, { n: formatNumber(gap) })}</Badge>
    </span>
  );
}

/** «Add the payments» / «Edit the payments»: every payment in one form (name, amount before tax, due date, deliverables), saved together; the amounts add up to the contract value and the form says how far they are from it. */
export function PaymentsFormDialog({ projectId, page, onClose }: { projectId: string; page: ProjectPaymentsPageDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSavePayments(projectId);
  const [rows, setRows] = useState<PaymentRow[]>(page.payments.length ? page.payments.map(rowOf) : [blankRow('n0')]);
  const [next, setNext] = useState(1);
  const changedIds = rows.flatMap((r) => (r.id && page.payments.some((p) => p.id === r.id && p.amount !== null && p.amount !== amountOfRow(r)) ? [r.id] : []));
  const why = useValueReason(changedIds.length > 0);
  const total = rowsTotal(rows);
  const patch = (key: string, p: Partial<PaymentRow>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const guard = useSubmitGuard(formErrors(rows, why.blocked, t as never));
  const submit = async () => {
    try {
      await save.mutateAsync({ ...toInput(rows), ...(why.reason && { reason: why.reason }) });
      toast.success(t('payments.pay.saved'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(page.payments.length ? 'payments.pay.editTitle' : 'payments.pay.addTitle')} description={t('payments.pay.formHint')}>
      {!page.hasContract && <Alert tone="warning">{t('payments.pay.needContract')}</Alert>}
      <div className="flex flex-col gap-3" data-tour="project-payments-form">
        {rows.map((r) => <RowFields key={r.key} row={r} page={page} set={(p) => patch(r.key, p)} remove={() => setRows(rows.filter((x) => x.key !== r.key))} error={guard.error} />)}
        {guard.error('rows') && <p role="alert" className="text-xs text-danger-text">{guard.error('rows')}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="secondary" size="sm" onClick={() => { setRows([...rows, blankRow(`n${next}`)]); setNext(next + 1); }}><Plus className="size-4" aria-hidden />{t('payments.pay.add')}</Button>
          <PaymentsSummary count={rows.length} total={total} contractValue={page.contractValue ?? 0} />
        </div>
      </div>
      {changedIds.length > 0 && <ValueReasonField projectId={projectId} kind="payment_amount" recordId={changedIds[0] ?? null} value={why.reason} onChange={why.setReason} correctionOnly={changedIds.length > 1} />}
      {guard.error('reason') && <p role="alert" className="text-xs text-danger-text">{guard.error('reason')}</p>}
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={save.isPending} onClick={guard.run(submit)}>{t('payments.pay.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
