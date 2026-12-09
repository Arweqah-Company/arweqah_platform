import type { PortfolioDto, PortfolioManagerDto, PortfolioManagerRole } from '@arweqah-platform/shared';
import i18next from 'i18next';
import { useTranslation } from 'react-i18next';
import { usePermissions } from '@/core/permissions/can';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatNumber } from '@/shared/lib/format-number';
import { matchesText } from '@/shared/lib/text-match';
import { type Column, type FilterField } from '@/shared/ui';
import { CorePermission } from '@arweqah-platform/shared';

/** The portfolio's name in the language of the screen. */
export function usePortfolioName(): (p: PortfolioDto) => string {
  const { i18n } = useTranslation();
  return (p) => (i18n.language === 'ar' ? p.nameAr : p.nameEn) || p.nameAr;
}

/** What sits between names in a list of names (the Arabic comma on an Arabic screen). */
export const listSeparator = () => i18next.t('listSeparator', { ns: 'portfolios' });

export const managersOf = (p: PortfolioDto, role: PortfolioManagerRole): PortfolioManagerDto[] => p.managers.filter((m) => m.role === role);
const names = (list: PortfolioManagerDto[]) => list.map((m) => m.name).join(listSeparator()) || '—';
const managerKey = (m: PortfolioManagerDto) => m.userId ?? m.employeeId ?? m.name;

/** The filter of the list: the portfolio head (every person who manages one). */
export function usePortfolioFilterFields(rows: PortfolioDto[] | undefined): FilterField[] {
  const { t } = useTranslation('portfolios');
  const heads = new Map((rows ?? []).flatMap((p) => managersOf(p, 'manager')).map((m) => [managerKey(m), m.name] as const));
  return [{ id: 'headId', label: t('head'), type: 'select', options: [...heads].map(([value, label]) => ({ value, label })) }];
}

/** The search (portfolio, heads, operations managers) and the head filter applied to the portfolios the API returned. */
export function narrowPortfolios(rows: PortfolioDto[] | undefined, term: string, filters: { headId?: string }, name: (p: PortfolioDto) => string): PortfolioDto[] | undefined {
  return rows?.filter((p) => matchesText([name(p), names(managersOf(p, 'manager')), names(managersOf(p, 'operations'))], term) && (!filters.headId || managersOf(p, 'manager').some((m) => managerKey(m) === filters.headId)));
}

export function usePortfolioColumns(): { columns: Column<PortfolioDto>[]; exportColumns: ExportColumn<PortfolioDto>[] } {
  const { t } = useTranslation('portfolios');
  const name = usePortfolioName();
  const { can } = usePermissions();
  const num = (read: (p: PortfolioDto) => number, suffix = '') => (p: PortfolioDto) => (can(CorePermission.PortfoliosStats) ? `${formatNumber(read(p))}${suffix}` : '—');
  return {
    columns: [
      { id: 'name', header: t('name'), cell: (p) => <span className="font-medium">{name(p)}</span> },
      { id: 'head', header: t('head'), cell: (p) => <span className="text-muted">{names(managersOf(p, 'manager'))}</span> },
      { id: 'operations', header: t('operations'), cell: (p) => <span className="text-muted">{names(managersOf(p, 'operations'))}</span> },
      { id: 'projects', header: t('projects'), cell: (p) => <span dir="ltr">{num((x) => x.stats.projects)(p)}</span> },
      { id: 'progress', header: t('avgProgress'), cell: (p) => <span dir="ltr">{num((x) => x.stats.avgProgress, '%')(p)}</span> },
      { id: 'contracts', header: t('contracts'), cell: (p) => <span dir="ltr">{num((x) => x.stats.contractValue)(p)}</span> },
      { id: 'spent', header: t('spent'), cell: (p) => <span dir="ltr">{num((x) => x.stats.spent)(p)}</span> },
    ],
    exportColumns: [
      { id: 'name', header: t('name'), value: name },
      { id: 'head', header: t('head'), value: (p) => names(managersOf(p, 'manager')) },
      { id: 'operations', header: t('operations'), value: (p) => names(managersOf(p, 'operations')) },
      { id: 'projects', header: t('projects'), value: num((x) => x.stats.projects) },
      { id: 'progress', header: t('avgProgress'), value: num((x) => x.stats.avgProgress, '%') },
      { id: 'contracts', header: t('contracts'), value: num((x) => x.stats.contractValue) },
      { id: 'spent', header: t('spent'), value: num((x) => x.stats.spent) },
    ],
  };
}
