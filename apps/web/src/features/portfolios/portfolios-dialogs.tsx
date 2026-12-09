import type { PortfolioDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { ConfirmDialog } from '@/shared/ui';
import { useUndesignatePortfolio } from './api';
import { DesignateDialog } from './designate-dialog';
import { usePortfolioName } from './portfolio-list';
import type { PortfolioDialogState } from './portfolio-row-actions';

function useUndesignateFlow(close: () => void) {
  const { t } = useTranslation('portfolios');
  const { t: tc } = useTranslation();
  const remove = useUndesignatePortfolio();
  return async (portfolio: PortfolioDto) => {
    try {
      await remove.mutateAsync(portfolio.id);
      toast.success(t('undesignated'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      close();
    }
  };
}

/** The window the person opened on the list: designating a unit, or ending a designation. */
export function PortfoliosDialogs({ open, setOpen }: { open: PortfolioDialogState; setOpen: (state: PortfolioDialogState) => void }) {
  const { t } = useTranslation('portfolios');
  const { t: tc } = useTranslation();
  const name = usePortfolioName();
  const confirm = useUndesignateFlow(() => setOpen(null));
  if (!open) return null;
  if (open.kind === 'designate') return <DesignateDialog onClose={() => setOpen(null)} />;
  return <ConfirmDialog open onOpenChange={(o) => !o && setOpen(null)} tone="danger" title={t('undesignateTitle')} description={t('undesignateBody', { name: name(open.portfolio) })} confirmLabel={tc('actions.delete')} onConfirm={() => confirm(open.portfolio)} />;
}
