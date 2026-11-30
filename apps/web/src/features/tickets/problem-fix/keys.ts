import { CorePermission } from '@arweqah-platform/shared';

/** «Solve with Claude»: the button, the card of the run, the stop, and the settings (the settings are read with the report settings' view key). */
export const PROBLEM_FIX_KEYS = {
  start: CorePermission.TicketsFixWithClaude,
  view: CorePermission.TicketsFixWithClaudeView,
  stop: CorePermission.TicketsFixWithClaudeStop,
  settingsView: CorePermission.TicketsReportSettingsView,
  settingsEdit: CorePermission.TicketsFixSettingsEdit,
} as const;
