import { PORTFOLIO_MANAGER_ROLES, type PortfolioManagerRole } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useDebounced } from '@/shared/lib/use-debounced';
import { Alert, Button, Combobox, Dialog, FormField } from '@/shared/ui';
import { useAddPortfolioManager, usePortfolioPeople } from './api';

/** Add a person as manager or operations manager of this portfolio: they take that role's permissions on it and its projects, and their title in the organization stays as it is. */
export function ManagerDialog({ portfolioId, onClose }: { portfolioId: string; onClose: () => void }) {
  const { t } = useTranslation('portfolios');
  const { t: tc, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<PortfolioManagerRole>('manager');
  const term = useDebounced(search, 250);
  const people = usePortfolioPeople(term, true);
  const add = useAddPortfolioManager(portfolioId);
  const submit = async () => {
    try {
      await add.mutateAsync({ userId: userId as string, role });
      toast.success(t('managerAdded'));
      onClose();
    } catch {
      /* shown inside the dialog */
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('addManagerTitle')}>
      <div className="flex flex-col gap-4">
        {add.isError && <Alert>{errorMessage(tc, add.error)}</Alert>}
        <Alert tone="info">{t('addManagerHint')}</Alert>
        <FormField label={`${t('person')} *`}>{(p) => <Combobox {...p} label={t('person')} value={userId ?? ''} onSearch={setSearch} onChange={setUserId} options={(people.data ?? []).map((x) => ({ value: x.id, label: i18n.language === 'ar' ? x.nameAr : x.nameEn }))} placeholder={t('personPlaceholder')} />}</FormField>
        <FormField label={`${t('role')} *`}>{(p) => <Combobox {...p} label={t('role')} value={role} onChange={(v) => v && setRole(v as PortfolioManagerRole)} options={PORTFOLIO_MANAGER_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))} />}</FormField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={!userId || add.isPending} onClick={() => void submit()}>{t('addManager')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
