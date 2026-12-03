/** Audit action names of the projects module. Services use these constants, never inline strings. */
export const PROJECT_AUDIT = {
  created: 'project.created',
  updated: 'project.updated',
  deleted: 'project.deleted',
} as const;
