import type { ClientDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { ConfirmDialog } from '@/shared/ui';
import { useDeleteClient } from './api';
import { ClientDetails } from './client-details';
import { ClientDialog } from './client-dialog';
import type { ClientDialogState } from './client-row-actions';

/** Deleting a client: the message the API gives when the client still has projects is shown as an error. */
function useDeleteFlow(close: () => void) {
  const { t } = useTranslation('clients');
  const { t: tc } = useTranslation();
  const remove = useDeleteClient();
  return async (client: ClientDto) => {
    try {
      await remove.mutateAsync(client.id);
      toast.success(t('deleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      close();
    }
  };
}

/** The window the person opened on the clients list: the form, the details or the delete confirmation. */
export function ClientsDialogs({ open, setOpen }: { open: ClientDialogState; setOpen: (state: ClientDialogState) => void }) {
  const { t } = useTranslation('clients');
  const { t: tc } = useTranslation();
  const confirmDelete = useDeleteFlow(() => setOpen(null));
  if (!open) return null;
  if (open.kind === 'edit') return <ClientDialog client={open.client} open onOpenChange={(o) => !o && setOpen(null)} />;
  if (open.kind === 'details') return <ClientDetails client={open.client} onEdit={() => setOpen({ kind: 'edit', client: open.client })} onClose={() => setOpen(null)} />;
  return <ConfirmDialog open onOpenChange={(o) => !o && setOpen(null)} tone="danger" title={t('deleteTitle')} description={t('deleteBody', { name: open.client.name })} confirmLabel={tc('actions.delete')} onConfirm={() => confirmDelete(open.client)} />;
}
