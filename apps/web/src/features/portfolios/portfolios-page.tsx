import { CorePermission, type PortfolioDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Can, usePermissions } from '@/core/permissions/can';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { useListPage } from '@/shared/lib/use-list-page';
import { Alert, Button, DataTable, ListToolbar, PageHeader } from '@/shared/ui';
import { usePortfolios } from './api';
import { PortfolioCard } from './portfolio-card';
import { narrowPortfolios, usePortfolioColumns, usePortfolioFilterFields, usePortfolioName } from './portfolio-list';
import { PortfolioRowActions, type PortfolioDialogState } from './portfolio-row-actions';
import { PortfoliosDialogs } from './portfolios-dialogs';

function PortfoliosExchange({ rows }: { rows: PortfolioDto[] }) {
  const { exportColumns } = usePortfolioColumns();
  return <ExchangeButtons permissions={{ export: CorePermission.PortfoliosExport }} exporting={{ columns: exportColumns, filename: 'portfolios', pageRows: rows, total: rows.length, loadAll: async () => rows }} />;
}

/** The portfolios (units designated as portfolios) with their heads and the numbers of their projects: search, filter by head, table or cards, export. A click on a row opens the portfolio for the person who may. */
export function PortfoliosPage() {
  const { t } = useTranslation('portfolios');
  const portfolios = usePortfolios();
  const list = useListPage('portfolios', undefined, 'cards');
  const name = usePortfolioName();
  const fields = usePortfolioFilterFields(portfolios.data);
  const { columns } = usePortfolioColumns();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const [open, setOpen] = useState<PortfolioDialogState>(null);
  const rows = narrowPortfolios(portfolios.data, list.term, { headId: list.filters.values.headId }, name);
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} actions={<Can permission={CorePermission.PortfoliosDesignate}><Button onClick={() => setOpen({ kind: 'designate' })}><Plus className="size-4" aria-hidden />{t('add')}</Button></Can>} />
      <DataTable<PortfolioDto>
        listKey="portfolios"
        caption={t('title')}
        view={list.view}
        renderCard={(p) => <PortfolioCard portfolio={p} onOpen={setOpen} />}
        toolbar={<ListToolbar listKey="portfolios" {...list.toolbar({ label: t('searchLabel'), placeholder: t('searchPlaceholder') }, fields)} actions={<PortfoliosExchange rows={rows ?? []} />} />}
        rows={rows}
        isLoading={portfolios.isPending}
        error={portfolios.error}
        rowKey={(p) => p.id}
        onRowClick={can(CorePermission.PortfoliosDetails) ? (p) => void navigate(`/projects/portfolios/${p.id}`) : undefined}
        actions={(p) => <PortfolioRowActions portfolio={p} onOpen={setOpen} />}
        columns={columns}
      />
      <div className="mt-4"><Alert tone="info">{t('designateNote')}</Alert></div>
      <PortfoliosDialogs open={open} setOpen={setOpen} />
    </>
  );
}
