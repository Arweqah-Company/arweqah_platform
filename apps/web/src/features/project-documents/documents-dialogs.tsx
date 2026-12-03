import type { ProjectDocumentDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { ConfirmDialog } from '@/shared/ui';
import { useDeleteProjectDocument } from './api';
import { DocumentDetails } from './document-details';
import { DocumentDialog } from './document-dialog';
import type { DocumentDialogState } from './document-row-actions';

/** Deleting a document type: a refusal from the API (a type in use) is shown as an error. */
function useDeleteFlow(close: () => void) {
  const { t } = useTranslation('project-documents');
  const { t: tc } = useTranslation();
  const remove = useDeleteProjectDocument();
  return async (document: ProjectDocumentDto) => {
    try {
      await remove.mutateAsync(document.id);
      toast.success(t('deleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      close();
    }
  };
}

/** The window the person opened on the list: the form, the details or the delete confirmation. */
export function DocumentsDialogs({ open, setOpen }: { open: DocumentDialogState; setOpen: (state: DocumentDialogState) => void }) {
  const { t } = useTranslation('project-documents');
  const { t: tc } = useTranslation();
  const confirmDelete = useDeleteFlow(() => setOpen(null));
  if (!open) return null;
  if (open.kind === 'edit') return <DocumentDialog document={open.document} open onOpenChange={(o) => !o && setOpen(null)} />;
  if (open.kind === 'details') return <DocumentDetails document={open.document} onEdit={() => setOpen({ kind: 'edit', document: open.document })} onClose={() => setOpen(null)} />;
  return <ConfirmDialog open onOpenChange={(o) => !o && setOpen(null)} tone="danger" title={t('deleteTitle')} description={t('deleteBody', { name: open.document.name })} confirmLabel={tc('actions.delete')} onConfirm={() => confirmDelete(open.document)} />;
}
