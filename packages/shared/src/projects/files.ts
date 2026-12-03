import { z } from 'zod';
import type { ProjectDocumentDto } from '../project-documents/schemas';

/** Adding under a document type: an uploaded file (its id from the upload) or an https link, one of them. */
export const addFileEntrySchema = z
  .strictObject({
    fileId: z.uuid().nullish().transform((v) => v ?? null),
    url: z.string().trim().max(500).nullish().transform((v) => v || null),
  })
  .superRefine((v, ctx) => {
    if ((v.fileId === null) === (v.url === null)) ctx.addIssue({ code: 'custom', path: ['fileId'], message: 'Choose a file or write a link' });
    if (v.url !== null && !/^https:\/\/[^\s]+$/i.test(v.url)) ctx.addIssue({ code: 'custom', path: ['url'], message: 'The link must start with https://' });
  });
export type AddFileEntryInput = z.infer<typeof addFileEntrySchema>;

/** A file or a link under a document type of one project. */
export interface ProjectFileEntryDto {
  id: string;
  docCode: string;
  kind: 'file' | 'link';
  name: string;
  size: number | null;
  contentType: string | null;
  url: string | null;
  addedByNameAr: string | null;
  addedByNameEn: string | null;
  addedAt: string;
}

export interface ProjectFilesDto {
  documents: ProjectDocumentDto[];
  entries: ProjectFileEntryDto[];
}
