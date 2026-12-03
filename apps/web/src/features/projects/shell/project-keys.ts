import { projectKeyOf } from '@arweqah-platform/shared';

/** The team keys of the project settings (one place, so a screen never spells a key). */
const s = (id: string) => projectKeyOf('psettings', id);

export const PROJECT_KEYS = {
  tabTeam: s('team'),
  teamAdd: s('team_add'),
  teamEdit: s('team_edit'),
  teamRemove: s('team_remove'),
  tabLog: s('tab_log'),
  logExport: s('log_export'),
  tabDeleted: s('tab_deleted'),
  restore: s('restore'),
  tabStages: s('tab_stages'),
  tickItem: s('tick_item'),
  stageExtra: s('stage_extra'),
  stageSkip: s('stage_skip'),
  tabDetails: s('tab_details'),
  editDetails: s('edit_details'),
  invoicePath: s('invoice_path'),
  sections: s('sections'),
  tabClient: s('tab_client'),
  moveStage: projectKeyOf('overview', 'move_stage'),
  stakeCreate: projectKeyOf('stake', 'create'),
  stakeEdit: projectKeyOf('stake', 'edit'),
  stakeDelete: projectKeyOf('stake', 'delete'),
  stakeGrant: projectKeyOf('stake', 'grant'),
  stakeRevoke: projectKeyOf('stake', 'revoke'),
  stakeRegen: projectKeyOf('stake', 'regen'),
  stakeExport: projectKeyOf('stake', 'export'),
  stakeImport: projectKeyOf('stake', 'import'),
  stakeView: projectKeyOf('stake', 'view'),
} as const;
