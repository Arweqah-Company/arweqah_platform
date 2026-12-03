/** Audit action names of the projects module. Services use these constants, never inline strings. */
export const PROJECT_AUDIT = {
  created: 'project.created',
  updated: 'project.updated',
  deleted: 'project.deleted',
  memberAdded: 'project.member_added',
  memberChanged: 'project.member_changed',
  memberRemoved: 'project.member_removed',
  stageMoved: 'project.stage_moved',
} as const;

/** Codes of the project log lines (the settings → project log tab); the web translates each with its params. */
export const PROJECT_LOG = {
  memberAdded: 'member_added',
  memberChanged: 'member_changed',
  memberRemoved: 'member_removed',
  itemSkipped: 'stage_item_skipped',
  itemUnskipped: 'stage_item_unskipped',
  extraAdded: 'stage_extra_added',
  extraChanged: 'stage_extra_changed',
  extraRemoved: 'stage_extra_removed',
  stageMoved: 'stage_moved',
} as const;
