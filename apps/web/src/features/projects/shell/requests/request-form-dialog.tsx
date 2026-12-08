import { PROJECT_REQUEST_PRIORITIES, PROJECT_REQUEST_TYPES, type FileDto, type ProjectRequestDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, DateInput, Dialog, DialogFooter, FileAttachments, FormField, FormProblems, Input, Select, Switch, Textarea } from '@/shared/ui';
import { useRequestCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { dueIso, splitDue, validTime } from './request-model';

interface Form {
  type: string;
  priority: string;
  title: string;
  description: string;
  date: string;
  time: string;
  shared: boolean;
}

const blank = (): Form => ({ type: 'approval', priority: 'medium', title: '', description: '', date: '', time: '17:30', shared: true });
const fromRequest = (r: ProjectRequestDto): Form => ({ type: r.type, priority: r.priority, title: r.title, description: r.description, ...splitDue(r.dueAt), shared: r.sharedWithOwner });

/** The inputs sit in their own component so «touched» starts fresh each time the dialog opens. */
function Fields({ form, set, editing }: { form: Form; set: (patch: Partial<Form>) => void; editing: boolean }) {
  const { t } = useTranslation('projects');
  const rules = useRules();
  const title = useLiveError(form.title, rules.text(2));
  return (
    <>
      {!editing && <FormField label={`${t('requests.col.type')} *`}>{(p) => <Select {...p} value={form.type} onChange={(e) => set({ type: e.target.value })}>{PROJECT_REQUEST_TYPES.map((x) => <option key={x} value={x}>{t(`requests.type.${x}`)}</option>)}</Select>}</FormField>}
      <FormField label={`${t('requests.col.title')} *`} error={title.error}>{(p) => <Input {...p} value={form.title} maxLength={200} onBlur={title.onBlur} onChange={(e) => set({ title: e.target.value })} />}</FormField>
      <FormField label={t('requests.description')}>{(p) => <Textarea {...p} rows={3} maxLength={4000} value={form.description} onChange={(e) => set({ description: e.target.value })} />}</FormField>
      <FormField label={t('requests.col.priority')}>{(p) => <Select {...p} value={form.priority} onChange={(e) => set({ priority: e.target.value })}>{PROJECT_REQUEST_PRIORITIES.map((x) => <option key={x} value={x}>{t(`requests.priority.${x}`)}</option>)}</Select>}</FormField>
    </>
  );
}

function DueFields({ form, set }: { form: Form; set: (patch: Partial<Form>) => void }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={`${t('requests.dueDate')} *`}>{(p) => <DateInput {...p} value={form.date} onChange={(e) => set({ date: e.target.value })} />}</FormField>
      <FormField label={`${t('requests.dueTime')} *`} hint={t('requests.dueTimeHint')} error={validTime(form.time) ? undefined : t('requests.dueTimeInvalid')}>{(p) => <Input {...p} dir="ltr" inputMode="numeric" maxLength={5} placeholder="17:30" value={form.time} onChange={(e) => set({ time: e.target.value })} />}</FormField>
    </div>
  );
}

function useRequestForm(projectId: string, item: ProjectRequestDto | null, onClose: () => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useRequestCall(projectId);
  const { can } = useProjectKeys(projectId);
  const [form, setForm] = useState<Form>(item ? fromRequest(item) : blank());
  const [files, setFiles] = useState<FileDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const problems = [
    ...(form.title.trim().length < 2 ? [`${t('requests.field.title')}: ${t('requests.problem.title')}`] : []),
    ...(!item && !/^\d{4}-\d{2}-\d{2}$/.test(form.date) ? [`${t('requests.field.date')}: ${t('requests.problem.date')}`] : []),
    ...(!item && !validTime(form.time) ? [`${t('requests.field.time')}: ${t('requests.problem.time')}`] : []),
  ];
  const guard = useSubmitGuard(problems);
  const submit = async () => {
    const base = { title: form.title.trim(), description: form.description.trim(), priority: form.priority };
    try {
      if (item) await call.mutateAsync({ id: item.id, method: 'put', body: base });
      else await call.mutateAsync({ body: { ...base, type: form.type, dueAt: dueIso(form.date, form.time), sharedWithOwner: form.shared, fileIds: files.map((f) => f.id) } });
      toast.success(t(item ? 'requests.saved' : 'requests.created'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return { form, set, files, setFiles, setUploading, submit, canShare: can(PROJECT_KEYS.reqShare), busy: call.isPending || uploading, guard };
}

/** «New request» (type, title, description, priority, due moment, sharing, files) and «Edit request» (title, description, priority; the due moment has its own window with a reason). */
export function RequestFormDialog({ projectId, item, onClose }: { projectId: string; item: ProjectRequestDto | null; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const f = useRequestForm(projectId, item, onClose);
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(item ? 'requests.editTitle' : 'requests.newTitle')}>
      <div className="grid gap-4" data-tour="project-requests-form">
        <Fields form={f.form} set={f.set} editing={!!item} />
        {!item && <DueFields form={f.form} set={f.set} />}
        {!item && f.canShare && <label className="flex items-center gap-3 text-sm"><Switch checked={f.form.shared} onChange={(shared) => f.set({ shared })} label={t('requests.shareToggle')} />{t('requests.shareToggle')}</label>}
        <FormProblems problems={f.guard.shown} />
        {!item && <FileAttachments files={f.files} onChange={f.setFiles} max={10} compact label={t('requests.attachments')} onBusyChange={f.setUploading} />}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={f.busy} onClick={f.guard.run(f.submit)}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
