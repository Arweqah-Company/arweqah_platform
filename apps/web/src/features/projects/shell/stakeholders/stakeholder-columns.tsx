import type { StakeholderDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatDateTime } from '@/shared/lib/format-date';
import { Avatar, type Column } from '@/shared/ui';
import { AccessBadge } from './access-badge';

/** The columns of the list and of its export file. */
export function useStakeholderColumns(): { columns: Column<StakeholderDto>[]; exportColumns: ExportColumn<StakeholderDto>[] } {
  const { t } = useTranslation('projects');
  const last = (s: StakeholderDto) => (s.lastLoginAt ? formatDateTime(s.lastLoginAt) : '');
  return {
    columns: [
      { id: 'name', header: t('stake.name'), cell: (s) => <span className="flex items-center gap-2"><Avatar name={s.name} size="sm" className="bg-orange-700" /><b>{s.name}</b></span> },
      { id: 'email', header: t('stake.email'), cell: (s) => <span dir="ltr">{s.email}</span> },
      { id: 'phone', header: t('stake.phone'), cell: (s) => <span dir="ltr">{s.phone ?? '—'}</span> },
      { id: 'access', header: t('stake.accessColumn'), cell: (s) => <AccessBadge access={s.access} locked={s.locked} /> },
      { id: 'last', header: t('stake.lastLogin'), cell: (s) => <span dir="ltr" className="text-sm">{last(s) || '—'}</span> },
    ],
    exportColumns: [
      { id: 'name', header: t('stake.name'), value: (s) => s.name },
      { id: 'email', header: t('stake.email'), value: (s) => s.email },
      { id: 'phone', header: t('stake.phone'), value: (s) => s.phone ?? '' },
      { id: 'access', header: t('stake.accessColumn'), value: (s) => t(`stake.accessOption.${s.access}`) },
      { id: 'last', header: t('stake.lastLogin'), value: last },
    ],
  };
}
