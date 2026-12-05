import type { PaymentDto, ProjectPaymentsPageDto } from '@arweqah-platform/shared';
import { Eye, LayoutGrid, PenLine, Plus, Table2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { useListPage } from '@/shared/lib/use-list-page';
import { useViewMode } from '@/shared/lib/use-view-mode';
import { Alert, Badge, Button, DataTable, DetailsDialog, ListToolbar, RowAction, SectionCard, ViewSwitch, type FilterField } from '@/shared/ui';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { usePaymentColumns } from './payments-columns';
import { PaymentsForecast } from './payments-forecast';
import { PaymentsFormDialog } from './payments-form-dialog';
import { filterPayments } from './payments-list-model';

type Mode = 'table' | 'cards';

function Details({ payment, onClose }: { payment: PaymentDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <DetailsDialog
      title={payment.name}
      onClose={onClose}
      rows={[
        [t('payments.pay.percent'), <span dir="ltr">{formatNumber(payment.percent)}%</span>],
        [t('payments.pay.amount'), payment.amount === null ? '—' : <span dir="ltr">{formatNumber(payment.amount)}</span>],
        [t('payments.pay.due'), payment.dueOn ? <span dir="ltr">{formatDate(payment.dueOn)}</span> : null],
        [t('payments.pay.deliverables'), payment.deliverables.length ? payment.deliverables.map((d) => `${d.code} ${d.name}`).join(', ') : null],
        [t('payments.pay.status'), <Badge tone={payment.late ? 'danger' : 'success'}>{t(payment.late ? 'payments.pay.late' : 'payments.pay.onTime')}</Badge>],
      ]}
    />
  );
}

function EditButton({ page, onOpen }: { page: ProjectPaymentsPageDto; onOpen: () => void }) {
  const { t } = useTranslation('projects');
  const has = page.payments.length > 0;
  return <Button size="sm" data-tour="project-payments-edit" onClick={onOpen}>{has ? <PenLine className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}{t(has ? 'payments.pay.edit' : 'payments.pay.add2')}</Button>;
}

function TotalWarning({ page }: { page: ProjectPaymentsPageDto }) {
  const { t } = useTranslation('projects');
  if (page.payments.length === 0 || page.totalPercent === 100) return null;
  return <div className="sm:col-span-2"><Alert tone="info">{t('payments.pay.totalWarn', { n: formatNumber(page.totalPercent) })}</Alert></div>;
}

/** The «Payments» sub-tab: the payments table (search, status filter, table or cards, export), the warning when the shares do not make 100 %, and the collection forecast by month. */
export function PaymentsList({ projectId, page }: { projectId: string; page: ProjectPaymentsPageDto }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const list = useListPage('project-payments');
  const [mode, setMode] = useViewMode<Mode>('project-payments-mode', { modes: ['table', 'cards'], phoneDefault: 'cards' });
  const [open, setOpen] = useState<{ kind: 'view'; id: string } | { kind: 'edit' } | null>(null);
  const { columns, exportColumns } = usePaymentColumns();
  const rows = filterPayments(page.payments, { q: list.term, ...list.filters.values });
  const fields: FilterField[] = [{ id: 'status', label: t('payments.pay.status'), type: 'select', options: [{ value: 'late', label: t('payments.pay.late') }, { value: 'ontime', label: t('payments.pay.onTime') }] }];
  const views = [{ id: 'table' as const, label: t('requests.views.table'), icon: Table2 }, { id: 'cards' as const, label: t('requests.views.cards'), icon: LayoutGrid }];
  const toolbar = <ListToolbar {...list.toolbar({ label: t('payments.pay.searchLabel'), placeholder: t('payments.pay.searchPlaceholder') }, fields, false)} actions={<><ViewSwitch value={mode} onChange={setMode} choices={views} /><ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.payExport }} exporting={{ columns: exportColumns, filename: 'project-payments', pageRows: rows, total: rows.length, loadAll: async () => rows }} /></>} />;
  const viewed = open?.kind === 'view' ? page.payments.find((p) => p.id === open.id) : undefined;
  return (
    <div className="flex flex-col gap-4">
      {!page.hasContract && <Alert tone="warning">{t('payments.pay.noContract')}</Alert>}
      <SectionCard id="project-payments-list" title={t('payments.pay.section')} action={can(PROJECT_KEYS.paysEdit) ? <EditButton page={page} onOpen={() => setOpen({ kind: 'edit' })} /> : undefined}>
        <div className="sm:col-span-2">
          <DataTable<PaymentDto> caption={t('payments.pay.section')} view={mode} toolbar={toolbar} rows={rows} empty={t('payments.pay.empty')} rowKey={(p) => p.id} onRowClick={(p) => setOpen({ kind: 'view', id: p.id })} columns={columns} actions={(p) => <RowAction label={t('payments.change.open')} icon={Eye} onClick={() => setOpen({ kind: 'view', id: p.id })} />} />
        </div>
        <TotalWarning page={page} />
      </SectionCard>
      {page.forecast.length > 0 && <PaymentsForecast months={page.forecast} />}
      {open?.kind === 'edit' && <PaymentsFormDialog projectId={projectId} page={page} onClose={() => setOpen(null)} />}
      {viewed && <Details payment={viewed} onClose={() => setOpen(null)} />}
    </div>
  );
}
