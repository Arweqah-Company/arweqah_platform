/** Audit action names of the project roles. Services use these constants, never inline strings. */
export const PROJECT_ROLE_AUDIT = {
  created: 'project_role.created',
  renamed: 'project_role.renamed',
  deleted: 'project_role.deleted',
  keysSet: 'project_role.keys_set',
} as const;
