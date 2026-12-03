import { PROJECT_DOCUMENT_SECTIONS, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { matchesText } from '@/shared/lib/text-match';
import { Badge, type Column, type FilterField } from '@/shared/ui';

/** The full name of a main section in the language of the screen: «03 - الإدارة المالية». */
export function useSectionName(): (n: number) => string {
  const { i18n } = useTranslation();
  return (n) => {
    const section = PROJECT_DOCUMENT_SECTIONS.find((s) => s.number === n);
    return section ? `${String(n).padStart(2, '0')} - ${i18n.language === 'ar' ? section.ar : section.en}` : String(n);
  };
}

/** The filters of the list: the main section and whether the document is required. */
export function useDocumentFilterFields(): FilterField[] {
  const { t } = useTranslation('project-documents');
  const sectionName = useSectionName();
  return [
    { id: 'section', label: t('section'), type: 'select', options: PROJECT_DOCUMENT_SECTIONS.map((s) => ({ value: String(s.number), label: sectionName(s.number) })) },
    { id: 'required', label: t('required'), type: 'select', options: [{ value: 'yes', label: t('requiredYes') }, { value: 'no', label: t('requiredNo') }] },
  ];
}

/** The search (name, description, section) and the two filters applied to the document types the API returned. */
export function narrowDocuments(docs: ProjectDocumentDto[] | undefined, term: string, filters: { section?: string; required?: string }, sectionName: (n: number) => string): ProjectDocumentDto[] | undefined {
  return docs?.filter(
    (d) => matchesText([d.name, d.description, sectionName(d.mainSection), d.code], term) && (!filters.section || d.mainSection === Number(filters.section)) && (!filters.required || d.required === (filters.required === 'yes')),
  );
}

export function useDocumentColumns(): { columns: Column<ProjectDocumentDto>[]; exportColumns: ExportColumn<ProjectDocumentDto>[] } {
  const { t } = useTranslation('project-documents');
  const sectionName = useSectionName();
  const requiredText = (d: ProjectDocumentDto) => t(d.required ? 'requiredYes' : 'requiredNo');
  return {
    columns: [
      { id: 'name', header: t('name'), cell: (d) => <span className="font-medium">{d.name}</span> },
      { id: 'section', header: t('section'), cell: (d) => <span className="text-muted">{sectionName(d.mainSection)}</span> },
      { id: 'description', header: t('description'), cell: (d) => <span className="text-muted">{d.description ?? '—'}</span> },
      { id: 'required', header: t('required'), cell: (d) => <Badge tone={d.required ? 'warning' : 'neutral'}>{requiredText(d)}</Badge> },
    ],
    exportColumns: [
      { id: 'code', header: t('code'), value: (d) => d.code },
      { id: 'name', header: t('name'), value: (d) => d.name },
      { id: 'section', header: t('section'), value: (d) => sectionName(d.mainSection) },
      { id: 'description', header: t('description'), value: (d) => d.description ?? '' },
      { id: 'required', header: t('required'), value: requiredText },
    ],
  };
}
