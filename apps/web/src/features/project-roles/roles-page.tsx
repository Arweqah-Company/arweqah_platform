import { CorePermission, type ProjectRoleDto } from '@arweqah-platform/shared';
import { Plus, Users } from 'lucide-react';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { useListPage } from '@/shared/lib/use-list-page';
import { Button, EmptyState, ListToolbar, PageHeader } from '@/shared/ui';
import { useProjectRoles } from './api';
import { RoleKeysCard } from './role-keys-card';
import { RolesDialogs, type RoleDialogState } from './roles-dialogs';
import { RolesExport } from './roles-export';
import { narrowRoles, RolesList } from './roles-list';

/** The sentence under the title; the number of generated keys joins it once there are any. */
const pageDescription = (t: TFunction<'project-roles'>, roles?: ProjectRoleDto[]) => (roles?.[0]?.keyTotal ? `${t('description')} ${t('descriptionKeys', { count: roles[0].keyTotal })}` : t('description'));

/** The team roles granted per project: the list of roles on one side, the keys of the selected role on the other. */
export function RolesPage() {
  const { t } = useTranslation('project-roles');
  const { t: tc } = useTranslation();
  const roles = useProjectRoles();
  const list = useListPage('project-roles');
  const [picked, setPicked] = useState<string>();
  const [open, setOpen] = useState<RoleDialogState>(null);
  const rows = narrowRoles(roles.data, list.term);
  const selected = roles.data?.find((r) => r.id === picked) ?? rows?.[0];
  return (
    <>
      <PageHeader title={t('title')} description={pageDescription(t, roles.data)} actions={<Can permission={CorePermission.ProjectRolesCreate}><Button onClick={() => setOpen({ kind: 'edit', role: null })}><Plus className="size-4" aria-hidden />{t('add')}</Button></Can>} />
      <div className="flex flex-col gap-4">
        <ListToolbar listKey="project-roles" {...list.toolbar({ label: t('searchLabel'), placeholder: t('searchPlaceholder') }, [], false)} actions={<RolesExport rows={rows ?? []} />} />
        {roles.error && <p role="alert" className="text-danger-text">{errorMessage(tc, roles.error)}</p>}
        <div className="grid gap-4 min-[900px]:grid-cols-[1fr_1.4fr]">
          {rows?.length === 0 ? <EmptyState icon={Users} title={t('noRoles')} /> : <RolesList roles={rows ?? []} selectedId={selected?.id} onSelect={setPicked} onRename={(role) => setOpen({ kind: 'edit', role })} onDelete={(role) => setOpen({ kind: 'delete', role })} />}
          <RoleKeysCard role={selected} />
        </div>
      </div>
      <RolesDialogs open={open} setOpen={setOpen} onSaved={(saved) => setPicked(saved.id)} onDeleted={(id) => id === picked && setPicked(undefined)} />
    </>
  );
}
