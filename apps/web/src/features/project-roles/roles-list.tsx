import { CorePermission, type ProjectRoleDto } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { cn } from '@/shared/lib/cn';
import { matchesText } from '@/shared/lib/text-match';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

/** The search over the role names. */
export const narrowRoles = (roles: ProjectRoleDto[] | undefined, term: string): ProjectRoleDto[] | undefined => roles?.filter((r) => matchesText([r.name], term));

interface Props {
  roles: ProjectRoleDto[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onRename: (role: ProjectRoleDto) => void;
  onDelete: (role: ProjectRoleDto) => void;
}

/** The roles, one button each (name and «N members · k/total keys»); the icons beside it rename and delete, each shown only for the person who holds its key. */
export function RolesList({ roles, selectedId, onSelect, onRename, onDelete }: Props) {
  const { t } = useTranslation('project-roles');
  const { t: tc } = useTranslation();
  return (
    <ul className="flex flex-col gap-2" data-tour="project-roles-list">
      {roles.map((r) => (
        <li key={r.id} className={cn('flex items-center gap-1 rounded-[var(--radius-control)] border border-neutral-200 bg-white pe-2', r.id === selectedId && 'border-link bg-info-bg')}>
          <button type="button" aria-current={r.id === selectedId ? 'true' : undefined} className="flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-[var(--radius-control)] px-4 py-3 text-start" onClick={() => onSelect(r.id)}>
            <span className="font-bold">{r.name}</span>
            <span className="text-sm text-muted">{t('summary', { members: r.members, keys: r.keys.length, total: r.keyTotal })}</span>
          </button>
          <Can permission={CorePermission.ProjectRolesRename}><RowAction label={`${tc('actions.edit')} ${r.name}`} icon={PenLine} onClick={() => onRename(r)} /></Can>
          <Can permission={CorePermission.ProjectRolesDelete}><RowAction label={`${tc('actions.delete')} ${r.name}`} icon={TrashBin} danger onClick={() => onDelete(r)} /></Can>
        </li>
      ))}
    </ul>
  );
}
