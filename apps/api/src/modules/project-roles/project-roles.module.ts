import { forwardRef, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { ProjectRolesDefaultsService } from './application/services/project-roles-defaults.service';
import { ProjectRolesService } from './application/services/project-roles.service';
import { ProjectRoleUsagePort } from './domain/contracts/project-role-usage.port';
import { ProjectRoleRepository } from './domain/contracts/project-role.repository';
import { ProjectRole, ProjectRoleKey } from './domain/entities/project-role.entity';
import { PROJECT_ROLE_PERMISSIONS } from './domain/permissions/project-roles.permissions';
import { ProjectRoleUsageAdapter } from '../projects/infrastructure/adapters/project-role-usage.adapter';
import { ProjectsModule } from '../projects/projects.module';
import { TypeOrmProjectRoleRepository } from './infrastructure/repositories/typeorm-project-role.repository';
import { ProjectRolesController } from './presentation/controllers/project-roles.controller';

/** The roles granted per project to team members: the «Roles and permissions» page of the project management menu. */
@Module({
  imports: [TypeOrmModule.forFeature([ProjectRole, ProjectRoleKey]), forwardRef(() => ProjectsModule)],
  controllers: [ProjectRolesController],
  providers: [
    ProjectRolesService,
    ProjectRolesDefaultsService,
    { provide: ProjectRoleRepository, useClass: TypeOrmProjectRoleRepository },
    { provide: ProjectRoleUsagePort, useExisting: ProjectRoleUsageAdapter },
  ],
  exports: [ProjectRolesService, ProjectRolesDefaultsService],
})
export class ProjectRolesModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(PROJECT_ROLE_PERMISSIONS);
  }
}
