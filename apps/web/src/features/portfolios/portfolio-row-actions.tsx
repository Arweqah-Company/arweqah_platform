import { CorePermission, type PortfolioDto } from '@arweqah-platform/shared';
import { Eye } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Can } from '@/core/permissions/can';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

export type PortfolioDialogState = { kind: 'designate' } | { kind: 'undesignate'; portfolio: PortfolioDto } | null;

/** Every action on a portfolio's row is an icon, each shown only for the person who holds its key. */
export function PortfolioRowActions({ portfolio, onOpen }: { portfolio: PortfolioDto; onOpen: (state: PortfolioDialogState) => void }) {
  const { t } = useTranslation('portfolios');
  const { t: tc } = useTranslation();
  const navigate = useNavigate();
  return (
    <>
      <Can permission={CorePermission.PortfoliosDetails}><RowAction label={t('open')} icon={Eye} onClick={() => void navigate(`/projects/portfolios/${portfolio.id}`)} /></Can>
      <Can permission={CorePermission.PortfoliosUndesignate}><RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => onOpen({ kind: 'undesignate', portfolio })} /></Can>
    </>
  );
}
