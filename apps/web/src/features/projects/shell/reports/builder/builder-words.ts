import { REPORT_COUNT_COLUMN, type ReportFieldDef, type ReportSource } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';

const asNumber = (cell: string | number) => formatNumber(Number(cell));
/** How a cell of each kind of field is written (a choice or a flag is named by the screen; the rest is text). */
const PLAIN: Record<string, (cell: string | number) => string> = {
  number: asNumber,
  money: asNumber,
  percent: (cell) => `${asNumber(cell)}%`,
  date: (cell) => formatDate(String(cell)),
};

/** The names the builder shows: a field, one of its values, a cell as text (dates and numbers the platform's one way). */
export function useBuilderWords() {
  const { t } = useTranslation('projects');
  const fieldName = (source: ReportSource, id: string) => (id === REPORT_COUNT_COLUMN ? t('reports.builder.count') : t(`reports.builder.field.${source}.${id}`, { defaultValue: id }));
  const valueName = (source: ReportSource, id: string, value: string) => t(`reports.builder.value.${source}.${id}`, { context: value, defaultValue: t(`reports.builder.value.${value}`, { defaultValue: value }) });
  const cellText = (source: ReportSource, field: ReportFieldDef | undefined, id: string, cell: string | number | null): string => {
    if (cell === null || cell === '') return '—';
    const kind = id === REPORT_COUNT_COLUMN ? 'number' : (field?.type ?? 'text');
    if (kind === 'choice' || kind === 'flag') return valueName(source, id, String(cell));
    return (PLAIN[kind] ?? String)(cell);
  };
  return { fieldName, valueName, cellText };
}
