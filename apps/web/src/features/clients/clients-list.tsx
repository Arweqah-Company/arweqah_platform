import { type ClientDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { matchesText } from '@/shared/lib/text-match';
import type { Column, FilterField } from '@/shared/ui';

/** The filters of the clients list: having projects or not. */
export function useClientFilterFields(): FilterField[] {
  const { t } = useTranslation('clients');
  return [{ id: 'hasProjects', label: t('filters.hasProjects'), type: 'select', options: [{ value: 'with', label: t('filters.with') }, { value: 'without', label: t('filters.without') }] }];
}

/** The search (name, e-mail, phone) and the filter applied to the clients the API returned. */
export function narrowClients(clients: ClientDto[] | undefined, term: string, hasProjects: string | undefined): ClientDto[] | undefined {
  return clients?.filter((c) => matchesText([c.name, c.email, c.phone], term) && (!hasProjects || (c.projectsCount > 0) === (hasProjects === 'with')));
}

const ltr = (value: string | null) => (value ? <span dir="ltr">{value}</span> : '—');

export function useClientColumns(): { columns: Column<ClientDto>[]; exportColumns: ExportColumn<ClientDto>[] } {
  const { t } = useTranslation('clients');
  return {
    columns: [
      { id: 'name', header: t('name'), cell: (c) => <span className="font-medium">{c.name}</span> },
      { id: 'email', header: t('email'), cell: (c) => ltr(c.email) },
      { id: 'phone', header: t('phone'), cell: (c) => ltr(c.phone) },
      { id: 'projects', header: t('projects'), cell: (c) => <span dir="ltr">{c.projectsCount}</span> },
    ],
    exportColumns: [
      { id: 'name', header: t('name'), value: (c) => c.name },
      { id: 'email', header: t('email'), value: (c) => c.email ?? '' },
      { id: 'phone', header: t('phoneShort'), value: (c) => c.phone ?? '' },
      { id: 'projects', header: t('projectsCount'), value: (c) => c.projectsCount },
    ],
  };
}
