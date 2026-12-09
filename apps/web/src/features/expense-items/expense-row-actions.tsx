import { CorePermission, type ExpenseItemDto } from '@arweqah-platform/shared';
import { Eye, PenLine, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

/** What is open on the list: the add / edit form (a node to edit, or a parent to add under; neither = a new stamp), the statistics or the delete question. */
export type ExpenseDialogState = { kind: 'edit'; node: ExpenseItemDto | null; parent: ExpenseItemDto | null } | { kind: 'stats'; node: ExpenseItemDto } | { kind: 'delete'; node: ExpenseItemDto } | null;

/** Every action on a node's row is an icon, each shown only for the person who holds its key; nothing is added under an item. */
export function ExpenseRowActions({ node, onOpen }: { node: ExpenseItemDto; onOpen: (state: ExpenseDialogState) => void }) {
  const { t } = useTranslation('expense-items');
  const { t: tc } = useTranslation();
  return (
    <>
      <Can permission={CorePermission.ExpenseItemsStats}><RowAction label={t('stats')} icon={Eye} onClick={() => onOpen({ kind: 'stats', node })} /></Can>
      {node.level < 3 && <Can permission={CorePermission.ExpenseItemsCreate}><RowAction label={t(node.level === 1 ? 'addGroup' : 'addItem')} icon={Plus} onClick={() => onOpen({ kind: 'edit', node: null, parent: node })} /></Can>}
      <Can permission={CorePermission.ExpenseItemsUpdate}><RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => onOpen({ kind: 'edit', node, parent: null })} /></Can>
      <Can permission={CorePermission.ExpenseItemsDelete}><RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => onOpen({ kind: 'delete', node })} /></Can>
    </>
  );
}
