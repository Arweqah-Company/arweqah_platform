import { PROJECT_OUR_ROLES, upsertProjectSchema, type PortfolioPersonDto, type ProjectOptionsDto } from '@arweqah-platform/shared';
import { useQueryClient } from '@tanstack/react-query';
import i18n from 'i18next';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { dropdownOf, flagDuplicates, RowChecker, zodMessages, type Choice } from '@/shared/data-exchange/mapping';
import type { ImportColumn, PreparedRow, SheetRow } from '@/shared/data-exchange/types';
import { useAllProjectPeople, useProjectOptions } from './api';

const CONTRACT_CELLS = ['contractNo', 'signedOn', 'contractValue', 'vatPercent', 'party', 'ourRole'] as const;
const norm = (text: string): string => text.trim().toLowerCase();

/** The two spellings of a translated option, the one in the current language first (it is the one the template's drop-down shows). */
function bothLanguages(key: string): string[] {
  const own = i18n.language.startsWith('ar') ? ['ar', 'en'] : ['en', 'ar'];
  return own.map((lng) => i18n.getFixedT(lng, 'projects')(key));
}

/** Finds the client a cell names (any spelling, any case); a name the system does not know is created once for the whole file. */
function clientResolver(options: ProjectOptionsDto | undefined) {
  const made = new Map<string, Promise<string>>();
  return (name: string): Promise<string> => {
    const known = options?.clients.find((c) => norm(c.name) === norm(name));
    if (known) return Promise.resolve(known.id);
    const key = norm(name);
    if (!made.has(key)) made.set(key, apiClient.post<{ id: string }>('/clients', { name: name.trim(), email: null, phone: null }).then((c) => c.id));
    return made.get(key) as Promise<string>;
  };
}

/** The one person whose name (Arabic or English, as the system spells it) is the cell; none or several is a row error. */
async function managerIdOf(name: string, notFound: string): Promise<string> {
  const people = await apiClient.get<PortfolioPersonDto[]>(`/projects/people?q=${encodeURIComponent(name)}`);
  const same = people.filter((p) => norm(p.nameAr) === norm(name) || norm(p.nameEn) === norm(name));
  if (same.length !== 1) throw new Error(notFound);
  return (same[0] as PortfolioPersonDto).id;
}

/**
 * Import of projects from a file (FR-286): the project's own data and, when any contract cell is filled, its contract (the number and the value are then both required).
 * The portfolio is chosen from the system's list (an unknown one refuses the row); the client likewise, except that a new name creates the client; the manager is found by name.
 */
export function useProjectsImport() {
  const { t } = useTranslation('projects');
  const { t: common } = useTranslation();
  const client = useQueryClient();
  const options = useProjectOptions().data;
  const people = useAllProjectPeople().data;
  const portfolios: Choice[] = (options?.portfolios ?? []).map((p) => ({ id: p.id, labels: [p.nameAr, p.nameEn] }));
  const roles: Choice[] = PROJECT_OUR_ROLES.map((r) => ({ id: r, labels: bothLanguages(`ourRoleOf.${r}`) }));
  const columns: ImportColumn[] = [
    { id: 'name', header: t('name'), required: true },
    { id: 'zohoCode', header: t('code') },
    { id: 'manager', header: t('manager'), options: [...new Set((people ?? []).map((p) => p.nameAr))], hint: t('import.managerHint') },
    { id: 'portfolio', header: t('portfolio'), options: dropdownOf(portfolios) },
    { id: 'client', header: t('client'), options: (options?.clients ?? []).map((c) => c.name), open: true, hint: t('import.clientHint') },
    { id: 'startDate', header: t('start'), format: 'date' },
    { id: 'endDate', header: t('end'), format: 'date' },
    { id: 'contractNo', header: t('contractNo'), hint: t('import.contractHint') },
    { id: 'signedOn', header: t('signedOn'), format: 'date' },
    { id: 'contractValue', header: t('contractValue'), hint: t('import.contractHint') },
    { id: 'vatPercent', header: t('vatPercent'), hint: t('import.vatHint') },
    { id: 'party', header: t('party') },
    { id: 'ourRole', header: t('ourRole'), options: dropdownOf(roles) },
  ];
  const headers = Object.fromEntries(columns.map((c) => [c.id, c.header]));

  const prepare = (rows: SheetRow[]): PreparedRow[] => {
    const resolveClient = clientResolver(options);
    const text = (row: SheetRow, id: string) => row.cells[id]?.trim().toLowerCase() || null;
    const names = flagDuplicates(rows.map((r) => ({ rowNumber: r.rowNumber, value: text(r, 'name') })), headers.name as string, common);
    const codes = flagDuplicates(rows.map((r) => ({ rowNumber: r.rowNumber, value: text(r, 'zohoCode') })), headers.zohoCode as string, common);
    return rows.map((row) => {
      const check = new RowChecker(common, row.cells, headers);
      const name = check.text('name', true);
      const portfolioId = check.choice('portfolio', portfolios);
      const contract = contractOf(check, row, roles, t);
      const parsed = upsertProjectSchema.safeParse({ name, zohoCode: check.text('zohoCode'), startDate: check.date('startDate'), endDate: check.date('endDate'), contract, portfolioId });
      const errors = [...check.errors, ...(check.errors.length || parsed.success ? [] : zodMessages(parsed.error, headers, common)), ...[names, codes].flatMap((m) => m.get(row.rowNumber) ?? [])];
      if (errors.length || !parsed.success) return { rowNumber: row.rowNumber, errors };
      const managerName = check.text('manager');
      const clientName = check.text('client');
      const run = async () => {
        const managerUserId = managerName ? await managerIdOf(managerName, t('import.managerNotFound', { name: managerName })) : null;
        const clientId = clientName ? await resolveClient(clientName) : null;
        await apiClient.post('/projects', { ...parsed.data, managerUserId, clientId });
      };
      return { rowNumber: row.rowNumber, errors, run };
    });
  };

  return { filename: 'projects', columns, prepare, onImported: () => void Promise.all([client.invalidateQueries({ queryKey: ['projects'] }), client.invalidateQueries({ queryKey: ['project-options'] }), client.invalidateQueries({ queryKey: ['clients'] })]) };
}

/** The contract of a row: none when every contract cell is empty; otherwise the number and the value are both required. */
function contractOf(check: RowChecker, row: SheetRow, roles: Choice[], t: (key: string) => string) {
  if (CONTRACT_CELLS.every((id) => (row.cells[id] ?? '') === '')) return null;
  const contractNo = check.text('contractNo');
  const value = check.number('contractValue');
  if (contractNo === null) check.errors.push(t('contractNeedsNumber'));
  if (value === null && (row.cells.contractValue ?? '') === '') check.errors.push(t('contractNeedsValue'));
  return { contractNo, signedOn: check.date('signedOn'), value, vatPercent: check.number('vatPercent') ?? undefined, party: check.text('party'), ourRole: check.choice('ourRole', roles) ?? undefined };
}
