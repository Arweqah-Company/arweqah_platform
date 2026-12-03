import { CorePermission, type PortfolioDetailsDto, type PortfolioManagerDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Can } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, Button, RowAction, SectionCard } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useRemovePortfolioManager } from './api';
import { ManagerDialog } from './manager-dialog';

function ManagerRow({ manager, onRemove }: { manager: PortfolioManagerDto; onRemove: (userId: string) => void }) {
  const { t } = useTranslation('portfolios');
  return (
    <li className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 px-4 py-2 text-sm">
      <span className="flex items-center gap-2"><span className="font-medium">{manager.name}</span><Badge tone={manager.role === 'manager' ? 'info' : 'neutral'}>{t(`roles.${manager.role}`)}</Badge>{manager.source === 'org' && <span className="text-xs text-muted">{t('fromOrg')}</span>}</span>
      {manager.userId && <Can permission={CorePermission.PortfoliosManagerRemove}><RowAction label={t('removeManager', { name: manager.name })} icon={TrashBin} danger onClick={() => onRemove(manager.userId as string)} /></Can>}
    </li>
  );
}

/** «Portfolio managers»: the unit's own heads (from the organization, not removable here) and the people added on the portfolio. */
export function PortfolioManagers({ portfolio }: { portfolio: PortfolioDetailsDto }) {
  const { t } = useTranslation('portfolios');
  const { t: tc } = useTranslation();
  const [adding, setAdding] = useState(false);
  const remove = useRemovePortfolioManager(portfolio.id);
  const onRemove = async (userId: string) => {
    try {
      await remove.mutateAsync(userId);
      toast.success(t('managerRemoved'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <SectionCard id="portfolio-managers" title={t('managers')} action={<Can permission={CorePermission.PortfoliosManagerAdd}><Button variant="secondary" onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />{t('addManager')}</Button></Can>}>
      <ul aria-label={t('managers')} className="flex flex-col gap-2">
        {portfolio.managers.map((m) => <ManagerRow key={m.userId ?? m.employeeId ?? m.name} manager={m} onRemove={(id) => void onRemove(id)} />)}
        {portfolio.managers.length === 0 && <li className="text-sm text-muted">{t('noManagers')}</li>}
      </ul>
      {adding && <ManagerDialog portfolioId={portfolio.id} onClose={() => setAdding(false)} />}
    </SectionCard>
  );
}
