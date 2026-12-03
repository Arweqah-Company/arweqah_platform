import { CorePermission, type StageListDto } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

export type StageDialogState = { kind: 'edit'; item: StageListDto | null } | { kind: 'details'; item: StageListDto } | { kind: 'delete'; item: StageListDto } | null;

/** Every action on an item's row is an icon, each shown only for the person who holds its key. */
export function StageRowActions({ item, onOpen }: { item: StageListDto; onOpen: (state: StageDialogState) => void }) {
  const { t: tc } = useTranslation();
  return (
    <>
      <Can permission={CorePermission.StageListsUpdate}><RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => onOpen({ kind: 'edit', item })} /></Can>
      <Can permission={CorePermission.StageListsDelete}><RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => onOpen({ kind: 'delete', item })} /></Can>
    </>
  );
}
