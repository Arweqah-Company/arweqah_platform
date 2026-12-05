import { PORTFOLIO_MANAGER_ROLES, type PortfolioManagerRole } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useDebounced } from '@/shared/lib/use-debounced';
import { Button, Combobox, Dialog, FormField } from '@/shared/ui';
import { useAddPortfolioManager, usePortfolioPeople } from './api';

/** Add a person as manager or operations manager of this portfolio: they take that role's permissions on it and its projects, and their title in the organization stays as it is. The errors sit on the field they belong to. */
export function ManagerDialog({ portfolioId, portfolioName, onClose }: { portfolioId: string; portfolioName: string; onClose: () => void }) {
  const { t } = useTranslation('portfolios');
  const { t: tc, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<PortfolioManagerRole>('manager');
  const [attempted, setAttempted] = useState(false);
  const term = useDebounced(search, 250);
  const people = usePortfolioPeople(term, true);
  const add = useAddPortfolioManager(portfolioId);
  const label = (x: { nameAr: string; nameEn: string }) => (i18n.language === 'ar' ? x.nameAr : x.nameEn);
  const submit = async () => {
    setAttempted(true);
    if (!userId) return;
    try {
      await add.mutateAsync({ userId, role });
      const person = (people.data ?? []).find((x) => x.id === userId);
      toast.success(t('managerAdded', { name: person ? label(person) : '', role: t(`roles.${role}`), portfolio: portfolioName }));
      onClose();
    } catch {
      /* shown on the person field */
    }
  };
  const personError = attempted && !userId ? t('choosePerson') : add.isError ? errorMessage(tc, add.error) : undefined;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('addManagerTitle')}>
      <div className="flex flex-col gap-4">
        <FormField label={`${t('person')} *`} hint={t('personHint')} error={personError}>{(p) => <Combobox {...p} label={t('person')} value={userId ?? ''} onSearch={setSearch} onChange={(v) => { setUserId(v); add.reset(); }} options={(people.data ?? []).map((x) => ({ value: x.id, label: label(x) }))} placeholder={t('personPlaceholder')} />}</FormField>
        <FormField label={t('role')} hint={t('roleHint')}>{(p) => <Combobox {...p} label={t('role')} value={role} onChange={(v) => v && setRole(v as PortfolioManagerRole)} options={PORTFOLIO_MANAGER_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))} />}</FormField>
        <div className="flex justify-end gap-2">
          <Button disabled={add.isPending} onClick={() => void submit()}>{t('addManagerSave')}</Button>
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
