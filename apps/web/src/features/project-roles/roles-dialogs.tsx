import type { ProjectRoleDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { ConfirmDialog } from '@/shared/ui';
import { useDeleteProjectRole } from './api';
import { RoleDialog } from './role-dialog';

export type RoleDialogState = { kind: 'edit'; role: ProjectRoleDto | null } | { kind: 'delete'; role: ProjectRoleDto } | null;

/** Deleting a role: a refusal from the API (a seeded role, or one held by members) is shown as an error. */
function useDeleteFlow(onDeleted: (id: string) => void, close: () => void) {
  const { t } = useTranslation('project-roles');
  const { t: tc } = useTranslation();
  const remove = useDeleteProjectRole();
  return async (role: ProjectRoleDto) => {
    try {
      await remove.mutateAsync(role.id);
      onDeleted(role.id);
      toast.success(t('deleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      close();
    }
  };
}

interface Props {
  open: RoleDialogState;
  setOpen: (state: RoleDialogState) => void;
  onSaved: (role: ProjectRoleDto) => void;
  onDeleted: (id: string) => void;
}

/** The window the person opened on the roles: the name form or the delete confirmation. */
export function RolesDialogs({ open, setOpen, onSaved, onDeleted }: Props) {
  const { t } = useTranslation('project-roles');
  const { t: tc } = useTranslation();
  const confirmDelete = useDeleteFlow(onDeleted, () => setOpen(null));
  if (!open) return null;
  if (open.kind === 'edit') return <RoleDialog role={open.role} open onOpenChange={(o) => !o && setOpen(null)} onSaved={onSaved} />;
  return <ConfirmDialog open onOpenChange={(o) => !o && setOpen(null)} tone="danger" title={t('deleteTitle')} description={t('deleteBody', { name: open.role.name })} confirmLabel={tc('actions.delete')} onConfirm={() => confirmDelete(open.role)} />;
}
