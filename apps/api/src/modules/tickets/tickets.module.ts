import { TemplateRegistry } from '../../core/templates/application/services/template-registry';
import { TICKET_TEMPLATES } from './application/messages/ticket-templates';
import { Global, Module, OnModuleInit } from '@nestjs/common';
import { AdminModeEligibility } from '../../core/access/application/admin-mode-eligibility';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { OrgNodeDependentsPort } from '../org/domain/contracts/org-node-dependents.port';
import { OrgModule } from '../org/org.module';
import { TasksModule } from '../tasks/tasks.module';
import { TicketTasksService } from './application/services/ticket-tasks.service';
import { TicketTasksController } from './presentation/controllers/ticket-tasks.controller';
import { ProblemFixMachineService } from './application/services/problem-fix-machine.service';
import { ProblemFixNotifier } from './application/services/problem-fix-notifier.service';
import { ProblemFixSettingsService } from './application/services/problem-fix-settings.service';
import { ProblemFixTicketOutcome } from './application/services/problem-fix-ticket-outcome.service';
import { ProblemFixService } from './application/services/problem-fix.service';
import { ProblemFixRepository } from './domain/contracts/problem-fix.repository';
import { ProblemFixJobs } from './infrastructure/jobs/problem-fix.job';
import { TypeOrmProblemFixRepository } from './infrastructure/repositories/typeorm-problem-fix.repository';
import { ProblemFixController, ProblemFixMachineController, ProblemFixSettingsController } from './presentation/controllers/problem-fixes.controller';
import { ProblemReportAnalyzer } from './application/services/problem-report-analyzer.service';
import { ProblemReportSettingsService } from './application/services/problem-report-settings.service';
import { ProblemReportService } from './application/services/problem-report.service';
import { ProblemReportThrottle } from './application/services/problem-report-throttle';
import { ProblemReportRepository } from './domain/contracts/problem-report.repository';
import { TypeOrmProblemReportRepository } from './infrastructure/repositories/typeorm-problem-report.repository';
import { ProblemReportSettingsController, ProblemReportsController } from './presentation/controllers/problem-reports.controller';
import { TicketCatalogService } from './application/services/ticket-catalog.service';
import { TicketFiguresService } from './application/services/ticket-figures.service';
import { TicketFiguresReportService } from './application/services/ticket-figures-report.service';
import { TicketDeleteService } from './application/services/ticket-delete.service';
import { TicketReassignService } from './application/services/ticket-reassign.service';
import { TicketHandlerChoiceService } from './application/services/ticket-handler-choice.service';
import { TicketLifecycleService } from './application/services/ticket-lifecycle.service';
import { TicketNotifier } from './application/services/ticket-notifier.service';
import { TicketSummaryService } from './application/services/ticket-summary.service';
import { TicketSetupService } from './application/services/ticket-setup.service';
import { TicketReactionsService } from './application/services/ticket-reactions.service';
import { TicketReplyEditService } from './application/services/ticket-reply-edit.service';
import { TicketReplyDeleteService } from './application/services/ticket-reply-delete.service';
import { TicketsService } from './application/services/tickets.service';
import { TicketAccessPolicy } from './application/policies/ticket-access.policy';
import { TicketReplyPolicy } from './application/policies/ticket-reply.policy';
import { TicketReplyNotices } from './application/services/ticket-reply-notices.service';
import { TicketTransformer } from './application/transformers/ticket.transformer';
import { TicketDeskRepository } from './domain/contracts/ticket-desk.repository';
import { TicketDirectory } from './domain/contracts/ticket-directory.port';
import { TicketFiguresRepository } from './domain/contracts/ticket-figures.repository';
import { TicketRepository } from './domain/contracts/ticket.repository';
import { TicketSummaryRepository } from './domain/contracts/ticket-summary.repository';
import { TICKET_PERMISSIONS } from './domain/permissions/tickets.permissions';
import { TicketOrgNodeDependentsAdapter } from './infrastructure/adapters/org-node-dependents.adapter';
import { TicketJobs } from './infrastructure/jobs/ticket-auto-close.job';
import { TypeOrmTicketDeskRepository } from './infrastructure/repositories/typeorm-ticket-desk.repository';
import { TypeOrmTicketDirectory } from './infrastructure/repositories/typeorm-ticket-directory';
import { TypeOrmTicketFiguresRepository } from './infrastructure/repositories/typeorm-ticket-figures.repository';
import { TypeOrmTicketSummaryRepository } from './infrastructure/repositories/typeorm-ticket-summary.repository';
import { TypeOrmTicketRepository } from './infrastructure/repositories/typeorm-ticket.repository';
import { TicketFiguresController } from './presentation/controllers/ticket-figures.controller';
import { TicketSetupController } from './presentation/controllers/ticket-setup.controller';
import { TicketSummaryController } from './presentation/controllers/ticket-summary.controller';
import { TicketsController } from './presentation/controllers/tickets.controller';
import { TicketArchiveController, TicketArchiveSettingsController } from './presentation/controllers/ticket-archive.controller';
import { TicketArchiveService } from './application/services/ticket-archive.service';
import { TicketRatingRepository } from './domain/contracts/ticket-rating.repository';
import { TypeOrmTicketRatingRepository } from './infrastructure/repositories/typeorm-ticket-rating.repository';
import { TicketArchiveRepository } from './domain/contracts/ticket-archive.repository';
import { TypeOrmTicketArchiveRepository } from './infrastructure/repositories/typeorm-ticket-archive.repository';

/**
 * Tickets: employees send requests to departments; the department's assignee and manager answer and close them.
 * Global so the org module can ask OrgNodeDependentsPort which units are in use without importing this module.
 */
@Global()
@Module({
  imports: [OrgModule, TasksModule],
  // The fixed paths (setup, figures, my summary) are registered before `tickets/:id`.
  controllers: [ProblemReportsController, ProblemReportSettingsController, ProblemFixController, ProblemFixSettingsController, ProblemFixMachineController, TicketSetupController, TicketFiguresController, TicketSummaryController, TicketArchiveSettingsController, TicketArchiveController, TicketTasksController, TicketsController],
  providers: [
    TicketsService,
    TicketTasksService,
    TicketArchiveService,
    { provide: TicketArchiveRepository, useClass: TypeOrmTicketArchiveRepository },
    { provide: TicketRatingRepository, useClass: TypeOrmTicketRatingRepository },
    ProblemReportService,
    ProblemReportSettingsService,
    ProblemReportAnalyzer,
    ProblemReportThrottle,
    ProblemFixService,
    ProblemFixSettingsService,
    ProblemFixMachineService,
    ProblemFixNotifier,
    ProblemFixTicketOutcome,
    ProblemFixJobs,
    { provide: ProblemFixRepository, useClass: TypeOrmProblemFixRepository },
    TicketLifecycleService,
    TicketReassignService,
    TicketHandlerChoiceService,
    TicketDeleteService,
    TicketSetupService,
    TicketCatalogService,
    TicketFiguresService,
    TicketFiguresReportService,
    TicketSummaryService,
    TicketNotifier,
    TicketAccessPolicy,
    TicketReplyPolicy,
    TicketReplyNotices,
    TicketReplyEditService,
    TicketReplyDeleteService,
    TicketReactionsService,
    TicketTransformer,
    TicketJobs,
    { provide: TicketRepository, useClass: TypeOrmTicketRepository },
    { provide: ProblemReportRepository, useClass: TypeOrmProblemReportRepository },
    { provide: TicketDeskRepository, useClass: TypeOrmTicketDeskRepository },
    { provide: TicketSummaryRepository, useClass: TypeOrmTicketSummaryRepository },
    { provide: TicketFiguresRepository, useClass: TypeOrmTicketFiguresRepository },
    { provide: TicketDirectory, useClass: TypeOrmTicketDirectory },
    { provide: OrgNodeDependentsPort, useClass: TicketOrgNodeDependentsAdapter },
  ],
  exports: [TicketLifecycleService, OrgNodeDependentsPort],
})
export class TicketsModule implements OnModuleInit {
  constructor(
    private readonly catalog: PermissionCatalog,
    private readonly eligibility: AdminModeEligibility,
    private readonly directory: TicketDirectory,
    private readonly templates: TemplateRegistry,
  ) {}

  onModuleInit(): void {
    this.catalog.register(TICKET_PERMISSIONS);
    this.templates.register(TICKET_TEMPLATES);
    // A manager of a department may use admin mode to set up its tickets.
    this.eligibility.register(async (ctx) => (await this.directory.managedDepartmentIds(ctx.userId)).length > 0);
  }
}
