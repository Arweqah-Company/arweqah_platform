import { CorePermission, type ProjectRoleDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import type { ExportColumn } from '@/shared/data-exchange/types';

/** Export only: roles are created in the app, so there is no import (README FR-262). The page key guards the button: the roles have no export key of their own. */
export function RolesExport({ rows }: { rows: ProjectRoleDto[] }) {
  const { t } = useTranslation('project-roles');
  const columns: ExportColumn<ProjectRoleDto>[] = [
    { id: 'name', header: t('name'), value: (r) => r.name },
    { id: 'members', header: t('members'), value: (r) => String(r.members) },
    { id: 'keys', header: t('keys'), value: (r) => `${r.keys.length}/${r.keyTotal}` },
  ];
  return <ExchangeButtons permissions={{ export: CorePermission.ProjectRolesView }} exporting={{ columns, filename: 'project-roles', pageRows: rows, total: rows.length, loadAll: async () => rows }} />;
}
