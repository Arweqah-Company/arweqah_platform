import { forwardRef, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '../../core/access/access.module';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { ProjectRolesModule } from '../project-roles/project-roles.module';
import { ProjectDocumentsModule } from '../project-documents/project-documents.module';
import { StageListsModule } from '../stage-lists/stage-lists.module';
import { ClientsModule } from '../clients/clients.module';
import { PortfoliosModule } from '../portfolios/portfolios.module';
import { ProjectAuditService } from './application/services/project-audit.service';
import { ProjectAccessService } from './application/services/project-access.service';
import { ProjectActivityService } from './application/services/project-activity.service';
import { ProjectStakeholdersService } from './application/services/project-stakeholders.service';
import { ExpenseItemsModule } from '../expense-items/expense-items.module';
import { ProjectExpenseUsageAdapter } from './infrastructure/adapters/project-expense-usage.adapter';
import { ProjectChangesService } from './application/services/project-changes.service';
import { ProjectContractService } from './application/services/project-contract.service';
import { ProjectChangeRepository } from './domain/contracts/project-change.repository';
import { ProjectChangeEmailController } from './presentation/controllers/project-change-email.controller';
import { ChangeEmailDeps, ProjectChangeEmailService } from './application/services/project-change-email.service';
import { ProjectOwnerLink, ProjectOwnerInvitation, ProjectOwnerShare, ProjectPortalAction, ProjectPortalRead, ProjectPortalSession } from './domain/entities/project-owner-link.entities';
import { ProjectOwnerLinkRepository } from './domain/contracts/project-owner-link.repository';
import { TypeOrmProjectOwnerLinkRepository } from './infrastructure/repositories/typeorm-project-owner-link.repository';
import { ProjectPortalRepository } from './domain/contracts/project-portal.repository';
import { TypeOrmProjectPortalRepository } from './infrastructure/repositories/typeorm-project-portal.repository';
import { PortalAuthService } from './application/services/portal-auth.service';
import { PortalLoginThrottle } from './application/services/portal-login-throttle';
import { PortalController } from './presentation/controllers/portal.controller';
import { PortalActController } from './presentation/controllers/portal-act.controller';
import { PortalActionsService } from './application/services/portal-actions.service';
import { PortalActionNoticeService } from './application/services/portal-action-notice.service';
import { PortalActionNoticeConsumer } from './infrastructure/jobs/portal-action-notice.consumer';
import { ProjectOwnerInvitationController } from './presentation/controllers/project-owner-invitation.controller';
import { ProjectOwnerInvitationService } from './application/services/project-owner-invitation.service';
import { TypeOrmProjectOwnerInvitationRepository } from './infrastructure/repositories/typeorm-project-owner-invitation.repository';
import { ProjectOwnerInvitationRepository } from './domain/contracts/project-owner-invitation.repository';
import { PortalPreviewController } from './presentation/controllers/portal-preview.controller';
import { PortalPreviewService } from './application/services/portal-preview.service';
import { PortalReadController } from './presentation/controllers/portal-read.controller';
import { PortalReadService } from './application/services/portal-read.service';
import { OwnerUpdateMailConsumer } from './infrastructure/jobs/owner-update-mail.consumer';
import { OwnerUpdateMailService } from './application/services/owner-update-mail.service';
import { OwnerUpdateNotifier } from './application/services/owner-update-notifier.service';
import { PortalMessagesService } from './application/services/portal-messages.service';
import { PortalRequestsReadService } from './application/services/portal-requests-read.service';
import { PortalGuard } from './application/policies/portal.guard';
import { ProjectOwnerLinkService } from './application/services/project-owner-link.service';
import { ProjectOwnerLinkController } from './presentation/controllers/project-owner-link.controller';
import { ProjectChangeEmailRepository } from './domain/contracts/project-change-email.repository';
import { TypeOrmProjectChangeEmailRepository } from './infrastructure/repositories/typeorm-project-change-email.repository';
import { ProjectChangeEmail, ProjectChangeRequest, ProjectChangeRequestDeliverable } from './domain/entities/project-change-request.entities';
import { TypeOrmProjectChangeRepository } from './infrastructure/repositories/typeorm-project-change.repository';
import { ProjectPaymentPathService } from './application/services/project-payment-path.service';
import { ProjectPaymentStepRepository } from './domain/contracts/project-payment-step.repository';
import { TypeOrmProjectPaymentStepRepository } from './infrastructure/repositories/typeorm-project-payment-step.repository';
import { ProjectPaymentPathController } from './presentation/controllers/project-payment-path.controller';
import { ProjectPaymentsService } from './application/services/project-payments.service';
import { ProjectPaymentRepository } from './domain/contracts/project-payment.repository';
import { ProjectPayment, ProjectPaymentDeliverable, ProjectPaymentDraftRevision, ProjectPaymentStep } from './domain/entities/project-payment.entities';
import { TypeOrmProjectPaymentRepository } from './infrastructure/repositories/typeorm-project-payment.repository';
import { ProjectPaymentsController } from './presentation/controllers/project-payments.controller';
import { ProjectContractController } from './presentation/controllers/project-contract.controller';
import { ProjectCostsService } from './application/services/project-costs.service';
import { ProjectBudgetRepository } from './domain/contracts/project-budget.repository';
import { ProjectBudgetLine } from './domain/entities/project-budget-line.entity';
import { TypeOrmProjectBudgetRepository } from './infrastructure/repositories/typeorm-project-budget.repository';
import { ProjectCostsController } from './presentation/controllers/project-costs.controller';
import { ProjectRequest, ProjectRequestAction, ProjectRequestFile } from './domain/entities/project-request.entities';
import { ProjectRequestMessagesService } from './application/services/project-request-messages.service';
import { ProjectRequestMessageRepository } from './domain/contracts/project-request-message.repository';
import { ProjectRequestMessage, ProjectRequestMessageFile, ProjectRequestMessageLike } from './domain/entities/project-request-message.entities';
import { TypeOrmProjectRequestMessageRepository } from './infrastructure/repositories/typeorm-project-request-message.repository';
import { ProjectRequestMessagesController } from './presentation/controllers/project-request-messages.controller';
import { ProjectRequestRemindersService } from './application/services/project-request-reminders.service';
import { ProjectRequestRemindersJob } from './infrastructure/jobs/project-request-reminders.job';
import { ProjectRequestsService } from './application/services/project-requests.service';
import { ProjectRequestRepository } from './domain/contracts/project-request.repository';
import { TypeOrmProjectRequestRepository } from './infrastructure/repositories/typeorm-project-request.repository';
import { ProjectRequestsController } from './presentation/controllers/project-requests.controller';
import { ProjectFilesService } from './application/services/project-files.service';
import { ProjectBaselineService } from './application/services/project-baseline.service';
import { ProjectPlanService } from './application/services/project-plan.service';
import { ProjectSettingsService } from './application/services/project-settings.service';
import { ProjectStagesService } from './application/services/project-stages.service';
import { ProjectTeamService } from './application/services/project-team.service';
import { ProjectsService } from './application/services/projects.service';
import { ProjectActivityRepository } from './domain/contracts/project-activity.repository';
import { ProjectStakeholderRepository } from './domain/contracts/project-stakeholder.repository';
import { ProjectFileRepository } from './domain/contracts/project-file.repository';
import { ProjectPlanRepository } from './domain/contracts/project-plan.repository';
import { ProjectInvoiceSettingsRepository } from './domain/contracts/project-invoice-settings.repository';
import { ProjectStageEvidencePort } from './domain/contracts/project-stage-evidence.port';
import { ProjectStageRepository } from './domain/contracts/project-stage.repository';
import { ProjectMemberRepository } from './domain/contracts/project-member.repository';
import { ProjectActivity } from './domain/entities/project-activity.entity';
import { ProjectDocumentRequired, ProjectFileEntry } from './domain/entities/project-file-entry.entity';
import { ProjectPlanDraft } from './domain/entities/project-plan-draft.entity';
import { ProjectPlanDependency } from './domain/entities/project-plan-dependency.entity';
import { ProjectPlanItem } from './domain/entities/project-plan-item.entity';
import { ProjectInvoiceSettings } from './domain/entities/project-invoice-settings.entity';
import { ProjectStakeholder, ProjectStakeholderAccess } from './domain/entities/project-stakeholder.entities';
import { ProjectStageCheck, ProjectStageExtraItem, ProjectStageSkip } from './domain/entities/project-stage.entities';
import { ProjectMember } from './domain/entities/project-member.entity';
import { ProjectStageEvidenceAdapter } from './infrastructure/adapters/project-stage-evidence.adapter';
import { TypeOrmProjectStakeholderRepository } from './infrastructure/repositories/typeorm-project-stakeholder.repository';
import { ProjectStakeholdersController } from './presentation/controllers/project-stakeholders.controller';
import { TypeOrmProjectFileRepository } from './infrastructure/repositories/typeorm-project-file.repository';
import { ProjectFilesController } from './presentation/controllers/project-files.controller';
import { TypeOrmProjectPlanRepository } from './infrastructure/repositories/typeorm-project-plan.repository';
import { ProjectPlanController } from './presentation/controllers/project-plan.controller';
import { TypeOrmProjectInvoiceSettingsRepository } from './infrastructure/repositories/typeorm-project-invoice-settings.repository';
import { ProjectSettingsController } from './presentation/controllers/project-settings.controller';
import { TypeOrmProjectStageRepository } from './infrastructure/repositories/typeorm-project-stage.repository';
import { ProjectStagesController } from './presentation/controllers/project-stages.controller';
import { ProjectTeamGrantsProvider } from './infrastructure/adapters/project-team-grants.provider';
import { ProjectRoleUsageAdapter } from './infrastructure/adapters/project-role-usage.adapter';
import { TypeOrmProjectActivityRepository } from './infrastructure/repositories/typeorm-project-activity.repository';
import { TypeOrmProjectMemberRepository } from './infrastructure/repositories/typeorm-project-member.repository';
import { ProjectTeamController } from './presentation/controllers/project-team.controller';
import { ProjectContractRepository } from './domain/contracts/project-contract.repository';
import { ProjectRepository } from './domain/contracts/project.repository';
import { ProjectContract } from './domain/entities/project-contract.entity';
import { Project } from './domain/entities/project.entity';
import { PROJECT_PERMISSIONS } from './domain/permissions/projects.permissions';
import { ProjectClientsUsageAdapter } from './infrastructure/adapters/project-clients-usage.adapter';
import { ProjectPortfolioStatsAdapter } from './infrastructure/adapters/project-portfolio-stats.adapter';
import { TypeOrmProjectContractRepository } from './infrastructure/repositories/typeorm-project-contract.repository';
import { TypeOrmProjectRepository } from './infrastructure/repositories/typeorm-project.repository';
import { ProjectsController } from './presentation/controllers/projects.controller';

/** The projects: the «Projects» page of the project management menu (phase 1: the list and the form; the interior comes in phase 2). It answers the clients and portfolios modules about their projects. */
@Module({
  imports: [TypeOrmModule.forFeature([Project, ProjectContract, ProjectMember, ProjectActivity, ProjectStageCheck, ProjectStageSkip, ProjectStageExtraItem, ProjectStakeholder, ProjectStakeholderAccess, ProjectFileEntry, ProjectDocumentRequired, ProjectInvoiceSettings, ProjectPlanItem, ProjectPlanDependency, ProjectPlanDraft, ProjectRequest, ProjectRequestAction, ProjectRequestFile, ProjectRequestMessage, ProjectRequestMessageFile, ProjectRequestMessageLike, ProjectBudgetLine, ProjectChangeRequest, ProjectChangeRequestDeliverable, ProjectChangeEmail, ProjectOwnerLink, ProjectOwnerShare, ProjectPortalSession, ProjectPortalAction, ProjectPortalRead, ProjectOwnerInvitation, ProjectPayment, ProjectPaymentDeliverable, ProjectPaymentStep, ProjectPaymentDraftRevision]), AccessModule, forwardRef(() => ExpenseItemsModule), forwardRef(() => ClientsModule), forwardRef(() => PortfoliosModule), forwardRef(() => ProjectRolesModule), StageListsModule, ProjectDocumentsModule],
  controllers: [PortalController, PortalPreviewController, ProjectOwnerInvitationController, PortalReadController, PortalActController, ProjectOwnerLinkController, ProjectChangeEmailController, ProjectsController, ProjectTeamController, ProjectStagesController, ProjectStakeholdersController, ProjectFilesController, ProjectRequestsController, ProjectRequestMessagesController, ProjectCostsController, ProjectContractController, ProjectPaymentsController, ProjectPaymentPathController, ProjectSettingsController, ProjectPlanController],
  providers: [ProjectsService, PortalPreviewService, ProjectOwnerInvitationService, { provide: ProjectOwnerInvitationRepository, useClass: TypeOrmProjectOwnerInvitationRepository }, PortalActionsService, PortalActionNoticeService, PortalActionNoticeConsumer, PortalReadService, PortalRequestsReadService, PortalMessagesService, OwnerUpdateNotifier, OwnerUpdateMailService, OwnerUpdateMailConsumer, PortalAuthService, PortalLoginThrottle, PortalGuard, { provide: ProjectPortalRepository, useClass: TypeOrmProjectPortalRepository }, ProjectOwnerLinkService, { provide: ProjectOwnerLinkRepository, useClass: TypeOrmProjectOwnerLinkRepository }, ProjectChangeEmailService, ChangeEmailDeps, { provide: ProjectChangeEmailRepository, useClass: TypeOrmProjectChangeEmailRepository }, ProjectContractService, ProjectPaymentsService, ProjectPaymentPathService, { provide: ProjectPaymentStepRepository, useClass: TypeOrmProjectPaymentStepRepository }, { provide: ProjectPaymentRepository, useClass: TypeOrmProjectPaymentRepository }, ProjectChangesService, { provide: ProjectChangeRepository, useClass: TypeOrmProjectChangeRepository }, ProjectExpenseUsageAdapter, ProjectCostsService, { provide: ProjectBudgetRepository, useClass: TypeOrmProjectBudgetRepository }, ProjectRequestsService, ProjectRequestRemindersService, ProjectRequestRemindersJob, ProjectRequestMessagesService, { provide: ProjectRequestMessageRepository, useClass: TypeOrmProjectRequestMessageRepository }, { provide: ProjectRequestRepository, useClass: TypeOrmProjectRequestRepository }, ProjectTeamGrantsProvider, ProjectPlanService, ProjectBaselineService, { provide: ProjectPlanRepository, useClass: TypeOrmProjectPlanRepository }, ProjectAuditService, ProjectSettingsService, { provide: ProjectInvoiceSettingsRepository, useClass: TypeOrmProjectInvoiceSettingsRepository }, ProjectFilesService, { provide: ProjectFileRepository, useClass: TypeOrmProjectFileRepository }, ProjectStakeholdersService, { provide: ProjectStakeholderRepository, useClass: TypeOrmProjectStakeholderRepository }, ProjectStagesService, { provide: ProjectStageRepository, useClass: TypeOrmProjectStageRepository }, { provide: ProjectStageEvidencePort, useClass: ProjectStageEvidenceAdapter }, ProjectTeamService, ProjectAccessService, ProjectActivityService, ProjectRoleUsageAdapter, { provide: ProjectMemberRepository, useClass: TypeOrmProjectMemberRepository }, { provide: ProjectActivityRepository, useClass: TypeOrmProjectActivityRepository }, ProjectClientsUsageAdapter, ProjectPortfolioStatsAdapter, { provide: ProjectRepository, useClass: TypeOrmProjectRepository }, { provide: ProjectContractRepository, useClass: TypeOrmProjectContractRepository }],
  exports: [ProjectExpenseUsageAdapter, ProjectClientsUsageAdapter, ProjectPortfolioStatsAdapter, ProjectRoleUsageAdapter],
})
export class ProjectsModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(PROJECT_PERMISSIONS);
  }
}
