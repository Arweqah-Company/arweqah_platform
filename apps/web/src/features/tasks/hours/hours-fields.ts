import { TASK_LINK_KINDS, TASK_STATUSES, type TaskHoursOptionsDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { FilterField } from '@/shared/ui';

/** The filters of the working hours list: the days, who and where, and what the task belongs to. */
export function useHoursFilterFields(options: TaskHoursOptionsDto | undefined): FilterField[] {
  const { t, i18n } = useTranslation('tasks');
  const ar = i18n.language === 'ar';
  const named = (rows: TaskHoursOptionsDto['units'] | undefined) => (rows ?? []).map((x) => ({ value: x.id, label: ar ? x.nameAr : x.nameEn || x.nameAr }));
  return [
    { id: 'from', label: t('hours.from'), type: 'date' },
    { id: 'to', label: t('hours.to'), type: 'date' },
    { id: 'linkedTo', label: t('filters.linkedTo'), type: 'select', options: TASK_LINK_KINDS.map((k) => ({ value: k, label: t(`linkedTo.${k}`) })) },
    { id: 'status', label: t('filters.status'), type: 'select', options: TASK_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })) },
    { id: 'assigneeId', label: t('filters.assignee'), type: 'select', options: (options?.people ?? []).map((p) => ({ value: p.id, label: p.name })) },
    { id: 'unitId', label: t('hours.unit'), type: 'select', options: named(options?.units) },
    { id: 'companyId', label: t('hours.company'), type: 'select', options: named(options?.companies) },
    { id: 'logged', label: t('hours.loggedOnly'), type: 'toggle' },
  ];
}
