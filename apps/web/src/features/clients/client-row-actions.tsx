import { CorePermission, type ClientDto } from '@arweqah-platform/shared';
import { Eye, PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

export type ClientDialogState = { kind: 'edit'; client: ClientDto | null } | { kind: 'details'; client: ClientDto } | { kind: 'delete'; client: ClientDto } | null;

/** Every action on a client's row is an icon, each shown only for the person who holds its key. */
export function ClientRowActions({ client, onOpen }: { client: ClientDto; onOpen: (state: ClientDialogState) => void }) {
  const { t: tc } = useTranslation();
  return (
    <>
      <RowAction label={tc('actions.view')} icon={Eye} onClick={() => onOpen({ kind: 'details', client })} />
      <Can permission={CorePermission.ClientsUpdate}><RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => onOpen({ kind: 'edit', client })} /></Can>
      <Can permission={CorePermission.ClientsDelete}><RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => onOpen({ kind: 'delete', client })} /></Can>
    </>
  );
}
