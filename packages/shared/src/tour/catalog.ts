import { CorePermission } from '../permissions/keys';
import type { HideablePage } from '../pages/schemas';

/** The two tours: the general one every employee sees once, and the administration one an administrator sees on first switching admin mode on. */
export const TOUR_IDS = ['general', 'admin'] as const;
export type TourId = (typeof TOUR_IDS)[number];

export interface TourStepDef {
  key: string;
  tour: TourId;
  /** Shown only to people who hold this key. */
  permission?: string;
  /** … and whose roles do not hide this page. */
  page?: HideablePage;
  /** A step about the inside of a module (a button, a view, a tab). The short tour every new person gets leaves these out; the detailed tour plays them. */
  detail?: true;
}

/**
 * Every step of every tour, in its default order. Pages with no link in the side menu (page visibility, list management) have no step.
 * The code owns the steps (what is highlighted is declared by the web feature
 * that owns the page, `FeatureModule.tour`); an administrator edits the wording, switches a step off and reorders them.
 * A new page adds its row here, its `data-tour` target, and its `tour.<key>.{title,body}` texts in Arabic and English.
 */
export const TOUR_STEPS = [
  { key: 'welcome', tour: 'general' },
  { key: 'account-menu', tour: 'general' },
  { key: 'profile', tour: 'general' },
  { key: 'security', tour: 'general' },
  { key: 'my-access', tour: 'general', permission: CorePermission.MyAccessView },
  { key: 'docs', tour: 'general' },
  { key: 'sign-out', tour: 'general' },
  { key: 'language-theme', tour: 'general' },
  { key: 'notifications', tour: 'general' },
  { key: 'problem-report', tour: 'general', permission: CorePermission.TicketsReportProblem },
  { key: 'sidebar', tour: 'general' },
  { key: 'agent-chat', tour: 'general', permission: CorePermission.AgentView },
  { key: 'home', tour: 'general' },
  { key: 'tickets', tour: 'general', permission: CorePermission.TicketsView, page: 'tickets' },
  { key: 'ticket-new', tour: 'general', permission: CorePermission.TicketsCreate, page: 'tickets' , detail: true },
  { key: 'ticket-mine', tour: 'general', permission: CorePermission.TicketsView, page: 'tickets' , detail: true },
  { key: 'ticket-figures', tour: 'general', permission: CorePermission.TicketsFiguresView, page: 'ticket-figures', detail: true },
  { key: 'ticket-views', tour: 'general', permission: CorePermission.TicketsView, page: 'tickets' , detail: true },
  { key: 'tasks', tour: 'general', permission: CorePermission.TasksView, page: 'tasks' },
  { key: 'task-new', tour: 'general', permission: CorePermission.TasksCreate, page: 'tasks' , detail: true },
  { key: 'task-views', tour: 'general', permission: CorePermission.TasksView, page: 'tasks' , detail: true },
  { key: 'task-open', tour: 'general', permission: CorePermission.TasksView, page: 'tasks' , detail: true },
  { key: 'task-hours', tour: 'general', permission: CorePermission.TasksHoursView, page: 'tasks-hours', detail: true },
  { key: 'notices-home', tour: 'general', permission: CorePermission.NoticesView, page: 'notices' , detail: true },
  { key: 'notices-my', tour: 'general', permission: CorePermission.NoticesView, page: 'notices' },
  { key: 'notices-manage', tour: 'general', permission: CorePermission.NoticesManageView, page: 'notices-manage' , detail: true },
  { key: 'notices-approvals', tour: 'general', permission: CorePermission.NoticesApproveView, page: 'notices-approvals' , detail: true },
  { key: 'notices-channels', tour: 'general', permission: CorePermission.NoticesChannelsView, page: 'notices-channels' , detail: true },
  { key: 'clients', tour: 'general', permission: CorePermission.ClientsView, page: 'clients' },
  { key: 'projects', tour: 'general', permission: CorePermission.ProjectsView, page: 'projects' },
  { key: 'project-page', tour: 'general', permission: CorePermission.ProjectsOverviewView, page: 'projects' , detail: true },
  { key: 'project-overview', tour: 'general', permission: CorePermission.ProjectsOverviewView, page: 'projects' , detail: true },
  { key: 'project-plan', tour: 'general', permission: CorePermission.ProjectsPlanView, page: 'projects' , detail: true },
  { key: 'project-payments', tour: 'general', permission: CorePermission.ProjectsPaymentsView, page: 'projects' , detail: true },
  { key: 'project-costs', tour: 'general', permission: CorePermission.ProjectsCostsView, page: 'projects' , detail: true },
  { key: 'project-tasks', tour: 'general', permission: CorePermission.ProjectsTasksView, page: 'projects', detail: true },
  { key: 'project-records', tour: 'general', permission: CorePermission.ProjectsRecordsView, page: 'projects' , detail: true },
  { key: 'project-reports', tour: 'general', permission: CorePermission.ProjectsReportsView, page: 'projects' , detail: true },
  { key: 'project-chat', tour: 'general', permission: CorePermission.ProjectsChatView, page: 'projects' , detail: true },
  { key: 'project-targets', tour: 'general', permission: CorePermission.ProjectsTargetsView, page: 'projects' , detail: true },
  { key: 'project-requests', tour: 'general', permission: CorePermission.ProjectsRequestsView, page: 'projects' , detail: true },
  { key: 'project-owner', tour: 'general', permission: CorePermission.ProjectsOverviewView, page: 'projects' , detail: true },
  { key: 'portfolios', tour: 'general', permission: CorePermission.PortfoliosView, page: 'portfolios' , detail: true },
  { key: 'project-documents', tour: 'general', permission: CorePermission.ProjectDocumentsView, page: 'project-documents' , detail: true },
  { key: 'stage-lists', tour: 'general', permission: CorePermission.StageListsView, page: 'stage-lists' , detail: true },
  { key: 'expense-items', tour: 'general', permission: CorePermission.ExpenseItemsView, page: 'expense-items' , detail: true },
  { key: 'project-roles', tour: 'general', permission: CorePermission.ProjectRolesView, page: 'project-roles' , detail: true },
  { key: 'employees', tour: 'general', permission: CorePermission.EmployeesView, page: 'employees' },
  { key: 'employee-history', tour: 'general', permission: CorePermission.EmployeesHistoryView, page: 'employees' , detail: true },
  { key: 'bulk-update', tour: 'general', permission: CorePermission.EmployeesBulkUpdate, page: 'employees' , detail: true },
  { key: 'employee-photo', tour: 'general', permission: CorePermission.EmployeesPhotoUpdate, page: 'employees' , detail: true },
  { key: 'directory', tour: 'general', permission: CorePermission.DirectoryView, page: 'directory' , detail: true },
  { key: 'org', tour: 'general', permission: CorePermission.OrgView, page: 'org' },
  { key: 'org-views', tour: 'general', permission: CorePermission.OrgView, page: 'org' , detail: true },
  { key: 'org-full-view', tour: 'general', permission: CorePermission.OrgViewFull, page: 'org' , detail: true },
  { key: 'job-titles', tour: 'general', permission: CorePermission.JobTitlesView, page: 'job-titles' , detail: true },
  { key: 'title-card', tour: 'general', permission: CorePermission.JobTitlesView, page: 'job-titles' , detail: true },
  { key: 'career-profile', tour: 'general', permission: CorePermission.CareerProfileView, page: 'career-profile' },
  { key: 'career-content', tour: 'general', permission: CorePermission.CareerContentView, page: 'career-content' , detail: true },
  { key: 'career-certificates', tour: 'general', permission: CorePermission.CareerCertificatesReview, page: 'career-certificates' , detail: true },
  { key: 'career-requests', tour: 'general', permission: CorePermission.CareerRequestsView, page: 'career-requests' , detail: true },
  { key: 'performance-team', tour: 'general', permission: CorePermission.PerformanceTeamView, page: 'performance-team' },
  { key: 'performance-calibration', tour: 'general', permission: CorePermission.PerformanceCalibrationView, page: 'performance-calibration' , detail: true },
  { key: 'performance-cycle', tour: 'general', permission: CorePermission.PerformanceCycleView, page: 'performance-cycle' , detail: true },
  { key: 'career-team', tour: 'general', permission: CorePermission.CareerTeamView, page: 'career-team' , detail: true },
  { key: 'finish', tour: 'general' },
  { key: 'admin-mode', tour: 'admin', permission: CorePermission.AdminModeUse },
  { key: 'companies', tour: 'admin', permission: CorePermission.CompaniesView, page: 'companies' },
  { key: 'org-levels', tour: 'admin', permission: CorePermission.OrgLevelsManage, page: 'org' },
  { key: 'org-add-unit', tour: 'admin', permission: CorePermission.OrgUnitCreate, page: 'org' },
  { key: 'org-charter', tour: 'admin', permission: CorePermission.OrgCharterEdit, page: 'org' },
  { key: 'roles', tour: 'admin', permission: CorePermission.RolesView, page: 'roles' },
  { key: 'exceptions', tour: 'admin', permission: CorePermission.ExceptionsView, page: 'exceptions' },
  { key: 'permissions', tour: 'admin', permission: CorePermission.PermissionsView, page: 'permissions' },
  { key: 'audit', tour: 'admin', permission: CorePermission.AuditView, page: 'audit' },
  { key: 'email-log', tour: 'admin', permission: CorePermission.EmailLogView, page: 'email-log' },
  { key: 'settings', tour: 'admin', permission: CorePermission.IntegrationsEmailView, page: 'email-settings' },
  { key: 'captcha-settings', tour: 'admin', permission: CorePermission.IntegrationsCaptchaView, page: 'captcha-settings' },
  { key: 'geoip-settings', tour: 'admin', permission: CorePermission.IntegrationsGeoipView, page: 'geoip-settings' },
  { key: 'github-settings', tour: 'admin', permission: CorePermission.IntegrationsGithubView, page: 'github-settings' },
  { key: 'ai-settings', tour: 'admin', permission: CorePermission.IntegrationsAiView, page: 'ai-settings' },
  { key: 'problem-fix', tour: 'admin', permission: CorePermission.TicketsFixSettingsEdit, page: 'problem-report-settings' },
  { key: 'tour-settings', tour: 'admin', permission: CorePermission.TourSettingsView, page: 'tour-settings' },
  { key: 'problem-report-settings', tour: 'admin', permission: CorePermission.TicketsReportSettingsView, page: 'problem-report-settings' },
] as const satisfies readonly TourStepDef[];

export type TourStepKey = (typeof TOUR_STEPS)[number]['key'];
export const TOUR_STEP_KEYS = TOUR_STEPS.map((s) => s.key) as [TourStepKey, ...TourStepKey[]];

export function stepsOf(tour: TourId): readonly TourStepDef[] {
  return TOUR_STEPS.filter((s) => s.tour === tour);
}

/** The steps of the short tour: everything not marked as detail. */
export function isOverviewStep(key: string): boolean {
  return !tourStepDef(key)?.detail;
}

export function tourStepDef(key: string): TourStepDef | undefined {
  return TOUR_STEPS.find((s) => s.key === key);
}
