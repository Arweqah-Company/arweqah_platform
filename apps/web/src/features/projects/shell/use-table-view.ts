import { useIsPhone } from '@/shared/lib/use-is-phone';

/** The small tables of the settings (team, log, deleted items) are a table on a computer and cards on a phone, as every list of the platform. */
export function useTableView(): 'table' | 'cards' {
  return useIsPhone() ? 'cards' : 'table';
}
