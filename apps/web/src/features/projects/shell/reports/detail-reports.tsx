import { DETAIL_REPORT_TYPES, type DetailedReportDto, type DetailReportType } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatNumber } from '@/shared/lib/format-number';
import { useListPage } from '@/shared/lib/use-list-page';
import { DataTable, ListToolbar, SegmentedControl, type Column, type FilterField } from '@/shared/ui';
import { useDetailReport } from '../../reports-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { DETAIL_FILTER_COLUMNS, detailText, narrowDetail } from './detail-model';
import { PrintButtons } from './print-buttons';
import { printTable } from './reports-model';

type Row = DetailedReportDto['rows'][number];

function useDetailWords() {
  const { t } = useTranslation('projects');
  return (column: string, value: string) => t(`reports.detail.value.${column}.${value}`, { defaultValue: value });
}

function useDetailFilters(report: DetailedReportDto | undefined): FilterField[] {
  const { t } = useTranslation('projects');
  const word = useDetailWords();
  if (!report) return [];
  return DETAIL_FILTER_COLUMNS.filter((c) => report.columns.includes(c)).map((c) => ({ id: c, label: t(`reports.detail.col.${c}`), type: 'select', options: [...new Set(report.rows.map((r) => String(r[c])))].map((v) => ({ value: v, label: word(c, v) })) }));
}

function DetailCard({ row, report, text }: { row: Row; report: DetailedReportDto; text: (column: string, row: Row) => string }) {
  const { t } = useTranslation('projects');
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 p-4 text-sm">
      {report.columns.map((c) => (
        <div key={c} className="min-w-0"><dt className="text-xs text-muted">{t(`reports.detail.col.${c}`)}</dt><dd className="truncate font-medium">{text(c, row)}</dd></div>
      ))}
    </dl>
  );
}

/** The columns of a detailed report for the table and for the file: the same heads and the same text of each cell. */
function useDetailColumns(report: DetailedReportDto | undefined) {
  const { t } = useTranslation('projects');
  const word = useDetailWords();
  const text = (column: string, row: Row) => detailText(column, row[column] ?? null, word);
  const columns: Column<Row>[] = (report?.columns ?? []).map((c) => ({ id: c, header: t(`reports.detail.col.${c}`), cell: (row) => text(c, row) }));
  const exportColumns: ExportColumn<Row>[] = (report?.columns ?? []).map((c) => ({ id: c, header: t(`reports.detail.col.${c}`), value: (row) => text(c, row) }));
  return { text, columns, exportColumns };
}

/** The table on screen as the print route takes it: its totals line holds the sums, in the columns that have one. */
function detailSheet({ title, totalsLabel, report, columns, rows }: { title: string; totalsLabel: string; report: DetailedReportDto; columns: ExportColumn<Row>[]; rows: Row[] }) {
  const sums = report.totals;
  const cell = (i: number) => {
    const value = sums?.[report.columns[i] as string];
    return typeof value === 'number' ? formatNumber(value) : '';
  };
  return printTable(title, columns, rows, sums ? { label: totalsLabel, cell } : null);
}

/** One detailed report as a live table with search, filters, table or cards, its totals and a file by its key. */
function DetailTable({ projectId, type }: { projectId: string; type: DetailReportType }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const list = useListPage(`project-report-detail-${type}`);
  const data = useDetailReport(projectId, type);
  const filters = useDetailFilters(data.data);
  const report = data.data;
  const rows = report ? narrowDetail(report, list.term, list.filters.values as Record<string, string>) : [];
  const { text, columns, exportColumns } = useDetailColumns(report);
  const totals = report?.totals;
  const sheet = report ? detailSheet({ title: t(`reports.detail.types.${type}`), totalsLabel: t('reports.detail.totals'), report, columns: exportColumns, rows }) : null;
  return (
    <>
      <DataTable<Row>
        caption={t(`reports.detail.types.${type}`)}
        view={list.view}
        toolbar={<ListToolbar {...list.toolbar({ label: t('reports.detail.searchLabel'), placeholder: t('reports.detail.searchPlaceholder') }, filters)} actions={<><PrintButtons projectId={projectId} table={sheet} /><ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.reportExcel }} exporting={{ columns: exportColumns, filename: `report-${type}`, pageRows: rows, total: rows.length, loadAll: async () => rows }} /></>} />}
        rows={data.isPending ? undefined : rows}
        empty={list.narrowed ? t('reports.detail.emptySearch') : t('reports.detail.empty')}
        isLoading={data.isPending}
        error={data.error}
        rowKey={(row) => JSON.stringify(row)}
        columns={columns}
        renderCard={(row) => <DetailCard row={row} report={report as DetailedReportDto} text={text} />}
      />
      {totals && (
        <p className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2 text-sm" aria-label={t('reports.detail.totals')}>
          <b>{t('reports.detail.totals')}</b>
          {Object.entries(totals).filter(([, v]) => typeof v === 'number').map(([c, v]) => <span key={c}>{t(`reports.detail.col.${c}`)}: <b>{formatNumber(Number(v))}</b></span>)}
        </p>
      )}
    </>
  );
}

/** The «detailed reports» of the reports tab: the plan, the risks, the payments and the costs, each a live table. */
export function DetailReports({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const [type, setType] = useState<DetailReportType>('status');
  return (
    <section aria-label={t('reports.detail.title')} className="flex flex-col gap-4" data-tour="project-reports-detail">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl label={t('reports.detail.type')} value={type} onChange={setType} choices={DETAIL_REPORT_TYPES.map((id) => ({ id, label: t(`reports.detail.types.${id}`) }))} />
        <p className="text-sm text-muted">{t(`reports.detail.about.${type}`)}</p>
      </div>
      <DetailTable key={type} projectId={projectId} type={type} />
    </section>
  );
}
