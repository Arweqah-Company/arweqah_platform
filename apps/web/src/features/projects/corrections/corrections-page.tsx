import { CorePermission, type ValueChangeDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { useListPage } from '@/shared/lib/use-list-page';
import { DataTable, DetailsDialog, ListToolbar, PageHeader } from '@/shared/ui';
import { useCorrections } from './corrections-api';
import { Figure, narrowCorrections, useCorrectionColumns, useCorrectionFields, useCorrectionName } from './corrections-model';

function CorrectionCard({ row, by }: { row: ValueChangeDto; by: string }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-1 text-sm">
      <b>{row.projectName}</b>
      <span className="text-muted">{t(`valueKind.${row.kind}`)}{row.recordName ? ` · ${row.recordName}` : ''}</span>
      <span><Figure value={row.before} /> → <Figure value={row.after} /></span>
      <span className="text-xs text-muted">{by}</span>
    </div>
  );
}

/** The entry corrections of agreed values, for operations management: read only (FR-275). A click on a row opens its details. */
export function CorrectionsPage() {
  const { t } = useTranslation('projects');
  const corrections = useCorrections();
  const list = useListPage('project-corrections', undefined, 'table');
  const by = useCorrectionName();
  const fields = useCorrectionFields(corrections.data);
  const { columns, exportColumns } = useCorrectionColumns();
  const [open, setOpen] = useState<ValueChangeDto | null>(null);
  const rows = narrowCorrections(corrections.data, list.term, { projectId: list.filters.values.projectId, kind: list.filters.values.kind }, by);
  return (
    <>
      <PageHeader title={t('corrections.title')} description={t('corrections.description')} />
      <DataTable<ValueChangeDto>
        listKey="project-corrections"
        caption={t('corrections.title')}
        view={list.view}
        renderCard={(r) => <CorrectionCard row={r} by={by(r)} />}
        toolbar={<ListToolbar listKey="project-corrections" {...list.toolbar({ label: t('corrections.searchLabel'), placeholder: t('corrections.searchPlaceholder') }, fields)} actions={<ExchangeButtons permissions={{ export: CorePermission.ProjectsCorrectionsExport }} exporting={{ columns: exportColumns, filename: 'project-corrections', pageRows: rows ?? [], total: rows?.length ?? 0, loadAll: async () => rows ?? [] }} />} />}
        rows={rows}
        isLoading={corrections.isPending}
        error={corrections.error}
        rowKey={(r) => r.id}
        onRowClick={setOpen}
        columns={columns}
      />
      {open && <DetailsDialog title={`${open.projectName} · ${t(`valueKind.${open.kind}`)}`} onClose={() => setOpen(null)} rows={detailRows(open, t, by(open))} />}
    </>
  );
}

function detailRows(r: ValueChangeDto, t: ReturnType<typeof useTranslation<'projects'>>['t'], by: string): [string, React.ReactNode][] {
  return [
    [t('corrections.record'), r.recordName],
    [t('corrections.before'), <Figure key="b" value={r.before} />],
    [t('corrections.after'), <Figure key="a" value={r.after} />],
    [t('corrections.reason'), t(r.reason === 'entry_correction' ? 'valueReason.correction' : 'corrections.changeItem', { seq: r.changeSeq ?? '', title: r.itemTitle ?? '' })],
    [t('corrections.note'), r.note],
    [t('corrections.by'), by],
  ];
}
