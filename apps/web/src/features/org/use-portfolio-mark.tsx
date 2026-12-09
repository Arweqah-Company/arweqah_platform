import { CorePermission } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePermissions } from '@/core/permissions/can';
import { useDesignatePortfolio, useUndesignatePortfolio } from '@/features/portfolios';
import type { OrgNode } from './org-model';

/** The «this unit is a project portfolio» choice of the unit's edit window: whether it is shown to this person, the box, and the call made on save. */
export function usePortfolioMark(node: OrgNode) {
  const designate = useDesignatePortfolio();
  const undesignate = useUndesignatePortfolio();
  const { can } = usePermissions();
  const [marked, setMarked] = useState(node.portfolioId !== null);
  const allowed = can(node.portfolioId ? CorePermission.PortfoliosUndesignate : CorePermission.PortfoliosDesignate);
  const apply = async (): Promise<void> => {
    if (marked && !node.portfolioId) await designate.mutateAsync({ orgNodeId: node.id });
    if (!marked && node.portfolioId) await undesignate.mutateAsync(node.portfolioId);
  };
  const error = designate.error ?? undesignate.error;
  return { marked, setMarked, allowed, apply, error, pending: designate.isPending || undesignate.isPending };
}

export function PortfolioMarkBox({ mark }: { mark: ReturnType<typeof usePortfolioMark> }) {
  const { t } = useTranslation('org');
  if (!mark.allowed) return null;
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-0.5 size-5 accent-petrol-800" checked={mark.marked} onChange={(e) => mark.setMarked(e.target.checked)} />
      <span>{t('node.portfolio')}<span className="block text-xs text-muted">{t('node.portfolioHint')}</span></span>
    </label>
  );
}
