import { Global, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AbilityFactory } from './application/ability.factory';
import { AccessExceptionsService } from './application/access-exceptions.service';
import { AutoRolesService } from './application/auto-roles.service';
import { JobTitleRolesService } from './application/job-title-roles.service';
import { AdminModeEligibility } from './application/admin-mode-eligibility';
import { AdminModeService } from './application/admin-mode.service';
import { ImpersonationService } from './application/impersonation.service';
import { ImpersonationRepository } from './domain/impersonation.repository';
import { SessionSwitcher } from './domain/session-switcher';
import { BetterAuthSessionSwitcher } from './infrastructure/better-auth-session-switcher';
import { TypeOrmImpersonationRepository } from './infrastructure/typeorm-impersonation.repository';
import { ImpersonationController } from './presentation/impersonation.controller';
import { PermissionHoldersService } from './application/permission-holders.service';
import { AccessContextService } from './application/access-context.service';
import { PageVisibilityService } from './application/page-visibility.service';
import { MyAccessService } from './application/my-access.service';
import { ProfileService } from './application/profile.service';
import { ImplicitGrantsRegistry } from './application/implicit-grants.registry';
import { PermissionCatalog } from './application/permission-catalog';
import { PermissionTargetsService } from './application/permission-targets.service';
import { RoleGroupsService } from './application/role-groups.service';
import { PeopleLookupService } from './application/people-lookup.service';
import { UserGroupsService } from './application/user-groups.service';
import { RolesService } from './application/roles.service';
import { UserAccessService } from './application/user-access.service';
import { ACCESS_PERMISSIONS } from './domain/access.permissions';
import { RoleRepository, UserAccessRepository } from './domain/access.repository';
import { PermissionTargetRepository } from './domain/permission-target.repository';
import { RoleGroupRepository } from './domain/role-group.repository';
import { UserGroupRepository } from './domain/user-group.repository';
import { TypeOrmPermissionTargetRepository } from './infrastructure/typeorm-permission-target.repository';
import { TypeOrmUserGroupRepository } from './infrastructure/typeorm-user-group.repository';
import { PermissionTargetsController } from './presentation/permission-targets.controller';
import { UserGroupsController } from './presentation/user-groups.controller';
import { TypeOrmRoleGroupRepository } from './infrastructure/typeorm-role-group.repository';
import { RoleGroupsController } from './presentation/role-groups.controller';
import { AdminModeRepository } from './domain/admin-mode.repository';
import { PageVisibilityRepository } from './domain/page-visibility.repository';
import { ProfileRepository } from './domain/profile.repository';
import { User } from '../auth/domain/user.entity';
import { Role, RolePermission } from './domain/role.entity';
import { UserRole } from './domain/user-role.entity';
import { TypeOrmAdminModeRepository } from './infrastructure/typeorm-admin-mode.repository';
import { TypeOrmPageVisibilityRepository } from './infrastructure/typeorm-page-visibility.repository';
import { TypeOrmProfileRepository } from './infrastructure/typeorm-profile.repository';
import { TypeOrmRoleRepository } from './infrastructure/typeorm-role.repository';
import { TypeOrmAccessExceptionRepository } from './infrastructure/typeorm-access-exception.repository';
import { AccessExceptionRepository } from './domain/access-exception.repository';
import { TypeOrmUserAccessRepository } from './infrastructure/typeorm-user-access.repository';
import { AdminModeController } from './presentation/admin-mode.controller';
import { MeController } from './presentation/me.controller';
import { PageVisibilityController } from './presentation/page-visibility.controller';
import { PermissionsGuard } from './presentation/permissions.guard';
import { AccessExceptionsController } from './presentation/access-exceptions.controller';
import { RolesController } from './presentation/roles.controller';

/** Dynamic roles, scoped permissions and the guard that enforces them. */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Role, RolePermission, UserRole, User])],
  controllers: [RolesController, AccessExceptionsController, RoleGroupsController, UserGroupsController, PermissionTargetsController, MeController, AdminModeController, ImpersonationController, PageVisibilityController],
  providers: [
    PermissionCatalog,
    ImplicitGrantsRegistry,
    AccessContextService,
    PermissionHoldersService,
    AbilityFactory,
    RolesService,
    RoleGroupsService,
    UserGroupsService,
    PeopleLookupService,
    PermissionTargetsService,
    UserAccessService,
    ProfileService,
    MyAccessService,
    AdminModeService,
    ImpersonationService,
    AdminModeEligibility,
    PageVisibilityService,
    AutoRolesService,
    AccessExceptionsService,
    JobTitleRolesService,
    PermissionsGuard,
    { provide: AdminModeRepository, useClass: TypeOrmAdminModeRepository },
    { provide: ImpersonationRepository, useClass: TypeOrmImpersonationRepository },
    { provide: SessionSwitcher, useClass: BetterAuthSessionSwitcher },
    { provide: RoleRepository, useClass: TypeOrmRoleRepository },
    { provide: AccessExceptionRepository, useClass: TypeOrmAccessExceptionRepository },
    { provide: RoleGroupRepository, useClass: TypeOrmRoleGroupRepository },
    { provide: UserGroupRepository, useClass: TypeOrmUserGroupRepository },
    { provide: PermissionTargetRepository, useClass: TypeOrmPermissionTargetRepository },
    { provide: PageVisibilityRepository, useClass: TypeOrmPageVisibilityRepository },
    { provide: ProfileRepository, useClass: TypeOrmProfileRepository },
    { provide: UserAccessRepository, useClass: TypeOrmUserAccessRepository },
  ],
  exports: [PeopleLookupService, PermissionCatalog, ImplicitGrantsRegistry, PageVisibilityService, RoleGroupsService, AutoRolesService, JobTitleRolesService, AccessContextService, PermissionHoldersService, AbilityFactory, PermissionsGuard, UserAccessService, AdminModeService, AdminModeEligibility, ImpersonationService],
})
export class AccessModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(ACCESS_PERMISSIONS);
  }
}
