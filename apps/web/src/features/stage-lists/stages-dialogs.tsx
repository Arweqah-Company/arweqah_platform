import type { StageListDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { ConfirmDialog } from '@/shared/ui';
import { useDeleteStageItem } from './api';
import { StageDetails } from './stage-details';
import { StageDialog } from './stage-dialog';
import type { StageDialogState } from './stage-row-actions';

function useDeleteFlow(close: () => void) {
  const { t } = useTranslation('stage-lists');
  const { t: tc } = useTranslation();
  const remove = useDeleteStageItem();
  return async (item: StageListDto) => {
    try {
      await remove.mutateAsync(item.id);
      toast.success(t('deleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      close();
    }
  };
}

/** The window the person opened on the list: the form, the details or the delete confirmation. */
export function StagesDialogs({ open, setOpen }: { open: StageDialogState; setOpen: (state: StageDialogState) => void }) {
  const { t } = useTranslation('stage-lists');
  const { t: tc } = useTranslation();
  const confirmDelete = useDeleteFlow(() => setOpen(null));
  if (!open) return null;
  if (open.kind === 'edit') return <StageDialog item={open.item} open onOpenChange={(o) => !o && setOpen(null)} />;
  if (open.kind === 'details') return <StageDetails item={open.item} onEdit={() => setOpen({ kind: 'edit', item: open.item })} onClose={() => setOpen(null)} />;
  return <ConfirmDialog open onOpenChange={(o) => !o && setOpen(null)} tone="danger" title={t('deleteTitle')} description={t('deleteBody', { name: open.item.name })} confirmLabel={tc('actions.delete')} onConfirm={() => confirmDelete(open.item)} />;
}
