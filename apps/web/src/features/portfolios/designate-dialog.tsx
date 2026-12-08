import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Combobox, Dialog, FormField } from '@/shared/ui';
import { useDesignatePortfolio, useUnitChoices } from './api';

/** Choose the organization unit that becomes a portfolio (units that already are one are not offered). */
export function DesignateDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('portfolios');
  const { t: tc, i18n } = useTranslation();
  const [unit, setUnit] = useState<string | null>(null);
  const choices = useUnitChoices(true);
  const designate = useDesignatePortfolio();
  const guard = useSubmitGuard({ unit: unit ? undefined : tc('validation.pick') });
  const submit = async () => {
    try {
      await designate.mutateAsync({ orgNodeId: unit as string });
      toast.success(t('designated'));
      onClose();
    } catch {
      /* shown inside the dialog */
    }
  };
  const options = (choices.data ?? []).map((u) => ({ value: u.id, label: i18n.language === 'ar' ? u.pathAr : u.pathEn }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('designateTitle')}>
      <div className="flex flex-col gap-4">
        {designate.isError && <Alert>{errorMessage(tc, designate.error)}</Alert>}
        <Alert tone="info">{t('designateHint')}</Alert>
        <FormField label={`${t('unit')} *`} error={guard.error('unit')}>{(p) => <Combobox {...p} label={t('unit')} value={unit ?? ''} onChange={setUnit} options={options} placeholder={t('unitPlaceholder')} />}</FormField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={designate.isPending} onClick={guard.run(submit)}>{t('designate')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
