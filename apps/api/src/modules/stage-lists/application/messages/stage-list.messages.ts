/** Audit action names of the stage lists. Services use these constants, never inline strings. */
export const STAGE_LIST_AUDIT = {
  created: 'stage_list.created',
  updated: 'stage_list.updated',
  deleted: 'stage_list.deleted',
} as const;
