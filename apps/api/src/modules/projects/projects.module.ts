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
  imports: [TypeOrmModule.forFeature([Project, ProjectContract, ProjectMember, ProjectActivity, ProjectStageCheck, ProjectStageSkip, ProjectStageExtraItem, ProjectStakeholder, ProjectStakeholderAccess, ProjectFileEntry, ProjectDocumentRequired, ProjectInvoiceSettings, ProjectPlanItem, ProjectPlanDependency, ProjectPlanDraft]), AccessModule, forwardRef(() => ClientsModule), forwardRef(() => PortfoliosModule), forwardRef(() => ProjectRolesModule), StageListsModule, ProjectDocumentsModule],
  controllers: [ProjectsController, ProjectTeamController, ProjectStagesController, ProjectStakeholdersController, ProjectFilesController, ProjectSettingsController, ProjectPlanController],
  providers: [ProjectsService, ProjectTeamGrantsProvider, ProjectPlanService, ProjectBaselineService, { provide: ProjectPlanRepository, useClass: TypeOrmProjectPlanRepository }, ProjectAuditService, ProjectSettingsService, { provide: ProjectInvoiceSettingsRepository, useClass: TypeOrmProjectInvoiceSettingsRepository }, ProjectFilesService, { provide: ProjectFileRepository, useClass: TypeOrmProjectFileRepository }, ProjectStakeholdersService, { provide: ProjectStakeholderRepository, useClass: TypeOrmProjectStakeholderRepository }, ProjectStagesService, { provide: ProjectStageRepository, useClass: TypeOrmProjectStageRepository }, { provide: ProjectStageEvidencePort, useClass: ProjectStageEvidenceAdapter }, ProjectTeamService, ProjectAccessService, ProjectActivityService, ProjectRoleUsageAdapter, { provide: ProjectMemberRepository, useClass: TypeOrmProjectMemberRepository }, { provide: ProjectActivityRepository, useClass: TypeOrmProjectActivityRepository }, ProjectClientsUsageAdapter, ProjectPortfolioStatsAdapter, { provide: ProjectRepository, useClass: TypeOrmProjectRepository }, { provide: ProjectContractRepository, useClass: TypeOrmProjectContractRepository }],
  exports: [ProjectClientsUsageAdapter, ProjectPortfolioStatsAdapter, ProjectRoleUsageAdapter],
})
export class ProjectsModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(PROJECT_PERMISSIONS);
  }
}
