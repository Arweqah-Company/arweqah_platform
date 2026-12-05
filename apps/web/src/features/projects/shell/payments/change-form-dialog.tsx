import { CHANGE_CATEGORIES, type ChangeRequestDto, type ProjectContractPageDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, DateInput, Dialog, DialogFooter, FormField, Input, MultiCombobox, Select, Textarea } from '@/shared/ui';
import { useContractCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

interface Form {
  title: string;
  category: string;
  requestedOn: string;
  valueImpact: string;
  durationImpact: string;
  assessment: string;
  description: string;
  deliverableIds: string[];
}

const blank = (): Form => ({ title: '', category: 'commercial', requestedOn: '', valueImpact: '', durationImpact: '0', assessment: '', description: '', deliverableIds: [] });
const fromChange = (c: ChangeRequestDto): Form => ({ title: c.title, category: c.category, requestedOn: c.requestedOn, valueImpact: String(c.valueImpact ?? 0), durationImpact: String(c.durationImpact), assessment: c.assessment, description: c.description, deliverableIds: c.deliverables.map((d) => d.id) });
const number = (v: string): number | null => (v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const valid = (f: Form) => f.title.trim().length >= 3 && /^\d{4}-\d{2}-\d{2}$/.test(f.requestedOn) && number(f.valueImpact) !== null && Number.isInteger(number(f.durationImpact));
const body = (f: Form, send: boolean) => ({ title: f.title.trim(), category: f.category, requestedOn: f.requestedOn, valueImpact: number(f.valueImpact), durationImpact: number(f.durationImpact), assessment: f.assessment.trim(), description: f.description.trim(), deliverableIds: f.deliverableIds, send });

function Fields({ form, set, page }: { form: Form; set: (patch: Partial<Form>) => void; page: ProjectContractPageDto }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormField label={`${t('payments.change.title')} *`}>{(p) => <Input {...p} maxLength={200} value={form.title} onChange={(e) => set({ title: e.target.value })} />}</FormField></div>
      <FormField label={t('payments.change.category')} hint={t('payments.change.categoryHint')}>{(p) => <Select {...p} value={form.category} onChange={(e) => set({ category: e.target.value })}>{CHANGE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`payments.change.categoryOf.${c}`)}</option>)}</Select>}</FormField>
      <FormField label={`${t('payments.change.date')} *`}>{(p) => <DateInput {...p} value={form.requestedOn} onChange={(e) => set({ requestedOn: e.target.value })} />}</FormField>
      <FormField label={`${t('payments.change.value')} *`} hint={t('payments.change.valueHint')}>{(p) => <Input {...p} dir="ltr" inputMode="decimal" value={form.valueImpact} onChange={(e) => set({ valueImpact: e.target.value })} />}</FormField>
      <FormField label={t('payments.change.duration')}>{(p) => <Input {...p} dir="ltr" inputMode="numeric" value={form.durationImpact} onChange={(e) => set({ durationImpact: e.target.value })} />}</FormField>
      <div className="sm:col-span-2"><FormField label={t('payments.change.deliverables')} hint={t('payments.change.deliverablesHint')}>{(p) => <MultiCombobox id={p.id} label={t('payments.change.deliverables')} values={form.deliverableIds} onChange={(deliverableIds) => set({ deliverableIds })} options={page.deliverables.map((d) => ({ value: d.id, label: d.name, hint: d.code }))} />}</FormField></div>
      <div className="sm:col-span-2"><FormField label={t('payments.change.assessment')}>{(p) => <Textarea {...p} rows={2} maxLength={2000} value={form.assessment} onChange={(e) => set({ assessment: e.target.value })} />}</FormField></div>
      <div className="sm:col-span-2"><FormField label={t('payments.change.description')}>{(p) => <Textarea {...p} rows={3} maxLength={4000} value={form.description} onChange={(e) => set({ description: e.target.value })} />}</FormField></div>
    </div>
  );
}

/** «New change request» and «Edit» (a draft only): the fields, and the buttons «Send for approval», «Save» (a draft) and «Close». */
export function ChangeFormDialog({ projectId, page, change, onClose }: { projectId: string; page: ProjectContractPageDto; change: ChangeRequestDto | null; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useContractCall(projectId);
  const { can } = useProjectKeys(projectId);
  const [form, setForm] = useState<Form>(change ? fromChange(change) : blank());
  const save = async (send: boolean) => {
    try {
      await call.mutateAsync({ path: change ? `/changes/${change.id}` : '/changes', method: change ? 'put' : 'post', body: body(form, send) });
      toast.success(t(send ? 'payments.change.sent' : 'payments.change.saved'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(change ? 'payments.change.editTitle' : 'payments.change.newTitle')}>
      <div data-tour="project-payments-change-form"><Fields form={form} set={(p) => setForm({ ...form, ...p })} page={page} /></div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{t('payments.change.close')}</Button>
        <Button variant="secondary" disabled={!valid(form) || call.isPending} onClick={() => save(false)}>{tc('actions.save')}</Button>
        {can(PROJECT_KEYS.chgSend) && <Button disabled={!valid(form) || call.isPending} onClick={() => save(true)}>{t('payments.change.send')}</Button>}
      </DialogFooter>
    </Dialog>
  );
}
