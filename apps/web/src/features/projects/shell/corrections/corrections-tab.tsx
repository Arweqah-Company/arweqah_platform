import type { ValueChangeDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { useListPage } from '@/shared/lib/use-list-page';
import { DataTable, DetailsDialog, ListToolbar } from '@/shared/ui';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { useCorrections } from './corrections-api';
import { Figure, narrowCorrections, useCorrectionColumns, useCorrectionFields, useCorrectionName } from './corrections-model';

function CorrectionCard({ row, by }: { row: ValueChangeDto; by: string }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-1 text-sm">
      <b>{t(`valueKind.${row.kind}`)}</b>
      {row.recordName && <span className="text-muted">{row.recordName}</span>}
      <span><Figure value={row.before} /> → <Figure value={row.after} /></span>
      <span className="text-xs text-muted">{by}</span>
    </div>
  );
}

/** Settings → «Agreed-values changes log»: this project's entry corrections of agreed values, read only (FR-275, FR-283). A click on a row opens its details. */
export function CorrectionsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const corrections = useCorrections(projectId);
  const list = useListPage('project-corrections', undefined, 'table');
  const by = useCorrectionName();
  const fields = useCorrectionFields();
  const { columns, exportColumns } = useCorrectionColumns();
  const [open, setOpen] = useState<ValueChangeDto | null>(null);
  const rows = narrowCorrections(corrections.data, list.term, { kind: list.filters.values.kind }, by);
  return (
    <section aria-label={t('corrections.title')} className="flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
      <h2 className="text-lg font-bold">{t('corrections.title')}</h2>
      <p className="text-sm text-muted">{t('corrections.description')}</p>
      <DataTable<ValueChangeDto>
        listKey="project-corrections"
        caption={t('corrections.title')}
        view={list.view}
        renderCard={(r) => <CorrectionCard row={r} by={by(r)} />}
        toolbar={<ListToolbar listKey="project-corrections" {...list.toolbar({ label: t('corrections.searchLabel'), placeholder: t('corrections.searchPlaceholder') }, fields)} actions={<ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.correctionsExport }} exporting={{ columns: exportColumns, filename: 'project-corrections', pageRows: rows ?? [], total: rows?.length ?? 0, loadAll: async () => rows ?? [] }} />} />}
        rows={rows}
        isLoading={corrections.isPending}
        error={corrections.error}
        rowKey={(r) => r.id}
        onRowClick={setOpen}
        columns={columns}
      />
      {open && <DetailsDialog title={t(`valueKind.${open.kind}`)} onClose={() => setOpen(null)} rows={detailRows(open, t, by(open))} />}
    </section>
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
