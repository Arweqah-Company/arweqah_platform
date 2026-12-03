import { projectKeyOf, type ProjectMemberDto } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate } from '@/shared/lib/format-date';
import { Alert, Avatar, Badge, ConfirmDialog, DataTable, RowAction, type Column } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useProjectTeam, useRemoveMember } from '../../api';
import { useProjectKeys } from '../project-access';
import { useTableView } from '../use-table-view';
import { AddMemberRow } from './add-member-row';
import { EditMemberDialog } from './edit-member-dialog';

const key = (id: string) => projectKeyOf('psettings', id);

/** Settings → «Team and roles»: the add row (person, role, start day, «Add member») over the table of members with edit and remove icons. */
export function TeamTab({ projectId }: { projectId: string }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const tableView = useTableView();
  const team = useProjectTeam(projectId, true);
  const remove = useRemoveMember(projectId);
  const [editing, setEditing] = useState<ProjectMemberDto | null>(null);
  const [removing, setRemoving] = useState<ProjectMemberDto | null>(null);
  const name = (m: ProjectMemberDto) => (i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr;
  const columns: Column<ProjectMemberDto>[] = [
    { id: 'member', header: t('team.member'), cell: (m) => <span className="flex items-center gap-2"><Avatar name={name(m)} size="sm" /><span className="font-medium">{name(m)}</span></span> },
    { id: 'role', header: t('team.role'), cell: (m) => <Badge tone="info">{m.roleName}</Badge> },
    { id: 'starts', header: t('team.startsOn'), cell: (m) => <span dir="ltr">{formatDate(m.startsOn)}</span> },
  ];
  const confirmRemove = async () => {
    if (!removing) return;
    try {
      await remove.mutateAsync(removing.id);
      toast.success(t('team.removed'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
    setRemoving(null);
  };
  return (
    <section aria-label={t('settings.tab.team')} className="flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
      <h2 className="text-lg font-bold">{t('settings.tab.team')}</h2>
      {can(key('team_add')) && team.data && <AddMemberRow projectId={projectId} team={team.data} />}
      <DataTable<ProjectMemberDto>
        caption={t('settings.tab.team')}
        view={tableView}
        rows={team.data?.members}
        isLoading={team.isPending}
        error={team.error}
        empty={t('team.empty')}
        rowKey={(m) => m.id}
        columns={columns}
        actions={(m) => (
          <>
            {can(key('team_edit')) && <RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => setEditing(m)} />}
            {can(key('team_remove')) && <RowAction label={t('team.removeAction')} icon={TrashBin} danger onClick={() => setRemoving(m)} />}
          </>
        )}
      />
      {team.data && !can(key('team_add')) && <Alert tone="info">{t('team.readOnly')}</Alert>}
      {editing && team.data && <EditMemberDialog projectId={projectId} member={editing} roles={team.data.roles} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} tone="danger" title={t('team.removeTitle')} description={t('team.removeBody', { name: removing ? name(removing) : '' })} confirmLabel={t('team.removeAction')} onConfirm={confirmRemove} />
    </section>
  );
}
