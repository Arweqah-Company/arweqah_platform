import { CorePermission, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { Badge, Button, DetailsDialog } from '@/shared/ui';
import { useSectionName } from './document-list';

/** A document type's facts (it has no page of its own): its code, main section, description and whether projects must fill it. */
export function DocumentDetails({ document, onEdit, onClose }: { document: ProjectDocumentDto; onEdit: () => void; onClose: () => void }) {
  const { t } = useTranslation('project-documents');
  const { t: tc } = useTranslation();
  const sectionName = useSectionName();
  return (
    <DetailsDialog
      title={document.name}
      rows={[
        [t('code'), <span dir="ltr">{document.code}</span>],
        [t('section'), sectionName(document.mainSection)],
        [t('description'), document.description],
        [t('required'), <Badge tone={document.required ? 'warning' : 'neutral'}>{t(document.required ? 'requiredYes' : 'requiredNo')}</Badge>],
      ]}
      onClose={onClose}
      footer={<Can permission={CorePermission.ProjectDocumentsUpdate}><Button onClick={onEdit}>{tc('actions.edit')}</Button></Can>}
    />
  );
}
