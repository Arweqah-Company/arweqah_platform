import { PROJECT_DOCUMENT_SECTIONS, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { useFilters } from '@/shared/lib/use-filters';
import { Button, FilterChips } from '@/shared/ui';
import { useSectionName } from './document-list';

const FIRST_ROWS = 14;
const MORE_ROWS = 20;

/** «All» and the eleven main sections, each with its count in the whole list; choosing one sets the section filter. */
export function SectionChips({ documents, filters }: { documents: ProjectDocumentDto[] | undefined; filters: ReturnType<typeof useFilters> }) {
  const { t } = useTranslation('project-documents');
  const sectionName = useSectionName();
  const all = documents ?? [];
  const chips = [
    { value: '', label: t('allSections'), count: all.length },
    ...PROJECT_DOCUMENT_SECTIONS.map((s) => ({ value: String(s.number), label: sectionName(s.number), count: all.filter((d) => d.mainSection === s.number).length })),
  ];
  return <FilterChips label={t('section')} chips={chips} value={filters.values.section ?? ''} onChange={(section) => filters.set({ ...filters.values, section })} />;
}

/** The first 14 rows, and a «show more» button (20 more each press) while rows remain; any change of the search or filters (the `reset` text) starts again from 14. */
export function useShownRows(rows: ProjectDocumentDto[] | undefined, reset: string): { rows: ProjectDocumentDto[] | undefined; more: ReactNode } {
  const { t } = useTranslation('project-documents');
  const [limit, setLimit] = useState({ reset, count: FIRST_ROWS });
  const count = limit.reset === reset ? limit.count : FIRST_ROWS;
  const left = (rows?.length ?? 0) - count;
  const more = left > 0 && (
    <Button variant="soft" onClick={() => setLimit({ reset, count: count + MORE_ROWS })}>{t('showMore')}</Button>
  );
  const total = rows?.length ?? 0;
  const footer = total > 0 && (
    <div className="mt-3 flex items-center justify-between gap-3 text-sm text-muted">
      <span>{t('shownOf', { shown: Math.min(count, total), total })}</span>
      {more}
    </div>
  );
  return { rows: rows?.slice(0, count), more: footer };
}
