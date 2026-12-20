import { appendPaymentsSchema, type AppendPaymentsResultDto, type ProjectPaymentsPageDto } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { RowChecker, zodMessages } from '@/shared/data-exchange/mapping';
import type { ImportColumn, PreparedRow, SheetRow } from '@/shared/data-exchange/types';
import type { ImportFailure } from '@/shared/data-exchange/use-import-flow';
import { standing } from './payments-list-model';

type Payment = ReturnType<typeof appendPaymentsSchema.parse>['payments'][number];
const norm = (text: string): string => text.trim().toLowerCase();
const rowSchema = appendPaymentsSchema.shape.payments.element;

/** The plan deliverables a cell names by their numbers (`1.1, 2`), separated by commas; an unknown number is a problem of the row. */
function deliverablesOf(cell: string | null, page: ProjectPaymentsPageDto): { ids: string[]; unknown: string[] } {
  const codes = (cell ?? '').split(/[,\u060C;]/).map((c) => c.trim()).filter(Boolean);
  const found = codes.map((code) => ({ code, item: page.deliverables.find((d) => norm(d.code) === norm(code)) }));
  return { ids: found.flatMap((f) => (f.item ? [f.item.id] : [])), unknown: found.filter((f) => !f.item).map((f) => f.code) };
}

interface ReadContext { page: ProjectPaymentsPageDto; headers: Record<string, string>; t: TFunction; common: TFunction }

/** Reads one sheet row: its fields, the deliverable numbers it names and every problem found (no contract included). */
function readRow(check: RowChecker, { page, headers, t, common }: ReadContext) {
  const { ids, unknown } = deliverablesOf(check.text('deliverables'), page);
  if (unknown.length) check.errors.push(t('payments.import.noDeliverable', { codes: unknown.join(', ') }));
  const parsed = rowSchema.safeParse({ name: check.text('name', true) ?? undefined, amount: check.number('amount') ?? undefined, dueOn: check.date('dueOn'), deliverableIds: ids });
  const errors = [...check.errors, ...(check.errors.length || parsed.success ? [] : zodMessages(parsed.error, headers, common))];
  if (!page.hasContract) errors.push(t('payments.pay.needContract'));
  return { parsed, errors };
}

/**
 * Import of payments into one project (FR-286): added after the payments the project has, never replacing or deleting them. A row is refused when the project has no contract, when its
 * deliverable is not in the plan, or when it would take the total past the contract value (the rows before it count). The server decides again on the whole file in one call.
 */
export function usePaymentsImport(projectId: string, page: ProjectPaymentsPageDto) {
  const { t } = useTranslation('projects');
  const { t: common } = useTranslation();
  const client = useQueryClient();
  const payloads = useRef(new Map<number, Payment>());
  const columns: ImportColumn[] = [
    { id: 'name', header: t('payments.pay.name'), required: true },
    { id: 'amount', header: t('payments.pay.amountField'), required: true },
    { id: 'dueOn', header: t('payments.pay.due'), format: 'date' },
    { id: 'deliverables', header: t('payments.pay.deliverables'), options: page.deliverables.map((d) => d.code), open: true, hint: t('payments.import.deliverablesHint') },
  ];
  const headers = Object.fromEntries(columns.map((c) => [c.id, c.header]));

  const prepare = (rows: SheetRow[]): PreparedRow[] => {
    payloads.current.clear();
    let total = page.totalAmount ?? 0;
    return rows.map((row) => {
      const read = readRow(new RowChecker(common, row.cells, headers), { page, headers, t, common });
      const { errors } = read;
      if (!errors.length && read.parsed.success) {
        if (standing(total + read.parsed.data.amount, page.contractValue ?? 0).state === 'over') errors.push(t('payments.import.refused.exceeds_contract'));
        else { total += read.parsed.data.amount; payloads.current.set(row.rowNumber, read.parsed.data); }
      }
      return { rowNumber: row.rowNumber, errors, run: errors.length ? undefined : async () => undefined };
    });
  };

  /** One call for the whole file, in order; the answer names the rows the server refused. */
  const commit = async (rows: PreparedRow[]): Promise<ImportFailure[]> => {
    const sent = rows.flatMap((r) => (payloads.current.has(r.rowNumber) ? [{ rowNumber: r.rowNumber, payload: payloads.current.get(r.rowNumber) as Payment }] : []));
    const result = await apiClient.post<AppendPaymentsResultDto>(`/projects/${projectId}/payments/import`, { payments: sent.map((s) => s.payload) });
    return result.refused.map(({ index, reason }) => ({ rowNumber: (sent[index] as { rowNumber: number }).rowNumber, message: t(`payments.import.refused.${reason}`) }));
  };

  return { filename: 'project-payments', columns, prepare, commit, onImported: () => void Promise.all([client.invalidateQueries({ queryKey: ['projects', 'payments', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]) };
}
