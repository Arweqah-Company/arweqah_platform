import { z } from 'zod';

/**
 * Every list of the platform with the columns it can show and the filters it can offer. An administrator chooses
 * which of them appear (one setting for everyone). The first column of a list is its name and always stays.
 */
export const LIST_CATALOG = {
  employees: {
    columns: ['number', 'name', 'company', 'unit', 'title', 'status'],
    filters: [
      'companyId', 'status', 'relationTypeId', 'orgNodeId', 'jobTitleId', 'contractTypeId', 'nationalityId', 'gender', 'workMode',
      'maritalStatusId', 'residencyStatusId', 'startFrom', 'startTo', 'idExpiring', 'contractEnding', 'needsPlacement',
    ],
  },
  directory: { columns: ['name', 'title', 'unit', 'company', 'email', 'phone'], filters: ['companyId', 'jobTitleId'] },
  org: { columns: ['name', 'code', 'level', 'mode', 'leader', 'manager', 'employees', 'titles', 'status'], filters: ['level', 'mode', 'status', 'employees', 'manager'] },
  'job-titles': { columns: ['code', 'name', 'unit', 'grade', 'track', 'occupants'], filters: ['sector', 'department', 'section', 'grade', 'track', 'vacant'] },
  'org-unit-employees': { columns: ['name', 'number', 'email', 'manager'], filters: [] },
  'career-learning': { columns: ['priority', 'unit', 'duration', 'language', 'state', 'link'], filters: ['priority', 'language', 'state'] },
  'career-team': { columns: ['employee', 'title', 'progress', 'hours', 'late', 'status', 'unit', 'company', 'email', 'phone'], filters: ['status'] },
  'career-requests': { columns: ['employee', 'course', 'cost', 'plan', 'level', 'status', 'submitted'], filters: ['status', 'level', 'plan'] },
  'career-my-requests': { columns: ['course', 'cost', 'plan', 'level', 'status', 'submitted'], filters: ['status', 'plan'] },
  'performance-catalog': { columns: ['title', 'kind', 'points'], filters: ['kind'] },
  'performance-templates': { columns: ['part', 'details', 'status'], filters: ['kind', 'status'] },
  'performance-team': { columns: ['employee', 'title', 'manager', 'self', 'mine', 'score', 'level'], filters: ['scope', 'status'] },
  'performance-calibration': { columns: ['employee', 'title', 'manager', 'managerScore', 'adjustment', 'calibrated', 'level'], filters: ['level', 'stage', 'adjusted'] },
  'performance-objections': { columns: ['employee', 'item', 'reason', 'status'], filters: ['status'] },
  'performance-reminders': { columns: ['kind', 'timing', 'title', 'status'], filters: ['kind', 'status'] },
  'career-certificates': { columns: ['employee', 'unit', 'proof', 'minutes', 'submitted', 'status'], filters: ['kind', 'status'] },
  'career-content': { columns: ['code', 'name', 'unit', 'grade', 'track', 'status', 'holders'], filters: ['status', 'grade', 'track', 'unit'] },
  companies: { columns: ['code', 'name', 'employees', 'status'], filters: ['status', 'employees'] },
  roles: { columns: ['name', 'origin', 'permissions', 'users', 'assignment', 'kind', 'type'], filters: ['type', 'assignment', 'kind', 'company', 'holders'] },
  exceptions: { columns: ['person', 'kind', 'target', 'scope', 'grantedBy', 'grantedAt', 'expires'], filters: ['kind', 'person', 'grantedBy', 'expiring'] },
  'my-access': { columns: ['permission', 'module', 'scope', 'source'], filters: ['module', 'scope', 'source'] },
  audit: { columns: ['when', 'actor', 'category', 'action', 'record', 'ip', 'city'], filters: ['category', 'action', 'actor', 'from', 'to'] },
  'email-log': { columns: ['when', 'to', 'subject', 'purpose', 'status', 'details'], filters: ['status', 'purpose', 'to', 'from', 'until'] },
  'translation-providers': { columns: ['provider', 'status', 'tested', 'active'], filters: ['status', 'active'] },
  'email-providers': { columns: ['provider', 'status', 'tested', 'active'], filters: ['status', 'active'] },
  'captcha-providers': { columns: ['provider', 'status', 'tested', 'active'], filters: ['status', 'active'] },
  'geoip-providers': { columns: ['provider', 'status', 'tested', 'active'], filters: ['status', 'active'] },
  'github-providers': { columns: ['provider', 'status', 'tested', 'active'], filters: ['status', 'active'] },
  'ai-providers': { columns: ['provider', 'status', 'tested', 'active'], filters: ['status', 'active'] },
  'email-templates': { columns: ['template', 'area', 'status', 'updated'], filters: ['area', 'status'] },
  'notification-templates': { columns: ['template', 'area', 'status', 'updated'], filters: ['area', 'status'] },
  'tour-steps': { columns: ['title', 'order', 'tour', 'status', 'updated'], filters: ['tour', 'status', 'customised'] },
  tickets: {
    columns: ['number', 'title', 'desk', 'type', 'requester', 'sender', 'assignee', 'status', 'neededBy', 'activity'],
    filters: ['deskId', 'typeId', 'assigneeId', 'status'],
  },
  tasks: {
    columns: ['title', 'assignee', 'dueDate', 'priority', 'status', 'tag', 'estimate', 'link'],
    filters: ['status', 'priority', 'assigneeId', 'tagId', 'linkedTo', 'stale', 'overdue'],
  },
  'task-hours': {
    columns: ['title', 'assignee', 'link', 'status', 'estimate', 'period', 'total'],
    filters: ['from', 'to', 'linkedTo', 'status', 'assigneeId', 'unitId', 'companyId', 'logged'],
  },
  'task-tags': { columns: ['name', 'department', 'status'], filters: ['status'] },
  notices: {
    columns: ['title', 'channel', 'kind', 'publishedAt', 'myState'],
    filters: ['channelCode', 'kind', 'myState', 'publishedFrom', 'publishedUntil', 'pinned'],
  },
  'notices-manage': {
    columns: ['title', 'channel', 'kind', 'author', 'status', 'audience', 'publishOn', 'ack'],
    filters: ['channelCode', 'kind', 'state', 'authorId', 'unitId', 'publishedFrom', 'publishedUntil', 'pinned', 'ackRate'],
  },
  'notices-approvals': {
    columns: ['title', 'kind', 'author', 'submitted', 'publishOn', 'audience'],
    filters: ['channelCode', 'kind', 'authorId', 'submittedFrom', 'submittedUntil'],
  },
  'notices-channels': { columns: ['name', 'unit', 'status', 'writers', 'updatedAt'], filters: ['unitId', 'active'] },
  clients: { columns: ['name', 'email', 'phone', 'projects'], filters: ['hasProjects'] },
  projects: { columns: ['name', 'code', 'client', 'portfolio', 'manager', 'stage', 'progress', 'health'], filters: ['portfolioId', 'stage', 'health', 'managerId', 'clientId', 'startFrom', 'startTo'] },
  portfolios: { columns: ['name', 'head', 'operations', 'projects', 'progress', 'contracts', 'spent'], filters: ['headId'] },
  'project-documents': { columns: ['name', 'section', 'description', 'required'], filters: ['section', 'required'] },
  'stage-lists': { columns: ['name', 'stage', 'link'], filters: ['stage', 'link'] },
  'expense-items': { columns: ['name', 'level', 'projects', 'budget', 'share', 'spent', 'spending', 'stages'], filters: ['level', 'usage'] },
  'project-roles': { columns: ['name', 'members', 'keys'], filters: [] },
  'project-corrections': { columns: ['kind', 'record', 'before', 'after', 'reason', 'by', 'at'], filters: ['projectId', 'kind'] },
  notifications: { columns: [], filters: ['state', 'from', 'until'] },
} as const satisfies Record<string, { columns: readonly string[]; filters: readonly string[] }>;

export type ListKey = keyof typeof LIST_CATALOG;
export const LIST_KEYS = Object.keys(LIST_CATALOG) as ListKey[];

export const listSettingsInputSchema = z.strictObject({
  hiddenColumns: z.array(z.string().max(40)).max(30),
  hiddenFilters: z.array(z.string().max(40)).max(30),
});
export type ListSettingsInput = z.infer<typeof listSettingsInputSchema>;

/** What is hidden in one list; lists with nothing hidden are not in the map. */
export interface ListSettingDto {
  hiddenColumns: string[];
  hiddenFilters: string[];
}
export type ListSettingsDto = Partial<Record<ListKey, ListSettingDto>>;
