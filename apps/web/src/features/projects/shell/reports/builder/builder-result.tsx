import { REPORT_SOURCE_FIELDS, type CustomReportResultDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { useListPage } from '@/shared/lib/use-list-page';
import { Alert, DataTable, ListToolbar, type Column } from '@/shared/ui';
import { useProjectKeys } from '../../project-access';
import { PROJECT_KEYS } from '../../project-keys';
import { useBuilderWords } from './builder-words';
import { PrintButtons } from '../print-buttons';
import { printTable } from '../reports-model';

type Row = CustomReportResultDto['rows'][number];

/** What the table needs from a run: the rows left after the search, the columns, and how a cell reads. */
function useResultTable(result: CustomReportResultDto | undefined, term: string) {
  const { fieldName, cellText } = useBuilderWords();
  const source = result?.source;
  const fieldOf = (id: string) => (source ? REPORT_SOURCE_FIELDS[source].find((f) => f.id === id) : undefined);
  const text = (id: string, row: Row) => (source ? cellText(source, fieldOf(id), id, row[id] ?? null) : '');
  const heads = (id: string) => (source ? fieldName(source, id) : id);
  const ids = result?.columns ?? [];
  const needle = term.trim().toLowerCase();
  const rows = (result?.rows ?? []).filter((r) => !needle || ids.some((c) => text(c, r).toLowerCase().includes(needle)));
  const columns: Column<Row>[] = ids.map((c) => ({ id: c, header: heads(c), cell: (row) => text(c, row) }));
  const exportColumns: ExportColumn<Row>[] = ids.map((c) => ({ id: c, header: heads(c), value: (row) => text(c, row) }));
  return { rows, columns, exportColumns, heads, text };
}

function Totals({ totals, heads, text }: { totals: Row; heads: (id: string) => string; text: (id: string, row: Row) => string }) {
  const { t } = useTranslation('projects');
  return (
    <p className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2 text-sm" aria-label={t('reports.detail.totals')}>
      <b>{t('reports.detail.totals')}</b>
      {Object.entries(totals).filter(([, v]) => typeof v === 'number').map(([c]) => <span key={c}>{heads(c)}: <b>{text(c, totals)}</b></span>)}
    </p>
  );
}

/** The result of a run: the rows as a table or cards with a search box and the Excel / CSV file, the totals under it, and a note when the table was cut. */
export function BuilderResult({ projectId, result, error, loading }: { projectId: string; result: CustomReportResultDto | undefined; error: unknown; loading: boolean }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const list = useListPage('project-report-builder');
  const { rows, columns, exportColumns, heads, text } = useResultTable(result, list.term);
  const sheet = result ? printTable(t('reports.builder.title'), exportColumns, rows, result.totals ? { label: t('reports.detail.totals'), cell: (i) => (typeof result.totals?.[result.columns[i] as string] === 'number' ? text(result.columns[i] as string, result.totals as Row) : '') } : null) : null;
  return (
    <div className="flex flex-col gap-3" data-tour="project-report-result">
      {result?.truncated && <Alert tone="warning">{t('reports.builder.truncated', { n: result.rows.length, total: result.matched })}</Alert>}
      <DataTable<Row>
        caption={t('reports.builder.result')}
        view={list.view}
        toolbar={<ListToolbar {...list.toolbar({ label: t('reports.builder.searchLabel'), placeholder: t('reports.builder.searchPlaceholder') }, [])} actions={<><PrintButtons projectId={projectId} table={sheet} /><ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.reportExcel }} exporting={{ columns: exportColumns, filename: 'custom-report', pageRows: rows, total: rows.length, loadAll: async () => rows }} /></>} />}
        rows={loading && !result ? undefined : rows}
        empty={t('reports.builder.empty')}
        isLoading={loading && !result}
        error={error}
        rowKey={(row) => JSON.stringify(row)}
        columns={columns}
        renderCard={(row) => (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 p-4 text-sm">
            {(result?.columns ?? []).map((c) => <div key={c} className="min-w-0"><dt className="text-xs text-muted">{heads(c)}</dt><dd className="truncate font-medium">{text(c, row)}</dd></div>)}
          </dl>
        )}
      />
      {result?.totals && <Totals totals={result.totals} heads={heads} text={text} />}
    </div>
  );
}
