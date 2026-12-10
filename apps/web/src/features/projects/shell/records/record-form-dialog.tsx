import { CORRESPONDENCE_KINDS, DECISION_STATUSES, LESSON_CATEGORIES, LESSON_PHASES, RISK_CATEGORIES, WRITABLE_RECORD_TYPES, type RecordDetailDto, type RecordInput, type WritableRecordType } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, DateInput, Dialog, DialogFooter, FormField, Input, Select, Textarea } from '@/shared/ui';
import { usePlan } from '../../api';
import { useSaveRecord } from '../../records-api';
import { TeamSelect } from '../targets/team-select';
import { MeetingFields } from './meeting-fields';
import { FORM_BLANK, formFromRecord, inputOf, recordErrors, type RecordForm } from './record-form-model';

type SetForm = (patch: Partial<RecordForm>) => void;
type Errors = (field: string) => string | undefined;
const options = (t: (k: string) => string, prefix: string, values: readonly string[]) => values.map((v) => <option key={v} value={v}>{t(`${prefix}.${v}`)}</option>);

function RiskFields({ form, set, canShare }: { form: RecordForm; set: SetForm; canShare: boolean }) {
  const { t } = useTranslation('projects');
  const score = (key: 'probability' | 'impact') => <Select value={String(form[key])} onChange={(e) => set({ [key]: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</Select>;
  return (
    <>
      <FormField label={t('records.probability')}>{() => score('probability')}</FormField>
      <FormField label={t('records.impact')}>{() => score('impact')}</FormField>
      <FormField label={t('records.category')}>{(p) => <Select {...p} value={form.category} onChange={(e) => set({ category: e.target.value })}>{options(t, 'records.riskCategory', RISK_CATEGORIES)}</Select>}</FormField>
      {canShare && <FormField label={t('records.share')} hint={t('records.shareHint')}>{(p) => <Select {...p} value={form.sharedWithOwner ? 'yes' : 'no'} onChange={(e) => set({ sharedWithOwner: e.target.value === 'yes' })}><option value="no">{t('records.shareNo')}</option><option value="yes">{t('records.shareYes')}</option></Select>}</FormField>}
      <div className="sm:col-span-2"><FormField label={t('records.mitigation')}>{(p) => <Textarea {...p} rows={3} maxLength={2000} value={form.mitigation} onChange={(e) => set({ mitigation: e.target.value })} />}</FormField></div>
    </>
  );
}

function LessonFields({ form, set, error }: { form: RecordForm; set: SetForm; error: Errors }) {
  const { t } = useTranslation('projects');
  return (
    <>
      <FormField label={t('records.category')}>{(p) => <Select {...p} value={form.lessonCategory} onChange={(e) => set({ lessonCategory: e.target.value })}>{options(t, 'records.lessonCategory', LESSON_CATEGORIES)}</Select>}</FormField>
      <FormField label={t('records.phase')}>{(p) => <Select {...p} value={form.phase} onChange={(e) => set({ phase: e.target.value })}>{options(t, 'records.lessonPhase', LESSON_PHASES)}</Select>}</FormField>
      <div className="sm:col-span-2"><FormField label={`${t('records.whatHappened')} *`} error={error('whatHappened')}>{(p) => <Textarea {...p} rows={3} maxLength={4000} value={form.whatHappened} onChange={(e) => set({ whatHappened: e.target.value })} />}</FormField></div>
      <div className="sm:col-span-2"><FormField label={`${t('records.recommendation')} *`} error={error('recommendation')}>{(p) => <Textarea {...p} rows={3} maxLength={4000} value={form.recommendation} onChange={(e) => set({ recommendation: e.target.value })} />}</FormField></div>
    </>
  );
}

function StakeFields({ form, set, error }: { form: RecordForm; set: SetForm; error: Errors }) {
  const { t } = useTranslation('projects');
  return (
    <>
      <FormField label={`${t('records.email')} *`} error={error('email')}>{(p) => <Input {...p} dir="ltr" type="email" maxLength={200} value={form.email} onChange={(e) => set({ email: e.target.value })} />}</FormField>
      <FormField label={t('records.phone')}>{(p) => <Input {...p} dir="ltr" maxLength={30} value={form.phone} onChange={(e) => set({ phone: e.target.value })} />}</FormField>
    </>
  );
}

function DeliverableSelect({ projectId, value, onChange }: { projectId: string; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation('projects');
  const plan = usePlan(projectId, true);
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t('records.noDeliverable')}</option>
      {(plan.data?.rows ?? []).map((r) => <option key={r.id} value={r.id}>{r.wbs} {r.name}</option>)}
    </Select>
  );
}

/** The fields that follow the kind chosen first. */
function KindFields({ projectId, form, set, canShare, error }: { projectId: string; form: RecordForm; set: SetForm; canShare: boolean; error: Errors }) {
  const { t } = useTranslation('projects');
  if (form.type === 'risk') return <RiskFields form={form} set={set} canShare={canShare} />;
  if (form.type === 'lesson') return <LessonFields form={form} set={set} error={error} />;
  if (form.type === 'meet') return <MeetingFields projectId={projectId} form={form} set={set} error={error} />;
  if (form.type === 'stake') return <StakeFields form={form} set={set} error={error} />;
  if (form.type === 'dec') return <><FormField label={t('records.decisionStatus')}>{(p) => <Select {...p} value={form.decisionStatus} onChange={(e) => set({ decisionStatus: e.target.value })}>{options(t, 'records.status', DECISION_STATUSES)}</Select>}</FormField><FormField label={t('records.replyBy')}>{(p) => <DateInput {...p} value={form.replyBy} onChange={(e) => set({ replyBy: e.target.value })} />}</FormField>{canShare && <FormField label={t('records.askOwner')} hint={t('records.askOwnerHint')}>{(p) => <Select {...p} value={form.sharedWithOwner ? 'yes' : 'no'} onChange={(e) => set({ sharedWithOwner: e.target.value === 'yes' })}><option value="no">{t('records.shareNo')}</option><option value="yes">{t('records.askOwnerYes')}</option></Select>}</FormField>}<div className="sm:col-span-2"><FormField label={t('records.details')}>{(p) => <Textarea {...p} rows={3} maxLength={4000} value={form.details} onChange={(e) => set({ details: e.target.value })} />}</FormField></div></>;
  return <><FormField label={t('records.corrKind')}>{(p) => <Select {...p} value={form.corrKind} onChange={(e) => set({ corrKind: e.target.value })}>{options(t, 'records.corrKindOption', CORRESPONDENCE_KINDS)}</Select>}</FormField><FormField label={t('records.deliverable')}>{() => <DeliverableSelect projectId={projectId} value={form.deliverableId} onChange={(v) => set({ deliverableId: v })} />}</FormField></>;
}

interface FieldsProps { projectId: string; form: RecordForm; set: SetForm; editing: boolean; chosen: boolean; types: WritableRecordType[]; canShare: boolean; error: Errors; onKind: (type: WritableRecordType) => void }

function Fields({ projectId, form, set, editing, chosen, types, canShare, error, onKind }: FieldsProps) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className={chosen ? undefined : 'sm:col-span-2'}><FormField label={`${t('records.typeColumn')} *`}>{(p) => <Select {...p} disabled={editing} value={chosen ? form.type : ''} onChange={(e) => onKind(e.target.value as WritableRecordType)}>{!chosen && <option value="" disabled>{t('records.pickType')}</option>}{types.map((x) => <option key={x} value={x}>{t(`records.type.${x}`)}</option>)}</Select>}</FormField></div>
      {chosen && <RestOfFields projectId={projectId} form={form} set={set} canShare={canShare} error={error} />}
    </div>
  );
}

/** Everything after the kind: the common fields, then the ones of the chosen kind. */
function RestOfFields({ projectId, form, set, canShare, error }: { projectId: string; form: RecordForm; set: SetForm; canShare: boolean; error: Errors }) {
  const { t } = useTranslation('projects');
  return (
    <>
      {form.type !== 'stake' && <FormField label={t('records.recordedOn')}>{(p) => <DateInput {...p} value={form.recordedOn} onChange={(e) => set({ recordedOn: e.target.value })} />}</FormField>}
      <div className="sm:col-span-2"><FormField label={`${t('records.title')} *`} error={error('title')}>{(p) => <Input {...p} maxLength={300} value={form.title} onChange={(e) => set({ title: e.target.value })} />}</FormField></div>
      {form.type !== 'stake' && <FormField label={t('records.owner')}>{(p) => <TeamSelect {...p} projectId={projectId} optional value={form.ownerUserId} onChange={(v) => set({ ownerUserId: v })} />}</FormField>}
      <KindFields projectId={projectId} form={form} set={set} canShare={canShare} error={error} />
    </>
  );
}

interface Props { projectId: string; item: RecordDetailDto | null; types: WritableRecordType[]; canShare: boolean; onClose: () => void }

/** «Add a record» / «Edit the record»: the kind is the only field at first and the rest appear once it is chosen; a record keeps its kind once saved. */
export function RecordFormDialog({ projectId, item, types, canShare, onClose }: Props) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveRecord(projectId);
  const [chosen, setChosen] = useState(!!item);
  const [form, setForm] = useState<RecordForm>(() => (item ? formFromRecord(item) : { ...FORM_BLANK, type: types[0] ?? 'risk' }));
  const guard = useSubmitGuard(recordErrors(form, tc as never));
  const submit = async () => {
    try {
      const saved = await save.mutateAsync({ ...inputOf(form), ...(item ? { id: item.id } : {}) } as RecordInput & { id?: string });
      toast.success(t(item ? 'records.saved' : 'records.added', { title: saved.title }));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(item ? 'records.editTitle' : 'records.newTitle')}>
      <Fields projectId={projectId} form={form} set={(p) => setForm({ ...form, ...p })} editing={!!item} chosen={chosen} onKind={(type) => { setForm({ ...form, type }); setChosen(true); }} types={types.filter((x) => WRITABLE_RECORD_TYPES.includes(x))} canShare={canShare} error={guard.error} />
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        {chosen && <Button disabled={save.isPending} onClick={guard.run(submit)}>{tc('actions.save')}</Button>}
      </DialogFooter>
    </Dialog>
  );
}
