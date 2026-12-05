import type { CostMonthRowDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { Alert, DataTable, type Column } from '@/shared/ui';
import { useCostMonths } from '../../api';
import { errorMessage } from '@/shared/lib/error-message';

/** «By month»: planned, due and spent amounts by the month of the expected date (cancelled lines and lines without a date are left out). */
export function MonthsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const query = useCostMonths(projectId, true);
  const num = (n: number) => <span dir="ltr">{formatNumber(n)}</span>;
  const columns: Column<CostMonthRowDto>[] = [
    { id: 'month', header: t('costs.months.month'), cell: (r) => <b dir="ltr">{r.month}</b> },
    { id: 'planned', header: t('costs.stage.planned'), cell: (r) => num(r.planned) },
    { id: 'due', header: t('costs.stage.due'), cell: (r) => num(r.due) },
    { id: 'spent', header: t('costs.stage.spent'), cell: (r) => num(r.spent) },
  ];
  return (
    <div className="flex flex-col gap-3">
      <Alert tone="info">{t('costs.months.note')}</Alert>
      <DataTable<CostMonthRowDto> caption={t('costs.tab.months')} rows={query.data} empty={t('costs.months.empty')} isLoading={query.isPending} error={query.error} rowKey={(r) => r.month} columns={columns} />
      {query.error && <Alert tone="danger">{errorMessage(t, query.error)}</Alert>}
    </div>
  );
}
