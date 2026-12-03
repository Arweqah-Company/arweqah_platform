import { forwardRef, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '../../core/access/access.module';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { ClientsModule } from '../clients/clients.module';
import { PortfoliosModule } from '../portfolios/portfolios.module';
import { ProjectsService } from './application/services/projects.service';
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
  imports: [TypeOrmModule.forFeature([Project, ProjectContract]), AccessModule, forwardRef(() => ClientsModule), forwardRef(() => PortfoliosModule)],
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectClientsUsageAdapter, ProjectPortfolioStatsAdapter, { provide: ProjectRepository, useClass: TypeOrmProjectRepository }, { provide: ProjectContractRepository, useClass: TypeOrmProjectContractRepository }],
  exports: [ProjectClientsUsageAdapter, ProjectPortfolioStatsAdapter],
})
export class ProjectsModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(PROJECT_PERMISSIONS);
  }
}
