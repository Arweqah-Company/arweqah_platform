import { CorePermission, type PortfolioDetailsDto, type PortfolioManagerDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Can } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Avatar, Badge, Button, ConfirmDialog, RowAction, SectionCard } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useRemovePortfolioManager } from './api';
import { ManagerDialog } from './manager-dialog';

/** The unit's own heads first (head, then operations), then the people added on the portfolio. */
const ordered = (managers: PortfolioManagerDto[]) => [...managers].sort((a, b) => Number(a.source === 'extra') - Number(b.source === 'extra') || a.role.localeCompare(b.role));

function ManagerRow({ manager, onRemove }: { manager: PortfolioManagerDto; onRemove: (manager: PortfolioManagerDto) => void }) {
  const { t } = useTranslation('portfolios');
  const base = manager.source === 'org';
  return (
    <li className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 px-4 py-2 text-sm">
      <span className="flex items-center gap-3">
        <Avatar name={manager.name} size="sm" />
        <span className="flex flex-col"><span className="font-medium">{manager.name}</span><span className="text-xs text-muted">{base ? t('fromOrg') : t('extraNote')}</span></span>
      </span>
      <span className="flex items-center gap-2">
        <Badge tone={base ? 'info' : 'warning'}>{t(`roles.${manager.role}`)}</Badge>
        {!base && manager.userId && <Can permission={CorePermission.PortfoliosManagerRemove}><RowAction label={t('removeManager', { name: manager.name })} icon={TrashBin} danger onClick={() => onRemove(manager)} /></Can>}
      </span>
    </li>
  );
}

/** Removing an extra manager asks first; the toast says what was done. */
function useRemoveFlow(portfolioId: string, close: () => void) {
  const { t } = useTranslation('portfolios');
  const { t: tc } = useTranslation();
  const remove = useRemovePortfolioManager(portfolioId);
  return async (manager: PortfolioManagerDto) => {
    try {
      await remove.mutateAsync(manager.userId as string);
      toast.success(t('managerRemoved'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      close();
    }
  };
}

/** «Portfolio managers»: the unit's own heads (from the organization, not removable here) and the people added on the portfolio. */
export function PortfolioManagers({ portfolio, portfolioName }: { portfolio: PortfolioDetailsDto; portfolioName: string }) {
  const { t } = useTranslation('portfolios');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<PortfolioManagerDto | null>(null);
  const confirmRemove = useRemoveFlow(portfolio.id, () => setRemoving(null));
  return (
    <SectionCard id="portfolio-managers" title={t('managers')} action={<Can permission={CorePermission.PortfoliosManagerAdd}><Button variant="secondary" onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />{t('addManager')}</Button></Can>}>
      <div className="flex flex-col gap-3 sm:col-span-2">
        <ul aria-label={t('managers')} className="flex flex-col gap-2">
          {ordered(portfolio.managers).map((m) => <ManagerRow key={m.userId ?? m.employeeId ?? m.name} manager={m} onRemove={setRemoving} />)}
          {portfolio.managers.length === 0 && <li className="text-sm text-muted">{t('noManagers')}</li>}
        </ul>
        <Alert tone="info">{t('extraManagerNote')}</Alert>
      </div>
      {adding && <ManagerDialog portfolioId={portfolio.id} portfolioName={portfolioName} onClose={() => setAdding(false)} />}
      {removing && <ConfirmDialog open onOpenChange={(o) => !o && setRemoving(null)} tone="danger" title={t('removeTitle')} description={t('removeBody', { name: removing.name })} confirmLabel={t('removeConfirm')} onConfirm={() => confirmRemove(removing)} />}
    </SectionCard>
  );
}
