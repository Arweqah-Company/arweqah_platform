/** Audit action names of the document types. Services use these constants, never inline strings. */
export const PROJECT_DOCUMENT_AUDIT = {
  created: 'project_document.created',
  updated: 'project_document.updated',
  deleted: 'project_document.deleted',
} as const;
