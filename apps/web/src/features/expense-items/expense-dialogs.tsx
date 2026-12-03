import type { ExpenseItemDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { ConfirmDialog } from '@/shared/ui';
import { useDeleteExpenseItem } from './api';
import { ExpenseDialog } from './expense-dialog';
import type { ExpenseDialogState } from './expense-row-actions';
import { ExpenseStatsDialog } from './expense-stats-dialog';

/** Deleting a node: a refusal from the API (it has items under it, or projects use it) is shown as an error that says how many. */
function useDeleteFlow(close: () => void) {
  const { t } = useTranslation('expense-items');
  const { t: tc } = useTranslation();
  const remove = useDeleteExpenseItem();
  return async (node: ExpenseItemDto) => {
    try {
      await remove.mutateAsync(node.id);
      toast.success(t('deleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      close();
    }
  };
}

/** The window the person opened on the list: the form, the statistics or the delete confirmation. */
export function ExpenseDialogs({ open, setOpen }: { open: ExpenseDialogState; setOpen: (state: ExpenseDialogState) => void }) {
  const { t } = useTranslation('expense-items');
  const { t: tc } = useTranslation();
  const confirmDelete = useDeleteFlow(() => setOpen(null));
  if (!open) return null;
  if (open.kind === 'edit') return <ExpenseDialog node={open.node} parent={open.parent} open onOpenChange={(o) => !o && setOpen(null)} />;
  if (open.kind === 'stats') return <ExpenseStatsDialog node={open.node} onClose={() => setOpen(null)} />;
  return <ConfirmDialog open onOpenChange={(o) => !o && setOpen(null)} tone="danger" title={t('deleteTitle')} description={t('deleteBody', { name: open.node.name })} confirmLabel={tc('actions.delete')} onConfirm={() => confirmDelete(open.node)} />;
}
