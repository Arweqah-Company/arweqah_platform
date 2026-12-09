import type { ProjectActivityDto } from '@arweqah-platform/shared';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatDateTime } from '@/shared/lib/format-date';
import { matchesText } from '@/shared/lib/text-match';
import { DataTable, ListToolbar, type Column } from '@/shared/ui';
import { useProjectActivity } from '../../api';
import { useProjectKeys } from '../project-access';
import { useTableView } from '../use-table-view';
import { PROJECT_KEYS } from '../project-keys';
import { useBillingText } from '../payments/path/billing-text';
import { useStageNames } from '../stages/stage-names';

/** The names a payment-path line shows: the step by its id, the stage a payment was moved to. */
function paymentParams(a: ProjectActivityDto, billing: ReturnType<typeof useBillingText>): Record<string, string> {
  const out: Record<string, string> = {};
  if (a.action.startsWith('payment_step') && a.params.step) out.step = billing.step(a.params.step).name;
  if (a.action === 'payment_stage_set' && a.params.to) out.to = a.params.to === 'done' ? '✓' : billing.stage(a.params.to as 'deliv').name;
  return out;
}

/** The sentence of one log line in the language of the screen: the stage number of a move is turned into the stage's name; an unknown code (a later release's) falls back to the code itself. */
export function useActivityText() {
  const { t } = useTranslation('projects');
  const stage = useStageNames();
  const billing = useBillingText();
  return (a: ProjectActivityDto) => {
    const key = a.action === 'stage_moved' && Number(a.params.skipped) > 0 ? 'stage_moved_skipped' : a.action;
    return t(`log.event.${key}`, { ...a.params, ...(a.params.stage !== undefined && { stage: stage(Number(a.params.stage)) }), ...paymentParams(a, billing), defaultValue: a.action });
  };
}

/** Settings → «Project log»: who, what happened and when, newest first, with search and export. */
export function LogTab({ projectId }: { projectId: string }) {
  const { t, i18n } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const tableView = useTableView();
  const log = useProjectActivity(projectId, true);
  const text = useActivityText();
  const [term, setTerm] = useState('');
  const who = (a: ProjectActivityDto) => (i18n.language === 'ar' ? a.actorNameAr : a.actorNameEn) || a.actorNameAr || '—';
  const rows = useMemo(() => (log.data ?? []).filter((a) => matchesText([who(a), text(a)], term)), [log.data, term]); // eslint-disable-line react-hooks/exhaustive-deps
  const columns: Column<ProjectActivityDto>[] = [
    { id: 'who', header: t('log.who'), cell: (a) => who(a) },
    { id: 'what', header: t('log.what'), cell: (a) => text(a) },
    { id: 'when', header: t('log.when'), cell: (a) => <span dir="ltr" className="text-sm">{formatDateTime(a.at)}</span> },
  ];
  const exportColumns: ExportColumn<ProjectActivityDto>[] = columns.map((c) => ({ id: c.id ?? '', header: c.header, value: (a) => (c.id === 'who' ? who(a) : c.id === 'what' ? text(a) : formatDateTime(a.at)) }));
  return (
    <section aria-label={t('settings.tab.log')} className="flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
      <h2 className="text-lg font-bold">{t('settings.tab.log')}</h2>
      <DataTable<ProjectActivityDto>
        caption={t('settings.tab.log')}
        view={tableView}
        toolbar={<ListToolbar search={{ value: term, onChange: setTerm, label: t('log.searchLabel'), placeholder: t('log.searchPlaceholder') }} actions={<ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.logExport }} exporting={{ columns: exportColumns, filename: 'project-log', pageRows: rows, total: rows.length, loadAll: async () => rows }} />} />}
        rows={rows}
        isLoading={log.isPending}
        error={log.error}
        empty={t('log.empty')}
        rowKey={(a) => a.id}
        columns={columns}
      />
    </section>
  );
}
