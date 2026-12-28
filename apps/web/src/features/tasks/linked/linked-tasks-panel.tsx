import type { LinkedTaskDto, LinkedTasksDto, ProjectItemRef } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatNumber } from '@/shared/lib/format-number';
import { Button, DataTable, type Column } from '@/shared/ui';
import { TaskStatusBadge } from '../task-badges';
import { ItemSelect } from './item-select';
import { useLinkedTasks, useProjectItems, useSetTaskItem, type LinkedBase } from './linked-api';
import { LinkedTaskDialog } from './linked-task-dialog';

const hours = (minutes: number) => formatNumber(Math.round((minutes / 60) * 100) / 100);

/** The item a task is linked to; who may add tasks may also move it to another. */
function ItemCell({ base, task, editable }: { base: LinkedBase; task: LinkedTaskDto; editable: boolean }) {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation();
  const items = useProjectItems(base, editable);
  const move = useSetTaskItem(base);
  if (!editable) return task.item ? <span>{`${t(`linked.kind.${task.item.kind}`)}: ${task.item.title}`}</span> : <span className="text-muted">—</span>;
  const change = (item: ProjectItemRef | null) => move.mutate({ taskId: task.id, item }, { onError: (error) => toast.error(errorMessage(tc, error)) });
  return <ItemSelect aria-label={t('linked.itemOf', { task: task.title })} disabled={move.isPending} options={items.data ?? []} value={task.item?.id ?? null} onChange={change} />;
}

function useColumns(base: LinkedBase, withItems: boolean, canCreate: boolean): Column<LinkedTaskDto>[] {
  const { t } = useTranslation('tasks');
  const item: Column<LinkedTaskDto> = { id: 'item', header: t('linked.item'), cell: (x) => <ItemCell base={base} task={x} editable={canCreate} /> };
  return [
    { id: 'title', header: t('linked.task'), cell: (x) => (x.canOpen ? <Link className="font-bold text-link hover:underline" to={`/tasks/${x.id}`}>{x.title}</Link> : <span className="font-bold">{x.title}</span>) },
    { id: 'assignee', header: t('linked.assignee'), cell: (x) => x.assignee.name },
    ...(withItems ? [item] : []),
    { id: 'status', header: t('linked.status'), cell: (x) => <TaskStatusBadge status={x.status} /> },
    { id: 'due', header: t('linked.due'), cell: (x) => <span dir="ltr" className="whitespace-nowrap">{x.dueDate}</span> },
    { id: 'logged', header: t('linked.logged'), cell: (x) => <span className="tabular-nums">{hours(x.loggedMinutes)}</span> },
  ];
}

interface Props {
  base: LinkedBase;
  canCreate: boolean;
  withItems?: boolean;
  /** Only the tasks of this item of the project; a new one is linked to it (FR-299أ). */
  item?: ProjectItemRef;
}

/** Every task with the record's total, or only those of one item with their own sum. */
function shownTasks(data: LinkedTasksDto | undefined, item: ProjectItemRef | undefined): { rows: LinkedTaskDto[]; total: number } {
  if (!data) return { rows: [], total: 0 };
  if (!item) return { rows: data.items, total: data.totalMinutes };
  const rows = data.items.filter((x) => x.item?.id === item.id);
  return { rows, total: rows.reduce((sum, x) => sum + x.loggedMinutes, 0) };
}

/** The tasks of a ticket or a project with their hours; the total is their sum (FR-298, FR-299). */
export function LinkedTasksPanel({ base, canCreate, withItems = false, item }: Props) {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation();
  const [creating, setCreating] = useState(false);
  const query = useLinkedTasks(base);
  const columns = useColumns(base, withItems && !item, canCreate);
  const { rows, total } = shownTasks(query.data, item);
  return (
    <section aria-label={t('linked.heading')} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold">{t('linked.total', { hours: hours(total) })}</p>
        {canCreate && <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden />{t('linked.add')}</Button>}
      </div>
      <DataTable caption={t('linked.heading')} columns={columns} rows={rows} rowKey={(x) => x.id} isLoading={query.isPending} error={query.isError ? errorMessage(tc, query.error) : undefined} empty={t('linked.empty')} />
      {creating && <LinkedTaskDialog base={base} withItems={withItems} item={item} onClose={() => setCreating(false)} />}
    </section>
  );
}
