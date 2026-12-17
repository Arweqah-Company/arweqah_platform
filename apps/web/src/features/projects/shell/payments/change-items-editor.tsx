import { VALUE_KINDS, VALUE_KINDS_WITH_RECORD, type ChangeItemInput, type ValueKind } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { Button, DateInput, FormField, Input, RowAction, Select } from '@/shared/ui';
import { useProjectPayments } from '../../api';
import { useTargets } from '../../targets-api';

/** An item as typed: all text. `recordId` is empty for the contract's own values. */
export interface ItemRow { title: string; values: { kind: ValueKind; recordId: string; newValue: string }[] }

export const blankItem = (): ItemRow => ({ title: '', values: [{ kind: 'contract_value', recordId: '', newValue: '' }] });
export const itemsOf = (items: { title: string; values: { kind: ValueKind; recordId: string | null; newValue: string }[] }[]): ItemRow[] => items.map((i) => ({ title: i.title, values: i.values.map((v) => ({ kind: v.kind, recordId: v.recordId ?? '', newValue: v.newValue })) }));
export const toItemInputs = (rows: ItemRow[]): ChangeItemInput[] => rows.map((r) => ({ title: r.title.trim(), values: r.values.map((v) => ({ kind: v.kind, recordId: VALUE_KINDS_WITH_RECORD.includes(v.kind) ? v.recordId : null, newValue: v.newValue.trim() })) }));

type Value = ItemRow['values'][number];
const recordMissing = (v: Value): boolean => VALUE_KINDS_WITH_RECORD.includes(v.kind) && v.recordId === '';
const newValueOk = (v: Value): boolean => (v.kind === 'contract_end' ? /^\d{4}-\d{2}-\d{2}$/.test(v.newValue) : /^-?\d+(\.\d{1,2})?$/.test(v.newValue.trim()));
const valueOk = (v: Value): boolean => !recordMissing(v) && newValueOk(v);
export const itemsValid = (rows: ItemRow[]): boolean => rows.every((r) => r.title.trim().length >= 2 && r.values.length > 0 && r.values.every(valueOk));

/** The message under each wrong field of a value line, once the save was pressed. */
function valueErrors(row: Value, show: boolean, tg: (key: string) => string): { record?: string; newValue?: string } {
  if (!show) return {};
  return { record: recordMissing(row) ? tg('validation.pick') : undefined, newValue: newValueOk(row) ? undefined : tg(row.kind === 'contract_end' ? 'validation.date' : 'validation.number') };
}

function ValueLine({ projectId, row, set, remove, show }: { projectId: string; row: Value; set: (p: Partial<Value>) => void; remove: () => void; show: boolean }) {
  const { t } = useTranslation('projects');
  const { t: tg } = useTranslation();
  const errors = valueErrors(row, show, tg as never);
  const payments = useProjectPayments(projectId);
  const targets = useTargets(projectId, {});
  const records = (row.kind === 'payment_percent' || row.kind === 'payment_amount') ? (payments.data?.payments ?? []).map((p) => ({ id: p.id, name: p.name })) : row.kind === 'target_value' ? (targets.data?.rows ?? []).map((r) => ({ id: r.id, name: r.name })) : [];
  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
      <FormField label={t('payments.change.items.kind')}>{(p) => <Select {...p} value={row.kind} onChange={(e) => set({ kind: e.target.value as ValueKind, recordId: '' })}>{VALUE_KINDS.filter((k) => k !== 'payment_percent' || row.kind === k).map((k) => <option key={k} value={k}>{t(`valueKind.${k}`)}</option>)}</Select>}</FormField>
      {VALUE_KINDS_WITH_RECORD.includes(row.kind) ? <FormField label={t(row.kind === 'target_value' ? 'payments.change.items.target' : 'payments.change.items.payment')} error={errors.record}>{(p) => <Select {...p} searchable value={row.recordId} onChange={(e) => set({ recordId: e.target.value })}><option value="">{t('payments.change.items.choose')}</option>{records.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>}</FormField> : <span />}
      <FormField label={`${t('payments.change.items.newValue')} *`} error={errors.newValue}>{(p) => (row.kind === 'contract_end' ? <DateInput {...p} value={row.newValue} onChange={(e) => set({ newValue: e.target.value })} /> : <Input {...p} dir="ltr" inputMode="decimal" value={row.newValue} onChange={(e) => set({ newValue: e.target.value })} />)}</FormField>
      <RowAction label={t('payments.change.items.removeValue')} icon={TrashBin} danger onClick={remove} />
    </div>
  );
}

/** What the request asks to change, item by item (FR-275). Nothing here changes a value: the manager edits it later and picks the item as the reason. */
export function ChangeItemsEditor({ projectId, rows, onChange, show }: { projectId: string; rows: ItemRow[]; onChange: (rows: ItemRow[]) => void; /** The save was pressed: each wrong field says why. */ show: boolean }) {
  const { t } = useTranslation('projects');
  const { t: tg } = useTranslation();
  const patch = (i: number, next: Partial<ItemRow>) => onChange(rows.map((r, at) => (at === i ? { ...r, ...next } : r)));
  return (
    <section className="grid gap-3" data-testid="change-items">
      <div><h3 className="font-bold">{t('payments.change.items.title')}</h3><p className="text-xs text-muted">{t('payments.change.items.hint')}</p></div>
      {rows.map((r, i) => (
        <div key={i} className="grid gap-3 rounded-2xl border border-neutral-200 p-3">
          <div className="flex items-end gap-2">
            <div className="flex-1"><FormField label={`${t('payments.change.items.itemTitle')} *`} error={show && r.title.trim().length < 2 ? tg('validation.minLength', { min: 2 }) : undefined}>{(p) => <Input {...p} maxLength={200} value={r.title} onChange={(e) => patch(i, { title: e.target.value })} />}</FormField></div>
            <RowAction label={t('payments.change.items.removeItem')} icon={TrashBin} danger onClick={() => onChange(rows.filter((_, at) => at !== i))} />
          </div>
          {r.values.map((v, vi) => <ValueLine key={vi} projectId={projectId} row={v} set={(p) => patch(i, { values: r.values.map((x, at) => (at === vi ? { ...x, ...p } : x)) })} remove={() => patch(i, { values: r.values.filter((_, at) => at !== vi) })} show={show} />)}
          <div><Button variant="ghost" size="sm" onClick={() => patch(i, { values: [...r.values, { kind: 'contract_value', recordId: '', newValue: '' }] })}><Plus className="size-4" aria-hidden />{t('payments.change.items.addValue')}</Button>{show && r.values.length === 0 && <p role="alert" className="mt-1 text-xs text-danger-text">{t('payments.change.problem.noValue')}</p>}</div>
        </div>
      ))}
      <div><Button variant="secondary" size="sm" onClick={() => onChange([...rows, blankItem()])}><Plus className="size-4" aria-hidden />{t('payments.change.items.addItem')}</Button></div>
    </section>
  );
}
