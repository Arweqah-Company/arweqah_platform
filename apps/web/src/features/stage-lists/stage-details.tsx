import { CorePermission, type StageListDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { Button, DetailsDialog } from '@/shared/ui';
import { useLinkText, useStageName } from './stage-list';

/** An item's facts (it has no page of its own): its stage, what it is linked to and how. */
export function StageDetails({ item, onEdit, onClose }: { item: StageListDto; onEdit: () => void; onClose: () => void }) {
  const { t } = useTranslation('stage-lists');
  const { t: tc } = useTranslation();
  const stageName = useStageName();
  const linkText = useLinkText();
  return (
    <DetailsDialog
      title={item.name}
      rows={[
        [t('stage'), stageName(item.stage)],
        [t('linkKind'), t(`kind.${item.linkKind}`)],
        [t('link'), item.linkKind === 'none' ? null : linkText(item)],
      ]}
      onClose={onClose}
      footer={<Can permission={CorePermission.StageListsUpdate}><Button onClick={onEdit}>{tc('actions.edit')}</Button></Can>}
    />
  );
}
