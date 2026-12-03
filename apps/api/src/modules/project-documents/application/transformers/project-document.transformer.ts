import type { ProjectDocumentDto } from '@arweqah-platform/shared';
import type { ProjectDocumentView } from '../../domain/types/project-document.types';

export const toProjectDocumentDto = (d: ProjectDocumentView): ProjectDocumentDto => ({
  id: d.id,
  code: `${d.mainSection}.${d.seq}`,
  mainSection: d.mainSection,
  name: d.name,
  description: d.description,
  required: d.required,
});
