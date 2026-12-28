import { TASK_PRIORITIES, type ProjectItemRef, type TaskPriority } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Combobox, DateInput, Dialog, FormField, Input, Select, Textarea } from '@/shared/ui';
import { useCreateLinkedTask, useLinkedAssignees, useProjectItems, type LinkedBase } from './linked-api';
import { ItemSelect } from './item-select';

interface Draft {
  title: string;
  description: string;
  assignee: string | null;
  due: string;
  priority: TaskPriority;
  hours: string;
  item: ProjectItemRef | null;
}

type Patch = (change: Partial<Draft>) => void;

const EMPTY: Draft = { title: '', description: '', assignee: null, due: '', priority: 'medium', hours: '', item: null };

const toInput = ({ item, ...d }: Draft, withItems: boolean) => ({
  title: d.title.trim(),
  description: d.description.trim(),
  assigneeUserId: d.assignee!,
  dueDate: d.due || undefined,
  priority: d.priority,
  estimateMinutes: Number(d.hours) > 0 ? Math.max(1, Math.round(Number(d.hours) * 60)) : null,
  ...(withItems && { item }),
});

function AssigneeField({ base, value, error, onChange }: { base: LinkedBase; value: string | null; error?: string; onChange: (id: string | null) => void }) {
  const { t } = useTranslation('tasks');
  const [search, setSearch] = useState('');
  const people = useLinkedAssignees(base, search);
  const options = (people.data ?? []).map((p) => ({ value: p.id, label: p.name }));
  return (
    <FormField label={`${t('linked.assignee')} *`} error={error}>
      {(p) => <Combobox id={p.id} label={t('linked.assignee')} value={value} options={options} onSearch={setSearch} onChange={onChange} />}
    </FormField>
  );
}

function ItemField({ base, value, onChange }: { base: LinkedBase; value: ProjectItemRef | null; onChange: (item: ProjectItemRef | null) => void }) {
  const { t } = useTranslation('tasks');
  const items = useProjectItems(base, true);
  return <FormField label={t('linked.item')} hint={t('linked.itemHint')}>{(p) => <ItemSelect {...p} options={items.data ?? []} value={value?.id ?? null} onChange={onChange} />}</FormField>;
}

function WhenFields({ draft, patch }: { draft: Draft; patch: Patch }) {
  const { t } = useTranslation('tasks');
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <FormField label={t('linked.due')}>{(p) => <DateInput {...p} value={draft.due} onChange={(e) => patch({ due: e.target.value })} />}</FormField>
      <FormField label={t('form.priority')}>
        {(p) => (
          <Select {...p} value={draft.priority} onChange={(e) => patch({ priority: e.target.value as TaskPriority })}>
            {TASK_PRIORITIES.map((x) => <option key={x} value={x}>{t(`priority.${x}`)}</option>)}
          </Select>
        )}
      </FormField>
      <FormField label={t('form.estimate')}>{(p) => <Input {...p} type="number" dir="ltr" min={0} step="0.25" value={draft.hours} onChange={(e) => patch({ hours: e.target.value })} />}</FormField>
    </div>
  );
}

interface Props {
  base: LinkedBase;
  /** A project task may also be linked to one item inside the project. */
  withItems?: boolean;
  item?: ProjectItemRef | null;
  onClose: () => void;
}

/** A new task of a ticket or a project; the server decides who may get it. */
export function LinkedTaskDialog({ base, withItems = false, item = null, onClose }: Props) {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation();
  const [draft, setDraft] = useState<Draft>({ ...EMPTY, item });
  const patch: Patch = (change) => setDraft((d) => ({ ...d, ...change }));
  const create = useCreateLinkedTask(base);
  const guard = useSubmitGuard({ title: draft.title.trim() ? undefined : t('linked.titleNeeded'), assignee: draft.assignee ? undefined : t('linked.assigneeNeeded') });
  const submit = async () => {
    try {
      await create.mutateAsync(toInput(draft, withItems));
      toast.success(t('linked.created'));
      onClose();
    } catch {
      /* shown in the dialog */
    }
  };
  return (
    <Dialog open wide onOpenChange={(open) => !open && onClose()} title={t('linked.add')} description={t('linked.addHint')}>
      <div className="flex flex-col gap-4">
        {create.isError && <Alert>{errorMessage(tc, create.error)}</Alert>}
        <FormField label={`${t('linked.title')} *`} error={guard.error('title')}>{(p) => <Input {...p} maxLength={200} autoFocus aria-required value={draft.title} onChange={(e) => patch({ title: e.target.value })} />}</FormField>
        <FormField label={t('linked.description')}>{(p) => <Textarea {...p} rows={3} maxLength={5000} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />}</FormField>
        <AssigneeField base={base} value={draft.assignee} error={guard.error('assignee')} onChange={(assignee) => patch({ assignee })} />
        {withItems && <ItemField base={base} value={draft.item} onChange={(next) => patch({ item: next })} />}
        <WhenFields draft={draft} patch={patch} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={create.isPending} onClick={guard.run(submit)}>{t('linked.save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
