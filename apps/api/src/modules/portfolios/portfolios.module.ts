import { forwardRef, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { AccessModule } from '../../core/access/access.module';
import { OrgModule } from '../org/org.module';
import { PortfoliosService } from './application/services/portfolios.service';
import { PortfolioProjectsPort } from './domain/contracts/portfolio-projects.port';
import { PortfolioRepository } from './domain/contracts/portfolio.repository';
import { Portfolio, PortfolioExtraManager } from './domain/entities/portfolio.entity';
import { PORTFOLIO_PERMISSIONS } from './domain/permissions/portfolios.permissions';
import { ProjectPortfolioStatsAdapter } from '../projects/infrastructure/adapters/project-portfolio-stats.adapter';
import { ProjectsModule } from '../projects/projects.module';
import { TypeOrmPortfolioRepository } from './infrastructure/repositories/typeorm-portfolio.repository';
import { PortfoliosController } from './presentation/controllers/portfolios.controller';

/** Org units designated as portfolios, with their heads and extra managers: the «Portfolios» page of the project management menu. */
@Module({
  imports: [TypeOrmModule.forFeature([Portfolio, PortfolioExtraManager]), OrgModule, AccessModule, forwardRef(() => ProjectsModule)],
  controllers: [PortfoliosController],
  providers: [
    PortfoliosService,
    { provide: PortfolioRepository, useClass: TypeOrmPortfolioRepository },
    { provide: PortfolioProjectsPort, useExisting: ProjectPortfolioStatsAdapter },
  ],
  exports: [PortfoliosService],
})
export class PortfoliosModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(PORTFOLIO_PERMISSIONS);
  }
}
