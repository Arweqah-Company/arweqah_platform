import { REPORT_STATUSES, REPORT_STATES, type ReportRowDto } from '@arweqah-platform/shared';
import { Plus, Settings } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate } from '@/shared/lib/format-date';
import { useListPage } from '@/shared/lib/use-list-page';
import { Badge, Button, ConfirmDialog, DataTable, ListToolbar, SegmentedControl, type FilterField } from '@/shared/ui';
import { useCreateReport, useDeleteReport, useReport, useReports } from '../../reports-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { ReportBuilder } from './builder/report-builder';
import { DetailReports } from './detail-reports';
import { ReportCard } from './report-card';
import { useReportColumns } from './report-columns';
import { ReportEditorDialog } from './report-editor-dialog';
import { ReportSettingsDialog } from './report-settings-dialog';
import { ReportViewDialog } from './report-view-dialog';

type Window = { kind: 'view'; id: string } | { kind: 'edit'; id: string } | { kind: 'delete'; row: ReportRowDto } | { kind: 'settings' };

function useReportFilters(): FilterField[] {
  const { t } = useTranslation('projects');
  const yesNo = [{ value: 'yes', label: t('reports.yes') }, { value: 'no', label: t('reports.no') }];
  return [
    { id: 'state', label: t('reports.stateColumn'), type: 'select', options: REPORT_STATES.map((s) => ({ value: s, label: t(`reports.state.${s}`) })) },
    { id: 'status', label: t('reports.declared'), type: 'select', options: REPORT_STATUSES.map((s) => ({ value: s, label: t(`reports.status.${s}`) })) },
    { id: 'shared', label: t('reports.sharedBadge'), type: 'select', options: yesNo },
  ];
}

const matches = (r: ReportRowDto, term: string, f: Record<string, string>): boolean =>
  (!term || `${r.number} ${r.summary} ${r.periodFrom} ${r.periodTo}`.toLowerCase().includes(term.toLowerCase())) && (!f.state || r.state === f.state) && (!f.status || r.declaredStatus === f.status) && (!f.shared || r.sharedWithOwner === (f.shared === 'yes'));

function EditReport({ projectId, id, onClose }: { projectId: string; id: string; onClose: () => void }) {
  const { can } = useProjectKeys(projectId);
  const report = useReport(projectId, id, 'internal');
  return report.data ? <ReportEditorDialog projectId={projectId} report={report.data} canStatus={can(PROJECT_KEYS.reportStatus)} canShare={can(PROJECT_KEYS.reportShare)} onClose={onClose} /> : null;
}

function DeleteReport({ projectId, row, onClose }: { projectId: string; row: ReportRowDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const remove = useDeleteReport(projectId);
  const drop = async () => {
    try {
      await remove.mutateAsync(row.id);
      toast.success(t('reports.deleted'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return <ConfirmDialog open onOpenChange={(o) => !o && onClose()} tone="danger" title={t('reports.confirmDelete', { n: row.number })} confirmLabel={tc('actions.delete')} onConfirm={drop} />;
}

function Windows({ projectId, open, setOpen }: { projectId: string; open: Window | null; setOpen: (w: Window | null) => void }) {
  const close = () => setOpen(null);
  if (!open) return null;
  if (open.kind === 'settings') return <ReportSettingsDialog projectId={projectId} onClose={close} />;
  if (open.kind === 'edit') return <EditReport projectId={projectId} id={open.id} onClose={close} />;
  if (open.kind === 'delete') return <DeleteReport projectId={projectId} row={open.row} onClose={close} />;
  return <ReportViewDialog projectId={projectId} id={open.id} onEdit={(r) => setOpen({ kind: 'edit', id: r.id })} onClose={close} />;
}

/** «New status report»: starts the next numbered draft for the period after the last one, then opens it to edit. */
function useStartReport(projectId: string, next: { periodFrom: string } | undefined, open: (w: Window) => void) {
  const { t: tc } = useTranslation();
  const create = useCreateReport(projectId);
  return async () => {
    try {
      const from = next?.periodFrom ?? formatDate(new Date());
      const made = await create.mutateAsync({ periodFrom: from, periodTo: from });
      open({ kind: 'edit', id: made.id });
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
}

/** The numbered status reports (draft, then issued) with search, filters, table or cards, export, the report settings and the add, edit, delete of drafts by their keys. */
function StatusReports({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const [open, setOpen] = useState<Window | null>(null);
  const list = useListPage('project-reports');
  const data = useReports(projectId);
  const filters = useReportFilters();
  const start = useStartReport(projectId, data.data?.next, setOpen);
  const all = data.data?.rows ?? [];
  const rows = all.filter((r) => matches(r, list.term, list.filters.values as Record<string, string>));
  const { columns, exportColumns } = useReportColumns({ can, onEdit: (r) => setOpen({ kind: 'edit', id: r.id }), onDelete: (row) => setOpen({ kind: 'delete', row }) });
  const actions = (
    <>
      <ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.reportExport }} exporting={{ columns: exportColumns, filename: 'reports', pageRows: rows, total: rows.length, loadAll: async () => rows }} />
      {can(PROJECT_KEYS.reportSettings) && <Button variant="secondary" onClick={() => setOpen({ kind: 'settings' })}><Settings className="size-4" aria-hidden />{t('reports.settings')}</Button>}
      {can(PROJECT_KEYS.reportCreate) && <Button data-tour="project-reports-new" onClick={start}><Plus className="size-4" aria-hidden />{t('reports.new')}</Button>}
    </>
  );
  return (
    <section aria-label={t('shell.tab.reports')} className="flex flex-col gap-4" data-tour="project-reports">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t('reports.description')}</p>
        <Badge tone="neutral">{t('reports.count', { n: rows.length })}</Badge>
      </div>
      <DataTable<ReportRowDto>
        caption={t('shell.tab.reports')}
        view={list.view}
        toolbar={<ListToolbar {...list.toolbar({ label: t('reports.searchLabel'), placeholder: t('reports.searchPlaceholder') }, filters)} actions={actions} />}
        rows={data.isPending ? undefined : rows}
        empty={list.narrowed ? t('reports.emptySearch') : t('reports.empty')}
        isLoading={data.isPending}
        error={data.error}
        rowKey={(r) => r.id}
        onRowClick={(r) => setOpen({ kind: 'view', id: r.id })}
        columns={columns}
        renderCard={(r) => <ReportCard row={r} />}
      />
      <Windows projectId={projectId} open={open} setOpen={setOpen} />
    </section>
  );
}

type Part = 'status' | 'detail' | 'custom';

/** The «Reports» tab: the numbered status reports, the detailed reports (live tables of the plan, risks, payments and costs) and the custom report a person designs. */
export function ReportsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const [part, setPart] = useState<Part>('status');
  const choices: { id: Part; label: string }[] = [{ id: 'status', label: t('reports.parts.status') }, { id: 'detail', label: t('reports.parts.detail') }, ...(can(PROJECT_KEYS.reportBuilder) ? [{ id: 'custom' as const, label: t('reports.parts.custom') }] : [])];
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl label={t('reports.parts.label')} value={part} onChange={setPart} choices={choices} />
      {part === 'status' && <StatusReports projectId={projectId} />}
      {part === 'detail' && <DetailReports projectId={projectId} />}
      {part === 'custom' && <ReportBuilder projectId={projectId} />}
    </div>
  );
}
