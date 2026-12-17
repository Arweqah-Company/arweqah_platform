import type { PaymentDto, ProjectPaymentsPageDto } from '@arweqah-platform/shared';
import { Eye, GitBranch, LayoutGrid, PenLine, Plus, Printer, Table2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { useListPage } from '@/shared/lib/use-list-page';
import { useViewMode } from '@/shared/lib/use-view-mode';
import { Alert, Badge, Button, DataTable, DetailsDialog, ListToolbar, RowAction, ViewSwitch, type FilterField } from '@/shared/ui';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { usePaymentColumns } from './payments-columns';
import { PaymentsForecast } from './payments-forecast';
import { PaymentPathDialog } from './path/payment-path-dialog';
import { PrintDialog } from './path/print-dialog';
import { PaymentsFormDialog } from './payments-form-dialog';
import { filterPayments, standing } from './payments-list-model';
import { usePaymentsImport } from './payments-import';

type Mode = 'table' | 'cards';

function Details({ payment, onClose }: { payment: PaymentDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <DetailsDialog
      title={payment.name}
      onClose={onClose}
      rows={[
        [t('payments.pay.amount'), payment.amount === null ? '—' : <span dir="ltr">{formatNumber(payment.amount)}</span>],
        [t('payments.pay.shareOf'), <span dir="ltr">{formatNumber(payment.percent)}%</span>],
        [t('payments.pay.due'), payment.dueOn ? <span dir="ltr">{formatDate(payment.dueOn)}</span> : null],
        [t('payments.pay.deliverables'), payment.deliverables.length ? payment.deliverables.map((d) => `${d.code} ${d.name}`).join(', ') : null],
        [t('payments.pay.status'), <Badge tone={payment.late ? 'danger' : 'success'}>{t(payment.late ? 'payments.pay.late' : 'payments.pay.onTime')}</Badge>],
      ]}
    />
  );
}

type Open = { kind: 'view'; id: string } | { kind: 'edit' } | { kind: 'path'; id: string } | { kind: 'print'; id: string } | null;

function PaymentRowActions({ payment, projectId, setOpen }: { payment: PaymentDto; projectId: string; setOpen: (o: Open) => void }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const printable = can(PROJECT_KEYS.payPrintDraft) || can(PROJECT_KEYS.payPrintInvoice);
  return (
    <>
      {can(PROJECT_KEYS.payPathView) && <RowAction label={t('payments.path.open')} icon={GitBranch} onClick={() => setOpen({ kind: 'path', id: payment.id })} />}
      {printable && <RowAction label={t('payments.path.printRow')} icon={Printer} onClick={() => setOpen({ kind: 'print', id: payment.id })} />}
      <RowAction label={t('payments.change.open')} icon={Eye} onClick={() => setOpen({ kind: 'view', id: payment.id })} />
    </>
  );
}

function EditButton({ page, onOpen }: { page: ProjectPaymentsPageDto; onOpen: () => void }) {
  const { t } = useTranslation('projects');
  const has = page.payments.length > 0;
  return <Button size="sm" data-tour="project-payments-edit" onClick={onOpen}>{has ? <PenLine className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}{t(has ? 'payments.pay.edit' : 'payments.pay.add2')}</Button>;
}

function TotalWarning({ page }: { page: ProjectPaymentsPageDto }) {
  const { t } = useTranslation('projects');
  if (page.payments.length === 0 || page.totalAmount === null || page.contractValue === null) return null;
  const { state, gap } = standing(page.totalAmount, page.contractValue);
  if (state === 'complete') return null;
  return <div><Alert tone="warning">{t(`payments.pay.totalOff.${state}`, { n: formatNumber(gap), total: formatNumber(page.totalAmount), value: formatNumber(page.contractValue) })}</Alert></div>;
}

const printKeys = (can: (key: string) => boolean) => ({ canDraft: can(PROJECT_KEYS.payPrintDraft), canInvoice: can(PROJECT_KEYS.payPrintInvoice) });

function RecordWindow({ kind, payment, projectId, onClose }: { kind: 'view' | 'path' | 'print'; payment: PaymentDto; projectId: string; onClose: () => void }) {
  const { can } = useProjectKeys(projectId);
  if (kind === 'path') return <PaymentPathDialog projectId={projectId} paymentId={payment.id} name={payment.name} onClose={onClose} />;
  if (kind === 'print') return <PrintDialog projectId={projectId} paymentId={payment.id} {...printKeys(can)} initial={can(PROJECT_KEYS.payPrintInvoice) ? 'invoice' : 'draft'} onClose={onClose} />;
  return <Details payment={payment} onClose={onClose} />;
}

function PaymentWindows({ projectId, page, open, onClose }: { projectId: string; page: ProjectPaymentsPageDto; open: Open; onClose: () => void }) {
  if (open?.kind === 'edit') return <PaymentsFormDialog projectId={projectId} page={page} onClose={onClose} />;
  const found = open ? page.payments.find((p) => p.id === open.id) : undefined;
  return open && found ? <RecordWindow kind={open.kind} payment={found} projectId={projectId} onClose={onClose} /> : null;
}

/** The «Payments» sub-tab: the payments table (search, status filter, table or cards, export), the warning when the shares do not make 100 %, and the collection forecast by month. */
export function PaymentsList({ projectId, page }: { projectId: string; page: ProjectPaymentsPageDto }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const list = useListPage('project-payments');
  const [mode, setMode] = useViewMode<Mode>('project-payments-mode', { modes: ['table', 'cards'], phoneDefault: 'cards' });
  const [open, setOpen] = useState<Open>(null);
  const { columns, exportColumns } = usePaymentColumns((p) => setOpen({ kind: 'path', id: p.id }));
  const rows = filterPayments(page.payments, { q: list.term, ...list.filters.values });
  const fields: FilterField[] = [{ id: 'status', label: t('payments.pay.status'), type: 'select', options: [{ value: 'late', label: t('payments.pay.late') }, { value: 'ontime', label: t('payments.pay.onTime') }] }];
  const views = [{ id: 'table' as const, label: t('requests.views.table'), icon: Table2 }, { id: 'cards' as const, label: t('requests.views.cards'), icon: LayoutGrid }];
  const importing = usePaymentsImport(projectId, page);
  const editButton = can(PROJECT_KEYS.paysEdit) ? <EditButton page={page} onOpen={() => setOpen({ kind: 'edit' })} /> : undefined;
  const toolbar = <ListToolbar {...list.toolbar({ label: t('payments.pay.searchLabel'), placeholder: t('payments.pay.searchPlaceholder') }, fields, false)} actions={<><ViewSwitch value={mode} onChange={setMode} choices={views} /><ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.payExport, import: PROJECT_KEYS.payImportPays }} importing={importing} exporting={{ columns: exportColumns, filename: 'project-payments', pageRows: rows, total: rows.length, loadAll: async () => rows }} />{editButton}</>} />;
  return (
    <div className="flex flex-col gap-4">
      {!page.hasContract && <Alert tone="warning">{t('payments.pay.noContract')}</Alert>}
      {page.contractValue !== null && <p className="text-sm text-muted">{t('payments.path.summary', { value: formatNumber(page.contractValue), collected: formatNumber(page.collected ?? 0) })}</p>}
      <div className="flex flex-col gap-3">
        <DataTable<PaymentDto> caption={t('payments.pay.section')} title={t('payments.pay.section')} view={mode} toolbar={toolbar} rows={rows} empty={t('payments.pay.empty')} rowKey={(p) => p.id} onRowClick={(p) => setOpen({ kind: 'view', id: p.id })} columns={columns} actions={(p) => <PaymentRowActions payment={p} projectId={projectId} setOpen={setOpen} />} />
        <TotalWarning page={page} />
      </div>
      {page.forecast.length > 0 && <PaymentsForecast months={page.forecast} />}
      <PaymentWindows projectId={projectId} page={page} open={open} onClose={() => setOpen(null)} />
    </div>
  );
}
