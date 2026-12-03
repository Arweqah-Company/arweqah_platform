import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { Button } from './button';

/** The foot of a details window: «Edit» (only for the person who holds `editPermission`) then «Close». */
export function DetailsFooter({ editPermission, onEdit, onClose }: { editPermission: string; onEdit: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Can permission={editPermission}><Button onClick={onEdit}>{t('actions.edit')}</Button></Can>
      <Button variant="secondary" onClick={onClose}>{t('actions.close')}</Button>
    </>
  );
}
