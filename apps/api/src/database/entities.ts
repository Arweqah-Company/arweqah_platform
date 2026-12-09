import { Role, RolePermission } from '../core/access/domain/role.entity';
import { ListSetting } from '../core/lists/domain/list-setting.entity';
import { RoleGroup } from '../core/access/domain/role-group.entity';
import { RoleGroupPermission } from '../core/access/domain/role-group-permission.entity';
import { RoleGroupRole } from '../core/access/domain/role-group-role.entity';
import { UserGroup } from '../core/access/domain/user-group.entity';
import { UserGroupMember } from '../core/access/domain/user-group-member.entity';
import { UserGroupPermission } from '../core/access/domain/user-group-permission.entity';
import { UserPermission } from '../core/access/domain/user-permission.entity';
import { UserRoleGroup } from '../core/access/domain/user-role-group.entity';
import { DisabledModule } from '../core/access/domain/disabled-module.entity';
import { PageVisibilityRule } from '../core/access/domain/page-visibility-rule.entity';
import { UserRole } from '../core/access/domain/user-role.entity';
import { AuditLog } from '../core/audit/domain/audit-log.entity';
import { Authenticator, AuthenticatorBackupCode, EnrollmentInvite } from '../core/auth/domain/authenticator.entities';
import { AllowedEmailDomain } from '../core/auth/domain/allowed-email-domain.entity';
import { SecuritySetting } from '../core/auth/domain/security-setting.entity';
import { AgentConversation, AgentMessage, AgentMessageFile } from '../core/agent/domain/entities/agent.entities';
import { TrustedDevice } from '../core/auth/domain/trusted-device.entity';
import { EmailLoginCode } from '../core/auth/domain/email-login-code.entity';
import { User } from '../core/auth/domain/user.entity';
import { StoredFile } from '../core/files/domain/stored-file.entity';
import { ConversationReaction } from '../core/reactions/domain/entities/conversation-reaction.entity';
import { OutboxMessage } from '../core/messaging/domain/outbox-message.entity';
import { ProcessedMessage } from '../core/messaging/domain/processed-message.entity';
import { ScheduledJob } from '../core/messaging/domain/scheduled-job.entity';
import { IntegrationProvider } from '../core/integrations/domain/entities/integration-provider.entity';
import { MessageTemplate } from '../core/templates/domain/entities/message-template.entity';
import { TemplateSetting } from '../core/templates/domain/entities/template-setting.entity';
import { EmailLog } from '../core/notifications/domain/email-log.entity';
import { Notification } from '../core/notifications/domain/notification.entity';
import { WorkflowInstance, WorkflowTransition } from '../core/workflow/domain/workflow-instance.entity';
import { Employee } from '../modules/employees/domain/entities/employee.entity';
import { EmployeeAssignment } from '../modules/employees/domain/entities/employee-assignment.entity';
import { EmployeeBasicRequest } from '../modules/employees/domain/entities/employee-basic-request.entity';
import { LOOKUP_ENTITIES } from '../modules/lookups/domain/entities/lookup.entities';
import { ORG_ENTITIES } from '../modules/org/domain/entities/org.entities';
import { TASK_ENTITIES } from '../modules/tasks/domain/entities/task.entities';
import { TASK_COMMENT_ENTITIES } from '../modules/tasks/domain/entities/task-comment.entities';
import { TOUR_ENTITIES } from '../modules/tour/domain/entities/tour.entities';
import { CAREER_ACKNOWLEDGEMENT_ENTITIES } from '../modules/career-profile/domain/entities/career-acknowledgement.entities';
import { CAREER_PROGRESS_ENTITIES } from '../modules/career-profile/domain/entities/career-progress.entities';
import { PERFORMANCE_EVALUATION_ENTITIES } from '../modules/performance/domain/entities/performance-evaluations.entities';
import { PERFORMANCE_CYCLE_ENTITIES } from '../modules/performance/domain/entities/performance-cycles.entities';
import { PERFORMANCE_MILESTONE_ENTITIES } from '../modules/performance/domain/entities/performance-milestones.entities';
import { PERFORMANCE_RESULT_ENTITIES } from '../modules/performance/domain/entities/performance-results.entities';
import { PERFORMANCE_REMINDER_ENTITIES } from '../modules/performance/domain/entities/performance-reminders.entities';
import { PERFORMANCE_TEMPLATE_ENTITIES } from '../modules/performance/domain/entities/performance-templates.entities';
import { CAREER_REQUEST_ENTITIES } from '../modules/career-profile/domain/entities/career-requests.entities';
import { CAREER_CONTENT_ENTITIES } from '../modules/career-profile/domain/entities/career-profile.entities';
import { NOTICE_ENTITIES } from '../modules/notices/domain/entities/notice.entities';
import { CLIENT_ENTITIES } from '../modules/clients/domain/entities/client.entity';
import { STAGE_LIST_ENTITIES } from '../modules/stage-lists/domain/entities/stage-template.entity';
import { PORTFOLIO_ENTITIES } from '../modules/portfolios/domain/entities/portfolio.entity';
import { PROJECT_ROLE_ENTITIES } from '../modules/project-roles/domain/entities/project-role.entity';
import { ProjectActivity } from '../modules/projects/domain/entities/project-activity.entity';
import { ProjectContract } from '../modules/projects/domain/entities/project-contract.entity';
import { ProjectStageCheck, ProjectStageExtraItem, ProjectStageSkip } from '../modules/projects/domain/entities/project-stage.entities';
import { ProjectStakeholder, ProjectStakeholderAccess } from '../modules/projects/domain/entities/project-stakeholder.entities';
import { ProjectRequestMessage, ProjectRequestMessageFile, ProjectRequestMessageLike } from '../modules/projects/domain/entities/project-request-message.entities';
import { ProjectPayment, ProjectPaymentDeliverable, ProjectPaymentDraftRevision, ProjectPaymentStep } from '../modules/projects/domain/entities/project-payment.entities';
import { ProjectOwnerInvitation, ProjectOwnerLink, ProjectOwnerShare, ProjectPortalAction, ProjectPortalRead, ProjectPortalSession } from '../modules/projects/domain/entities/project-owner-link.entities';
import { ProjectChangeEmail, ProjectChangeRequest, ProjectChangeRequestDeliverable } from '../modules/projects/domain/entities/project-change-request.entities';
import { ProjectBudgetLine } from '../modules/projects/domain/entities/project-budget-line.entity';
import { ProjectChangeItem, ProjectValueChange } from '../modules/projects/domain/entities/project-value-change.entities';
import { ProjectRecord } from '../modules/projects/domain/entities/project-record.entity';
import { ProjectReport, ProjectReportSettings } from '../modules/projects/domain/entities/project-report.entities';
import { ProjectSavedReport } from '../modules/projects/domain/entities/project-saved-report.entity';
import { ProjectThread, ProjectThreadMention, ProjectThreadMessage, ProjectThreadMessageFile, ProjectThreadRead } from '../modules/projects/domain/entities/project-thread.entities';
import { ProjectTarget, ProjectTargetMeasurement, ProjectTargetWork, ProjectTargetWorkUpdate } from '../modules/projects/domain/entities/project-target.entities';
import { ProjectRequest, ProjectRequestAction, ProjectRequestFile } from '../modules/projects/domain/entities/project-request.entities';
import { ProjectDocumentRequired, ProjectFileEntry } from '../modules/projects/domain/entities/project-file-entry.entity';
import { ProjectInvoiceSettings } from '../modules/projects/domain/entities/project-invoice-settings.entity';
import { ProjectPlanDraft } from '../modules/projects/domain/entities/project-plan-draft.entity';
import { ProjectPlanDependency } from '../modules/projects/domain/entities/project-plan-dependency.entity';
import { ProjectPlanItem } from '../modules/projects/domain/entities/project-plan-item.entity';
import { ProjectMember } from '../modules/projects/domain/entities/project-member.entity';
import { PROJECT_ENTITIES } from '../modules/projects/domain/entities/project.entity';
import { PROJECT_DOCUMENT_ENTITIES } from '../modules/project-documents/domain/entities/project-document-type.entity';
import { EXPENSE_ENTITIES } from '../modules/expense-items/domain/entities/expense-category.entity';
import { TicketRating } from '../modules/tickets/domain/entities/ticket-rating.entity';
import { TicketArchive, TicketSettings } from '../modules/tickets/domain/entities/ticket-archive.entities';
import { ProblemFixRun } from '../modules/tickets/domain/entities/problem-fix-run.entity';
import { ProblemFixSettings } from '../modules/tickets/domain/entities/problem-fix-settings.entity';
import { ProblemFixTicketType } from '../modules/tickets/domain/entities/problem-fix-ticket-type.entity';
import { ProblemReportSettings } from '../modules/tickets/domain/entities/problem-report-settings.entity';
import { TICKET_ENTITIES } from '../modules/tickets/domain/entities/ticket.entities';

/**
 * Every TypeORM entity, listed explicitly (no file globs) so the app, the CLI and
 * the test runner load exactly the same classes. Add new module entities here.
 */
export const ENTITIES = [
  User,
  TrustedDevice,
  EmailLoginCode,
  AllowedEmailDomain,
  SecuritySetting,
  AgentConversation,
  AgentMessage,
  AgentMessageFile,
  Authenticator,
  AuthenticatorBackupCode,
  EnrollmentInvite,
  Role,
  RolePermission,
  UserRole,
  PageVisibilityRule,
  DisabledModule,
  RoleGroup,
  RoleGroupRole,
  RoleGroupPermission,
  UserGroup,
  UserGroupMember,
  UserGroupPermission,
  UserRoleGroup,
  UserPermission,
  ListSetting,
  AuditLog,
  StoredFile,
  ConversationReaction,
  OutboxMessage,
  ProcessedMessage,
  ScheduledJob,
  Notification,
  EmailLog,
  IntegrationProvider,
  MessageTemplate,
  TemplateSetting,
  WorkflowInstance,
  WorkflowTransition,
  ...LOOKUP_ENTITIES,
  ...ORG_ENTITIES,
  ...TICKET_ENTITIES,
  ProblemReportSettings,
  TicketArchive,
  TicketRating,
  TicketSettings,
  ProblemFixSettings,
  ProblemFixTicketType,
  ProblemFixRun,
  ...NOTICE_ENTITIES,
  ...CLIENT_ENTITIES,
  ...PROJECT_DOCUMENT_ENTITIES,
  ...STAGE_LIST_ENTITIES,
  ...PORTFOLIO_ENTITIES,
  ...PROJECT_ROLE_ENTITIES,
  ...PROJECT_ENTITIES,
  ProjectContract,
  ProjectMember,
  ProjectActivity,
  ProjectStageCheck,
  ProjectStageSkip,
  ProjectStageExtraItem,
  ProjectStakeholder,
  ProjectStakeholderAccess,
  ProjectFileEntry,
  ProjectBudgetLine,
  ProjectRecord,
  ProjectReport,
  ProjectReportSettings,
  ProjectSavedReport,
  ProjectThread,
  ProjectThreadMessage,
  ProjectThreadMessageFile,
  ProjectThreadMention,
  ProjectThreadRead,
  ProjectTarget,
  ProjectTargetWork,
  ProjectTargetWorkUpdate,
  ProjectTargetMeasurement,
  ProjectChangeRequest,
  ProjectChangeRequestDeliverable,
  ProjectChangeEmail,
  ProjectChangeItem,
  ProjectValueChange,
  ProjectOwnerLink,
  ProjectOwnerShare,
  ProjectPortalSession,
  ProjectPortalAction,
  ProjectPortalRead,
  ProjectOwnerInvitation,
  ProjectPayment,
  ProjectPaymentDeliverable,
  ProjectPaymentStep,
  ProjectPaymentDraftRevision,
  ProjectRequest,
  ProjectRequestAction,
  ProjectRequestFile,
  ProjectRequestMessage,
  ProjectRequestMessageFile,
  ProjectRequestMessageLike,
  ProjectDocumentRequired,
  ProjectInvoiceSettings,
  ProjectPlanItem,
  ProjectPlanDependency,
  ProjectPlanDraft,
  ...EXPENSE_ENTITIES,
  ...TASK_ENTITIES,
  ...TASK_COMMENT_ENTITIES,
  ...TOUR_ENTITIES,
  ...CAREER_CONTENT_ENTITIES,
  ...CAREER_ACKNOWLEDGEMENT_ENTITIES,
  ...CAREER_PROGRESS_ENTITIES,
  ...CAREER_REQUEST_ENTITIES,
  ...PERFORMANCE_TEMPLATE_ENTITIES,
  ...PERFORMANCE_CYCLE_ENTITIES,
  ...PERFORMANCE_EVALUATION_ENTITIES,
  ...PERFORMANCE_REMINDER_ENTITIES,
  ...PERFORMANCE_RESULT_ENTITIES,
  ...PERFORMANCE_MILESTONE_ENTITIES,
  Employee,
  EmployeeAssignment,
  EmployeeBasicRequest,
];
