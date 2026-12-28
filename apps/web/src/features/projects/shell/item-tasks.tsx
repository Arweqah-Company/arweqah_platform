import { projectKeyOf, type LinkedTaskDto, type ProjectItemKind } from '@arweqah-platform/shared';
import { ListChecks, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LinkedTaskDialog, LinkedTasksPanel, useLinkedTasks } from '@/features/tasks';
import { formatNumber } from '@/shared/lib/format-number';
import { Dialog, RowAction, type Column } from '@/shared/ui';
import { useProjectKeys } from './project-access';

interface Props {
  projectId: string;
  kind: ProjectItemKind;
  id: string;
}

type Titled = Props & { title: string };

const VIEW = projectKeyOf('tasks', 'view');
const CREATE = projectKeyOf('tasks', 'create');

/** The tasks linked to one plan item, target, record or request, with «new task» for it; shown to whoever reads the project's tasks (FR-299أ). */
export function ItemTasks({ projectId, kind, id }: Props) {
  const team = useProjectKeys(projectId);
  if (!team.can(VIEW)) return null;
  return <LinkedTasksPanel base={`/projects/${projectId}`} canCreate={team.can(CREATE)} withItems item={{ kind, id }} />;
}

function ItemTasksDialog({ title, onClose, ...item }: Titled & { onClose: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <Dialog open wide onOpenChange={(next) => !next && onClose()} title={t('itemTasks', { name: title })}>
      <ItemTasks {...item} />
    </Dialog>
  );
}

/** Where a column would not fit (the plan beside its chart): an icon that opens the item's tasks. */
export function ItemTasksButton({ title, ...item }: Titled) {
  const { t } = useTranslation('projects');
  const team = useProjectKeys(item.projectId);
  const [open, setOpen] = useState(false);
  if (!team.can(VIEW)) return null;
  return (
    <>
      <RowAction label={t('itemTasks', { name: title })} icon={ListChecks} onClick={() => setOpen(true)} />
      {open && <ItemTasksDialog {...item} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

const sumHours = (tasks: LinkedTaskDto[]): string => formatNumber(Math.round((tasks.reduce((sum, x) => sum + x.loggedMinutes, 0) / 60) * 100) / 100);

/** On a row of its list: how many tasks the item has and their hours (opens them), and «add a task» on the item. */
export function ItemTasksSummary({ title, ...item }: Titled) {
  const { t } = useTranslation('projects');
  const team = useProjectKeys(item.projectId);
  const [window, setWindow] = useState<'list' | 'new' | null>(null);
  const base = `/projects/${item.projectId}` as const;
  const query = useLinkedTasks(base, team.can(VIEW));
  if (!team.can(VIEW)) return null;
  const mine = (query.data?.items ?? []).filter((x) => x.item?.id === item.id);
  const close = () => setWindow(null);
  return (
    // The dialogs are portals, and their clicks still bubble to the row through React: stopped here.
    <span className="inline-flex items-center gap-1 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
      {mine.length > 0 && <button type="button" className="text-link underline-offset-2 hover:underline" aria-label={t('itemTasks', { name: title })} onClick={() => setWindow('list')}>{t('itemTasksCount', { count: mine.length, hours: sumHours(mine) })}</button>}
      {team.can(CREATE) && <RowAction label={t('itemTaskAdd', { name: title })} icon={Plus} onClick={() => setWindow('new')} />}
      {mine.length === 0 && !team.can(CREATE) && <span className="text-muted">—</span>}
      {window === 'list' && <ItemTasksDialog {...item} title={title} onClose={close} />}
      {window === 'new' && <LinkedTaskDialog base={base} withItems item={{ kind: item.kind, id: item.id }} onClose={close} />}
    </span>
  );
}

/** The «tasks» column of a list of items; nothing for whoever does not read the project's tasks. */
export function useItemTaskColumn<T extends { id: string }>(projectId: string, kind: ProjectItemKind, titleOf: (row: T) => string): Column<T>[] {
  const { t } = useTranslation('projects');
  const team = useProjectKeys(projectId);
  if (!team.can(VIEW)) return [];
  return [{ id: 'tasks', header: t('itemTasksColumn'), cell: (row) => <ItemTasksSummary projectId={projectId} kind={kind} id={row.id} title={titleOf(row)} /> }];
}
