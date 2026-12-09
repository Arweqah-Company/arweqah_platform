import type { CostFiguresDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { StatTile } from '@/shared/ui';

const sar = (n: number | null) => (n === null ? '—' : formatNumber(n));

/** The six figures above the tabs: contract value, budget (and the expected), spent, due, what remains (and how much of it is only planned) and the expected margin. */
export function CostsCards({ figures }: { figures: CostFiguresDto }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-tour="project-costs-cards">
      <StatTile label={t('costs.card.contract')} value={sar(figures.contractValue)} hint={t('costs.sar')} />
      <StatTile label={t('costs.card.budget')} value={sar(figures.budget)} hint={t('costs.card.expected', { n: sar(figures.expected) })} />
      <StatTile label={t('costs.card.spent')} value={sar(figures.spent)} hint={t('costs.sar')} />
      <StatTile label={t('costs.card.due')} value={sar(figures.due)} hint={t('costs.sar')} tone={figures.due > 0 ? 'attention' : 'neutral'} />
      <StatTile label={t('costs.card.remaining')} value={sar(figures.remaining)} hint={t('costs.card.plannedPart', { n: sar(figures.plannedOnly) })} />
      <StatTile label={t('costs.card.margin')} value={sar(figures.margin)} hint={t('costs.card.marginHint')} />
    </div>
  );
}
