import { MEETING_KINDS } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, DateInput, FormField, Input, MultiCombobox, RowAction, Select, Textarea } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useProjectTeam, useStakeholders } from '../../api';
import { TeamSelect } from '../targets/team-select';
import { blankAction, type ActionRow, type RecordForm } from './record-form-model';

type SetForm = (patch: Partial<RecordForm>) => void;

/** Who was there: the team members and the people of the owner party, one list. */
function Attendees({ projectId, values, onChange }: { projectId: string; values: string[]; onChange: (v: string[]) => void }) {
  const { t, i18n } = useTranslation('projects');
  const team = useProjectTeam(projectId, true);
  const holders = useStakeholders(projectId, {}, true);
  const options = [
    ...(team.data?.members ?? []).map((m) => ({ value: `member:${m.userId}`, label: (i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr })),
    ...(holders.data ?? []).map((h) => ({ value: `stakeholder:${h.id}`, label: `${h.name} (${t('records.type.stake')})` })),
  ];
  return <MultiCombobox label={t('records.attendees')} values={values} onChange={onChange} options={options} />;
}

function ActionLine({ projectId, row, set, remove, error }: { projectId: string; row: ActionRow; set: (p: Partial<ActionRow>) => void; remove: () => void; error?: string }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" data-testid="meeting-action">
      <FormField label={`${t('records.actionTitle')} *`} error={error}>{(p) => <Input {...p} maxLength={300} value={row.title} onChange={(e) => set({ title: e.target.value })} />}</FormField>
      <FormField label={t('records.owner')}>{(p) => <TeamSelect {...p} projectId={projectId} optional value={row.ownerUserId} onChange={(v) => set({ ownerUserId: v })} />}</FormField>
      <FormField label={t('records.dueOn')}>{(p) => <DateInput {...p} value={row.dueOn} onChange={(e) => set({ dueOn: e.target.value })} />}</FormField>
      <RowAction label={t('records.removeAction')} icon={TrashBin} danger onClick={remove} />
    </div>
  );
}

/** The fields of a meeting: kind, attendees, decisions (one per line) and actions (what, who, by when). */
export function MeetingFields({ projectId, form, set, error }: { projectId: string; form: RecordForm; set: SetForm; error?: (field: string) => string | undefined }) {
  const { t } = useTranslation('projects');
  const patch = (i: number, next: Partial<ActionRow>) => set({ actions: form.actions.map((a, at) => (at === i ? { ...a, ...next } : a)) });
  return (
    <>
      <FormField label={t('records.meetKind')}>{(p) => <Select {...p} value={form.meetKind} onChange={(e) => set({ meetKind: e.target.value })}>{MEETING_KINDS.map((k) => <option key={k} value={k}>{t(`records.meetKindOption.${k}`)}</option>)}</Select>}</FormField>
      <FormField label={t('records.attendees')}>{() => <Attendees projectId={projectId} values={form.attendees} onChange={(v) => set({ attendees: v })} />}</FormField>
      <div className="sm:col-span-2"><FormField label={t('records.decisions')} hint={t('records.decisionsHint')}>{(p) => <Textarea {...p} rows={3} value={form.decisions} onChange={(e) => set({ decisions: e.target.value })} />}</FormField></div>
      <section className="grid gap-3 sm:col-span-2">
        <h3 className="font-bold">{t('records.actionsTitle')}</h3>
        {form.actions.map((a, i) => <ActionLine key={i} projectId={projectId} row={a} set={(p) => patch(i, p)} remove={() => set({ actions: form.actions.filter((_, at) => at !== i) })} error={error?.(`action:${i}`)} />)}
        <div><Button variant="secondary" onClick={() => set({ actions: [...form.actions, blankAction()] })}><Plus className="size-4" aria-hidden />{t('records.addAction')}</Button></div>
      </section>
    </>
  );
}
