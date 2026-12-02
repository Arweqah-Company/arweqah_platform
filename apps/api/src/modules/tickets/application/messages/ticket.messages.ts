/** Audit action names of the tickets module. Services use these constants, never inline strings. */
export const TICKET_AUDIT = {
  created: 'ticket.created',
  replied: 'ticket.replied',
  replyEdited: 'ticket.reply_edited',
  replyDeleted: 'ticket.reply_deleted',
  closeRequested: 'ticket.close_requested',
  closeDeclined: 'ticket.close_declined',
  confirmed: 'ticket.confirmed',
  autoClosed: 'ticket.auto_closed',
  closedNotExecuted: 'ticket.closed_not_executed',
  reopened: 'ticket.reopened',
  reassigned: 'ticket.reassigned',
  deleted: 'ticket.deleted',
  archived: 'ticket.archived',
  restored: 'ticket.restored',
  archivedClosed: 'ticket.archived_closed',
  archiveSettingsUpdated: 'ticket.archive_settings_updated',
  deskUpdated: 'ticket.desk.updated',
  typeCreated: 'ticket.type.created',
  typeUpdated: 'ticket.type.updated',
  typeRemoved: 'ticket.type.removed',
  personalReassigned: 'ticket.personal.reassigned',
  problemReported: 'ticket.problem_reported',
  problemReportSettingsUpdated: 'ticket.problem_report_settings_updated',
  problemFixStarted: 'problem_fix.started',
  problemFixDispatched: 'problem_fix.dispatched',
  problemFixStage: 'problem_fix.stage',
  problemFixFinished: 'problem_fix.finished',
  problemFixStopped: 'problem_fix.stopped',
  problemFixExpired: 'problem_fix.expired',
  problemFixSettingsUpdated: 'problem_fix.settings_updated',
} as const;

export const TICKET_TOPICS = { autoClose: 'tickets.auto-close', problemFixDispatch: 'tickets.problem-fix.dispatch' } as const;

export type NoticeKind = 'created' | 'reply' | 'closeRequested' | 'closedNotExecuted' | 'autoClosed' | 'reopened' | 'stale' | 'personalMoved' | 'reassigned' | 'mentioned' | 'replyAnswered' | 'replyReacted';
