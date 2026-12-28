import { TICKET_GROUPINGS, TICKET_STATUSES, type FilterableTicketField, type TicketFilterOptionsDto, type TicketGrouping, type TicketListItemDto, type TicketsQuery } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { FilterValues } from '@/shared/lib/use-filters';
import type { FilterField } from '@/shared/ui';

/** Department, type, assignee and status; the types offered follow the chosen department. */
export function useTicketFilterFields(options: TicketFilterOptionsDto | undefined, values: FilterValues): FilterField[] {
  const { t, i18n } = useTranslation('tickets');
  const ar = i18n.language === 'ar';
  const types = (options?.types ?? []).filter((x) => !values.deskId || x.deskId === values.deskId);
  const fields = types.find((x) => x.id === values.typeId)?.fields ?? [];
  return [
    { id: 'deskId', label: t('filters.desk'), type: 'select', options: (options?.desks ?? []).map((d) => ({ value: d.id, label: ar ? d.nameAr : d.nameEn })) },
    { id: 'typeId', label: t('filters.type'), type: 'select', options: types.map((x) => ({ value: x.id, label: ar ? x.nameAr : x.nameEn })) },
    { id: 'assigneeId', label: t('filters.assignee'), type: 'select', options: (options?.assignees ?? []).map((a) => ({ value: a.id, label: a.name })) },
    { id: 'status', label: t('filters.status'), type: 'select', options: [{ value: 'not_closed', label: t('status.not_closed') }, ...TICKET_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))] },
    ...fields.map((f) => customFilter(f, ar, t('filters.yes'), t('filters.no'))),
  ];
}

const FIELD = 'field:';

/** The filter of one custom field of the chosen type (FR-295): its options, yes / no, or a day. */
function customFilter(f: FilterableTicketField, ar: boolean, yes: string, no: string): FilterField {
  const id = `${FIELD}${f.id}`;
  const label = ar ? f.labelAr : f.labelEn;
  if (f.kind === 'date') return { id, label, type: 'date' };
  const options = f.kind === 'yes_no' ? [{ value: 'true', label: yes }, { value: 'false', label: no }] : f.options.map((o) => ({ value: o.id, label: ar ? o.labelAr : o.labelEn }));
  return { id, label, type: 'select', options };
}

export const GROUPINGS = TICKET_GROUPINGS;

/** The ways to order the ticket lists, as `key:direction` (the first is the default): last activity, or when the ticket was sent. */
export const TICKET_ORDERS = ['activity:desc', 'created:desc', 'created:asc', 'activity:asc'] as const;
export const DEFAULT_TICKET_ORDER = TICKET_ORDERS[0];

/** `created:asc` → the `sort` and `dir` of the query. */
export function orderParams(order: string): { sort: string; dir: string } {
  const [sort = 'activity', dir = 'desc'] = order.split(':');
  return { sort, dir };
}

/** The heading a ticket belongs to when the list is grouped. */
export function groupLabel(ticket: TicketListItemDto, groupBy: TicketGrouping, t: (key: string) => string, ar: boolean): string {
  switch (groupBy) {
    case 'assignee':
      return ticket.assignee?.name ?? t('groups.unassigned');
    case 'status':
      return t(`status.${ticket.status}`);
    case 'desk':
      return ar ? ticket.deskNameAr : ticket.deskNameEn;
    case 'type':
      return ar ? ticket.typeNameAr : ticket.typeNameEn;
  }
}

export function toTicketsQuery(values: FilterValues): Partial<TicketsQuery> {
  const text = (id: string) => values[id] || undefined;
  const custom = Object.entries(values).filter(([id, v]) => id.startsWith(FIELD) && v).map(([id, v]) => `${id.slice(FIELD.length)}:${v}`);
  return { field: custom.join(',') || undefined, deskId: text('deskId'), typeId: text('typeId'), assigneeId: text('assigneeId'), status: text('status') as TicketsQuery['status'] };
}
