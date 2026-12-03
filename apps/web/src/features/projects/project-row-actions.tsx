import { CorePermission, type ProjectDto } from '@arweqah-platform/shared';
import { Eye, PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Can } from '@/core/permissions/can';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

export type ProjectDialogState = { kind: 'edit'; project: ProjectDto | null } | { kind: 'details'; project: ProjectDto } | { kind: 'delete'; project: ProjectDto } | null;

/** Every action on a project's row is an icon, each shown only for the person who holds its key. */
export function ProjectRowActions({ project, onOpen }: { project: ProjectDto; onOpen: (state: ProjectDialogState) => void }) {
  const { t: tc } = useTranslation();
  const navigate = useNavigate();
  return (
    <>
      <Can permission={CorePermission.ProjectsOverviewView}><RowAction label={tc('actions.view')} icon={Eye} onClick={() => navigate(`/projects/${project.id}`)} /></Can>
      <Can permission={CorePermission.ProjectsUpdate}><RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => onOpen({ kind: 'edit', project })} /></Can>
      <Can permission={CorePermission.ProjectsDelete}><RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => onOpen({ kind: 'delete', project })} /></Can>
    </>
  );
}
