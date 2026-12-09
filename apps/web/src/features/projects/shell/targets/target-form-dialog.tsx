import { TARGET_KINDS, TARGET_SOURCES, type TargetDetailDto, type TargetInput, type TargetKind, type TargetSource, type TargetUpdateInput } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, DateInput, Dialog, DialogFooter, FormField, Input, Select, SuggestInput, Textarea } from '@/shared/ui';
import { useSaveTarget } from '../../targets-api';
import { useValueReason, ValueReasonField } from '../value-reason/value-reason-field';
import { TeamSelect } from './team-select';
import { UNIT_HINTS } from './targets-model';

interface Form { name: string; kind: TargetKind; indicator: string; unit: string; targetValue: string; source: TargetSource; ownerUserId: string; periodFrom: string; periodTo: string; note: string; sharedWithOwner: boolean }
const BLANK: Form = { name: '', kind: 'support', indicator: '', unit: '', targetValue: '', source: 'works', ownerUserId: '', periodFrom: '', periodTo: '', note: '', sharedWithOwner: false };
const fromItem = (i: TargetDetailDto): Form => ({ ...BLANK, name: i.name, kind: i.kind, indicator: i.indicator, unit: i.unit, targetValue: String(i.targetValue), source: i.source, ownerUserId: i.ownerUserId ?? '', periodFrom: i.periodFrom ?? '', periodTo: i.periodTo ?? '', note: i.note, sharedWithOwner: i.sharedWithOwner });
const initial = (item: TargetDetailDto | null): Form => (item ? fromItem(item) : BLANK);
const valueOf = (f: Form): number => Number(f.targetValue);
const valueOk = (f: Form): boolean => Number.isInteger(valueOf(f)) && valueOf(f) >= 1;
const changedValue = (item: TargetDetailDto | null, f: Form): boolean => !!item && valueOk(f) && valueOf(f) !== item.targetValue;
const periodOk = (f: Form): boolean => !f.periodFrom || !f.periodTo || f.periodFrom <= f.periodTo;
const body = (f: Form): TargetUpdateInput => ({ name: f.name.trim(), kind: f.kind, indicator: f.indicator.trim(), unit: f.unit.trim(), targetValue: valueOf(f), ownerUserId: f.ownerUserId || null, periodFrom: f.periodFrom || null, periodTo: f.periodTo || null, note: f.note.trim(), sharedWithOwner: f.sharedWithOwner });

/** What is wrong in the form now, field by field (the reason is passed in only when it is needed and missing). */
function targetErrors(f: Form, say: { required: string; value: string; period: string; reason?: string }): Record<string, string | undefined> {
  return {
    name: f.name.trim() ? undefined : say.required,
    indicator: f.indicator.trim() ? undefined : say.required,
    unit: f.unit.trim() ? undefined : say.required,
    targetValue: valueOk(f) ? undefined : say.value,
    periodTo: periodOk(f) ? undefined : say.period,
    reason: say.reason,
  };
}

/** The inputs sit in their own component so that "touched" starts fresh every time the dialog opens. */
function Fields({ projectId, form, set, editing, units, current, error }: { projectId: string; form: Form; set: (p: Partial<Form>) => void; editing: boolean; units: string[]; current: number | null; error: (field: string) => string | undefined }) {
  const { t } = useTranslation('projects');
  const unitSuggestions = [...new Set([...UNIT_HINTS.map((u) => t(`targets.unitHint.${u}`)), ...units])];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormField label={`${t('targets.name')} *`} error={error('name')}>{(p) => <Input {...p} maxLength={200} value={form.name} onChange={(e) => set({ name: e.target.value })} />}</FormField></div>
      <FormField label={`${t('targets.indicator')} *`} error={error('indicator')}>{(p) => <Input {...p} maxLength={200} value={form.indicator} onChange={(e) => set({ indicator: e.target.value })} />}</FormField>
      <FormField label={`${t('targets.unit')} *`} error={error('unit')}>{(p) => <SuggestInput {...p} maxLength={60} value={form.unit} onValueChange={(v) => set({ unit: v })} suggestions={unitSuggestions} />}</FormField>
      <FormField label={`${t('targets.targetValue')} *`} hint={current === null ? undefined : t('targets.currentHint', { n: current })} error={error('targetValue')}>{(p) => <Input {...p} dir="ltr" inputMode="numeric" value={form.targetValue} onChange={(e) => set({ targetValue: e.target.value.replace(/\D/g, '') })} />}</FormField>
      <FormField label={t('targets.kindColumn')}>{(p) => <Select {...p} value={form.kind} onChange={(e) => set({ kind: e.target.value as TargetKind })}>{TARGET_KINDS.map((k) => <option key={k} value={k}>{t(`targets.kind.${k}`)}</option>)}</Select>}</FormField>
      <FormField label={t('targets.owner')}>{(p) => <TeamSelect {...p} projectId={projectId} optional value={form.ownerUserId} onChange={(v) => set({ ownerUserId: v })} />}</FormField>
      <FormField label={t('targets.periodFrom')}>{(p) => <DateInput {...p} value={form.periodFrom} onChange={(e) => set({ periodFrom: e.target.value })} />}</FormField>
      <FormField label={t('targets.periodTo')} error={error('periodTo')}>{(p) => <DateInput {...p} value={form.periodTo} onChange={(e) => set({ periodTo: e.target.value })} />}</FormField>
      {!editing && <FormField label={t('targets.source')} hint={t(`targets.sourceHint.${form.source}`)}>{(p) => <Select {...p} value={form.source} onChange={(e) => set({ source: e.target.value as TargetSource })}>{TARGET_SOURCES.map((s) => <option key={s} value={s}>{t(`targets.sourceOption.${s}`)}</option>)}</Select>}</FormField>}
      <FormField label={t('targets.share')} hint={t('targets.shareHint')}>{(p) => <Select {...p} value={form.sharedWithOwner ? 'yes' : 'no'} onChange={(e) => set({ sharedWithOwner: e.target.value === 'yes' })}><option value="no">{t('targets.shareNo')}</option><option value="yes">{t('targets.shareYes')}</option></Select>}</FormField>
      <div className="sm:col-span-2"><FormField label={t('targets.note')}>{(p) => <Textarea {...p} rows={2} maxLength={2000} value={form.note} onChange={(e) => set({ note: e.target.value })} />}</FormField></div>
    </div>
  );
}

/** «Add a project target» / «Edit the target». The source (works or manual) is chosen once, when the target is added. */
export function TargetFormDialog({ projectId, item, units, onClose, onSaved }: { projectId: string; item: TargetDetailDto | null; units: string[]; onClose: () => void; onSaved: (target: TargetDetailDto) => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveTarget(projectId);
  const [form, setForm] = useState(() => initial(item));
  const valueChanged = changedValue(item, form);
  const why = useValueReason(valueChanged);
  const guard = useSubmitGuard(targetErrors(form, { required: tc('validation.required'), value: t('targets.valueInvalid'), period: t('targets.periodInvalid'), reason: why.blocked ? t('targets.reasonRequired') : undefined }));
  const submit = async () => {
    try {
      const saved = await save.mutateAsync({ ...(item ? { id: item.id } : { source: form.source }), ...body(form), ...(why.reason && { reason: why.reason }) } as TargetInput & { id?: string });
      toast.success(item ? t('targets.saved', { achieved: saved.achieved, target: saved.targetValue }) : t('targets.added', { name: saved.name }));
      onSaved(saved);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(item ? 'targets.editTitle' : 'targets.newTitle')}>
      <Fields projectId={projectId} form={form} set={(p) => setForm({ ...form, ...p })} editing={!!item} units={units} current={item ? item.achieved : null} error={guard.error} />
      {item && valueChanged && <ValueReasonField projectId={projectId} kind="target_value" recordId={item.id} value={why.reason} onChange={why.setReason} />}
      {guard.error('reason') && <p role="alert" className="text-xs text-danger-text">{guard.error('reason')}</p>}
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={save.isPending} onClick={guard.run(submit)}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
