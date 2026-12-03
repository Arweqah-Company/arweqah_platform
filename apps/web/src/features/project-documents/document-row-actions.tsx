import { CorePermission, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

export type DocumentDialogState = { kind: 'edit'; document: ProjectDocumentDto | null } | { kind: 'details'; document: ProjectDocumentDto } | { kind: 'delete'; document: ProjectDocumentDto } | null;

/** Every action on a document type's row is an icon, each shown only for the person who holds its key. */
export function DocumentRowActions({ document, onOpen }: { document: ProjectDocumentDto; onOpen: (state: DocumentDialogState) => void }) {
  const { t: tc } = useTranslation();
  return (
    <>
      <Can permission={CorePermission.ProjectDocumentsUpdate}><RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => onOpen({ kind: 'edit', document })} /></Can>
      <Can permission={CorePermission.ProjectDocumentsDelete}><RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => onOpen({ kind: 'delete', document })} /></Can>
    </>
  );
}
