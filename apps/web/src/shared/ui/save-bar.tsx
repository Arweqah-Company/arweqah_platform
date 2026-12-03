import { useTranslation } from 'react-i18next';
import { Button } from './button';

/** The «Cancel» and «Save» buttons at the foot of an add / edit window (one copy for every window). */
export function SaveBar({ onCancel, onSave, disabled }: { onCancel: () => void; onSave: () => void; disabled: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onCancel}>{t('actions.cancel')}</Button>
      <Button disabled={disabled} onClick={onSave}>{t('actions.save')}</Button>
    </div>
  );
}
