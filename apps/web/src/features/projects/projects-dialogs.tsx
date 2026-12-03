import type { ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { ConfirmDialog } from '@/shared/ui';
import { useDeleteProject } from './api';
import { ProjectDetails } from './project-details';
import { ProjectDialog } from './project-dialog';
import type { ProjectDialogState } from './project-row-actions';

function useDeleteFlow(close: () => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const remove = useDeleteProject();
  return async (project: ProjectDto) => {
    try {
      await remove.mutateAsync(project.id);
      toast.success(t('deleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      close();
    }
  };
}

/** The window the person opened on the list: the form, the details or the delete confirmation. */
export function ProjectsDialogs({ open, setOpen }: { open: ProjectDialogState; setOpen: (state: ProjectDialogState) => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const confirmDelete = useDeleteFlow(() => setOpen(null));
  if (!open) return null;
  if (open.kind === 'edit') return <ProjectDialog project={open.project} onClose={() => setOpen(null)} />;
  if (open.kind === 'details') return <ProjectDetails project={open.project} onEdit={() => setOpen({ kind: 'edit', project: open.project })} onClose={() => setOpen(null)} />;
  return <ConfirmDialog open onOpenChange={(o) => !o && setOpen(null)} tone="danger" title={t('deleteTitle')} description={t('deleteBody', { name: open.project.name })} confirmLabel={tc('actions.delete')} onConfirm={() => confirmDelete(open.project)} />;
}
