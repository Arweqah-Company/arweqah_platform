import { PROJECT_DOCUMENT_SECTIONS, type ProjectDocumentDto, type ProjectFileEntryDto, type ProjectFilesDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useFilters } from '@/shared/lib/use-filters';
import { Alert, Badge, Button, ConfirmDialog, ListToolbar, type FilterField } from '@/shared/ui';
import { useDeleteFileEntry, useProjectFiles } from '../../api';
import { AddFilesDialog } from './add-files-dialog';
import { DocumentRow } from './document-row';
import { FILE_TYPES, filterDocument, type FileFilters } from './file-filter';

const toFilters = (q: string, v: Record<string, string | undefined>): FileFilters => ({ q, main: v.main ?? '', status: v.status ?? '', by: v.by ?? '', type: v.type ?? '', from: v.from ?? '', to: v.to ?? '' });

/** The «Files» tab: the eleven main sections of document types as folds, each document with its files and links, search and a filter panel (section, status, uploader, type, dates). */
export function FilesTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const files = useProjectFiles(projectId, true);
  if (files.error) return <Alert tone="danger">{errorMessage(tc, files.error)}</Alert>;
  if (!files.data) return <div role="status" className="h-40 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('shell.tab.files')} />;
  return <FilesContent projectId={projectId} data={files.data} />;
}

function FilesContent({ projectId, data }: { projectId: string; data: ProjectFilesDto }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const [term, setTerm] = useState('');
  const filterState = useFilters(() => undefined);
  const [openDocs, setOpenDocs] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<ProjectDocumentDto | null>(null);
  const [deleting, setDeleting] = useState<ProjectFileEntryDto | null>(null);
  const confirmDelete = useDeleteFlow(projectId, deleting, () => setDeleting(null));
  const { documents, entries } = data;
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const by = (e: ProjectFileEntryDto) => (lang === 'ar' ? e.addedByNameAr : e.addedByNameEn) || e.addedByNameAr || '';
  const filters = toFilters(term, filterState.values);
  const filtering = isFiltering(term, filterState.values);
  const entriesOf = (code: string) => entries.filter((e) => e.docCode === code);
  const rows = documents.map((d) => ({ d, all: entriesOf(d.code), shown: filterDocument(d, entriesOf(d.code), filters, by) }));
  const missing = documents.filter((d) => d.required && entriesOf(d.code).length === 0).length;
  const fields = useFileFilterFields([...new Set(entries.map(by).filter(Boolean))], lang);
  const visible = rows.filter((r) => r.shown !== null);
  const toggle = (code: string) => setOpenDocs((s) => { const next = new Set(s); if (next.has(code)) next.delete(code); else next.add(code); return next; });
  return (
    <section aria-label={t('shell.tab.files')} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted">{t('files.help')}</span>
        <span className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setOpenDocs(new Set(documents.map((d) => d.code)))}>{t('files.showAll')}</Button>
          <Button variant="ghost" size="sm" onClick={() => setOpenDocs(new Set())}>{t('files.hideAll')}</Button>
          <Badge tone="warning">{t('files.missing', { n: missing })}</Badge>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-neutral-200 bg-white p-3">
        <ListToolbar search={{ value: term, onChange: setTerm, label: t('files.searchLabel'), placeholder: t('files.searchPlaceholder') }} filters={{ fields, values: filterState.values, onChange: filterState.set }} />
      </div>
      {PROJECT_DOCUMENT_SECTIONS.map((section) => <SectionFold key={section.number} section={section} rows={rows} visible={visible} filtering={filtering} openDocs={openDocs} projectId={projectId} by={by} lang={lang} onToggle={toggle} onAdd={setAdding} onDelete={setDeleting} />)}
      {visible.length === 0 && <Alert tone="info">{t('files.noMatch')}</Alert>}
      {adding && <AddFilesDialog projectId={projectId} document={adding} onClose={() => setAdding(null)} />}
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} tone="danger" title={t('files.deleteTitle')} description={t('files.deleteBody', { name: deleting?.name ?? '' })} confirmLabel={tc('actions.delete')} onConfirm={confirmDelete} />
    </section>
  );
}

type Row = { d: ProjectDocumentDto; all: ProjectFileEntryDto[]; shown: ProjectFileEntryDto[] | null };

interface SectionProps {
  section: (typeof PROJECT_DOCUMENT_SECTIONS)[number];
  rows: Row[];
  visible: Row[];
  filtering: boolean;
  openDocs: Set<string>;
  projectId: string;
  by: (e: ProjectFileEntryDto) => string;
  lang: 'ar' | 'en';
  onToggle: (code: string) => void;
  onAdd: (d: ProjectDocumentDto) => void;
  onDelete: (e: ProjectFileEntryDto) => void;
}

/** One main section as a fold: its name, «N missing», «x/y» (or «N documents» while filtering), and its documents. */
function SectionFold({ section, rows, visible, filtering, openDocs, projectId, by, lang, onToggle, onAdd, onDelete }: SectionProps) {
  const { t } = useTranslation('projects');
  const docs = visible.filter((r) => r.d.mainSection === section.number);
  if (docs.length === 0) return null;
  const all = rows.filter((r) => r.d.mainSection === section.number);
  const have = all.filter((r) => r.all.length > 0).length;
  const miss = all.filter((r) => r.d.required && r.all.length === 0).length;
  return (
    <details open={filtering || undefined} className="overflow-hidden rounded-3xl border border-neutral-200 bg-white" data-section={section.number}>
      <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 font-bold">
        <span>{String(section.number).padStart(2, '0')} - {section[lang]}</span>
        <span className="flex items-center gap-2">{miss > 0 && <Badge tone="warning">{t('files.missingShort', { n: miss })}</Badge>}<Badge tone="neutral">{filtering ? t('files.docCount', { n: docs.length }) : `${have}/${all.length}`}</Badge></span>
      </summary>
      {docs.map((r) => <DocumentRow key={r.d.code} projectId={projectId} document={r.d} shown={r.shown ?? []} total={r.all.length} filtering={filtering} open={openDocs.has(r.d.code) || (filtering && (r.shown?.length ?? 0) > 0)} by={by} onToggle={() => onToggle(r.d.code)} onAdd={() => onAdd(r.d)} onDelete={onDelete} />)}
    </details>
  );
}

const isFiltering = (term: string, v: Record<string, string | undefined>) => !!(term.trim() || v.by || v.type || v.from || v.to);

/** The filter panel's fields: main section, status, uploader, type, and the two upload dates. */
function useFileFilterFields(people: string[], lang: 'ar' | 'en'): FilterField[] {
  const { t } = useTranslation('projects');
  return [
    { id: 'main', label: t('files.filter.main'), type: 'select', options: PROJECT_DOCUMENT_SECTIONS.map((s) => ({ value: String(s.number), label: `${String(s.number).padStart(2, '0')} - ${s[lang]}` })) },
    { id: 'status', label: t('files.filter.status'), type: 'select', options: ['miss', 'req', 'has', 'none'].map((v) => ({ value: v, label: t(`files.status.${v}`) })) },
    { id: 'by', label: t('files.filter.by'), type: 'select', options: people.map((p) => ({ value: p, label: p })) },
    { id: 'type', label: t('files.filter.type'), type: 'select', options: FILE_TYPES.map((v) => ({ value: v, label: t(`files.type.${v}`) })) },
    { id: 'from', label: t('files.filter.from'), type: 'date' },
    { id: 'to', label: t('files.filter.to'), type: 'date' },
  ];
}

/** Deleting an entry: calls the API, says the result, and closes the question. */
function useDeleteFlow(projectId: string, entry: ProjectFileEntryDto | null, close: () => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const remove = useDeleteFileEntry(projectId);
  return async () => {
    if (!entry) return;
    try {
      await remove.mutateAsync(entry.id);
      toast.success(t('files.deleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
    close();
  };
}
