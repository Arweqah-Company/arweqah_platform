import type { ProjectDocumentDto, ProjectFileEntryDto } from '@arweqah-platform/shared';

export const FILE_TYPES = ['pdf', 'xls', 'doc', 'img', 'link', 'oth'] as const;
export type FileType = (typeof FILE_TYPES)[number];

export interface FileFilters {
  q: string;
  main: string;
  status: string;
  by: string;
  type: string;
  from: string;
  to: string;
}

/** The kind of a file for the «file type» filter: PDF, Excel, Word, picture, link or other. */
export function fileTypeOf(entry: ProjectFileEntryDto): FileType {
  if (entry.kind === 'link') return 'link';
  const type = entry.contentType ?? '';
  if (type === 'application/pdf') return 'pdf';
  if (type.includes('spreadsheetml') || type === 'text/csv') return 'xls';
  if (type.includes('wordprocessingml')) return 'doc';
  if (type.startsWith('image/')) return 'img';
  return 'oth';
}

const dayOf = (entry: ProjectFileEntryDto) => entry.addedAt.slice(0, 10);

/** One file passes the file filters (uploader, type, dates). */
const entryPasses = (e: ProjectFileEntryDto, f: FileFilters, byName: (e: ProjectFileEntryDto) => string) =>
  (!f.by || byName(e) === f.by) && (!f.type || fileTypeOf(e) === f.type) && (!f.from || dayOf(e) >= f.from) && (!f.to || dayOf(e) <= f.to);

const statusPasses = (d: ProjectDocumentDto, count: number, status: string) =>
  !status || (status === 'miss' && d.required && count === 0) || (status === 'req' && d.required) || (status === 'has' && count > 0) || (status === 'none' && count === 0);

const hasFileFilter = (f: FileFilters) => !!(f.by || f.type || f.from || f.to);

/** The documents' own filters: the main section and the status. */
const documentPasses = (d: ProjectDocumentDto, count: number, f: FileFilters) => (!f.main || String(d.mainSection) === f.main) && statusPasses(d, count, f.status);

/** What the filters keep of one document type: the entries that match, or null when the document itself is filtered out. A filter on a file (uploader, type, dates) keeps only documents that have a matching file. */
export function filterDocument(d: ProjectDocumentDto, all: ProjectFileEntryDto[], f: FileFilters, byName: (e: ProjectFileEntryDto) => string): ProjectFileEntryDto[] | null {
  if (!documentPasses(d, all.length, f)) return null;
  const q = f.q.trim().toLowerCase();
  const docMatches = !q || [d.name, d.code, d.description ?? ''].some((v) => v.toLowerCase().includes(q));
  const matching = all.filter((e) => entryPasses(e, f, byName) && (docMatches || [e.name, byName(e)].some((v) => v.toLowerCase().includes(q))));
  if (hasFileFilter(f)) return matching.length > 0 ? matching : null;
  return docMatches || matching.length > 0 ? all : null;
}
