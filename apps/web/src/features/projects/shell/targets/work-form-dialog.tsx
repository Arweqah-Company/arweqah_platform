import { TARGET_CONTRIBUTIONS, TARGET_WORK_STATUSES, type TargetContribution, type TargetDetailDto, type TargetWorkDto, type TargetWorkInput, type TargetWorkStatus } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Button, DateInput, Dialog, DialogFooter, FormField, Input, Select, Textarea } from '@/shared/ui';
import { useSaveWork } from '../../targets-api';
import { WORK_KIND_HINTS } from './targets-model';
import { TeamSelect } from './team-select';

interface Form { name: string; kind: string; ownerUserId: string; dueOn: string; status: TargetWorkStatus; contribution: TargetContribution; planned: string; notes: string }
const blank = (manual: boolean): Form => ({ name: '', kind: '', ownerUserId: '', dueOn: '', status: 'not_started', contribution: manual ? 'indirect' : 'direct', planned: '', notes: '' });
const fromWork = (w: TargetWorkDto): Form => ({ name: w.name, kind: w.kind, ownerUserId: w.ownerUserId, dueOn: w.dueOn ?? '', status: w.status, contribution: w.contribution, planned: String(w.planned), notes: w.notes });
const initial = (work: TargetWorkDto | null, manual: boolean): Form => (work ? fromWork(work) : blank(manual));
const plannedOk = (f: Form): boolean => f.contribution === 'indirect' || (Number.isInteger(Number(f.planned)) && Number(f.planned) >= 1);
const body = (f: Form): TargetWorkInput => ({ name: f.name.trim(), kind: f.kind.trim(), ownerUserId: f.ownerUserId, dueOn: f.dueOn || null, status: f.status, contribution: f.contribution, planned: f.contribution === 'direct' ? Number(f.planned) : 0, notes: f.notes.trim() });

function Fields({ projectId, form, set, manual, locked, others, target }: { projectId: string; form: Form; set: (p: Partial<Form>) => void; manual: boolean; locked: boolean; others: number; target: TargetDetailDto }) {
  const { t } = useTranslation('projects');
  const rules = useRules();
  const name = useLiveError(form.name, rules.required);
  const owner = useLiveError(form.ownerUserId, () => (form.ownerUserId ? undefined : t('targets.work.ownerRequired')));
  const planned = useLiveError(form.planned, () => (plannedOk(form) ? undefined : t('targets.work.plannedInvalid')));
  const direct = form.contribution === 'direct';
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormField label={`${t('targets.work.name')} *`} error={name.error}>{(p) => <Input {...p} maxLength={200} onBlur={name.onBlur} value={form.name} onChange={(e) => set({ name: e.target.value })} />}</FormField></div>
      <FormField label={t('targets.work.kind')}>{(p) => <><Input {...p} list="work-kinds" maxLength={80} value={form.kind} onChange={(e) => set({ kind: e.target.value })} /><datalist id="work-kinds">{WORK_KIND_HINTS.map((k) => <option key={k} value={t(`targets.work.kindHint.${k}`)} />)}</datalist></>}</FormField>
      <FormField label={`${t('targets.work.owner')} *`} error={owner.error}>{(p) => <TeamSelect {...p} projectId={projectId} value={form.ownerUserId} onChange={(v) => set({ ownerUserId: v })} />}</FormField>
      <FormField label={t('targets.work.dueOn')}>{(p) => <DateInput {...p} value={form.dueOn} onChange={(e) => set({ dueOn: e.target.value })} />}</FormField>
      <FormField label={t('targets.work.status')}>{(p) => <Select {...p} value={form.status} onChange={(e) => set({ status: e.target.value as TargetWorkStatus })}>{TARGET_WORK_STATUSES.map((s) => <option key={s} value={s}>{t(`targets.status.${s}`)}</option>)}</Select>}</FormField>
      <FormField label={`${t('targets.work.contribution')} *`} hint={manual ? t('targets.work.manualHint') : locked ? t('targets.work.lockedHint') : undefined}>{(p) => <Select {...p} disabled={manual || locked} value={form.contribution} onChange={(e) => set({ contribution: e.target.value as TargetContribution })}>{TARGET_CONTRIBUTIONS.map((c) => <option key={c} value={c}>{t(`targets.work.contributionOption.${c}`)}</option>)}</Select>}</FormField>
      {direct && <FormField label={`${t('targets.work.planned')} *`} hint={t('targets.work.plannedHint', { target: target.targetValue, others })} error={planned.error}>{(p) => <Input {...p} dir="ltr" inputMode="numeric" onBlur={planned.onBlur} value={form.planned} onChange={(e) => set({ planned: e.target.value.replace(/\D/g, '') })} />}</FormField>}
      <div className="sm:col-span-2"><FormField label={t('targets.work.notes')}>{(p) => <Textarea {...p} rows={2} maxLength={2000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />}</FormField></div>
    </div>
  );
}

/** «Add a work» / «Edit the work» under a target. A manually measured target takes indirect works only, and a work that has an achieved quantity stays direct. */
export function WorkFormDialog({ projectId, target, work, onClose }: { projectId: string; target: TargetDetailDto; work: TargetWorkDto | null; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveWork(projectId);
  const manual = target.source === 'manual';
  const [form, setForm] = useState(() => initial(work, manual));
  const valid = form.name.trim() !== '' && form.ownerUserId !== '' && plannedOk(form);
  const submit = async () => {
    try {
      await save.mutateAsync({ targetId: target.id, ...(work && { id: work.id }), ...body(form) });
      toast.success(t(work ? 'targets.work.saved' : 'targets.work.added'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const others = target.plannedInWorks - (work?.contribution === 'direct' ? work.planned : 0);
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(work ? 'targets.work.editTitle' : 'targets.work.newTitle')}>
      <Fields projectId={projectId} form={form} set={(p) => setForm({ ...form, ...p })} manual={manual} locked={!!work && work.achieved > 0} others={others} target={target} />
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={!valid || save.isPending} onClick={submit}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
