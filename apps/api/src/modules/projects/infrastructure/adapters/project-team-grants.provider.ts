import { Injectable, OnModuleInit } from '@nestjs/common';
import { CorePermission, type PermissionGrant } from '@arweqah-platform/shared';
import { ImplicitGrantsRegistry, type ImplicitGrantsProvider } from '../../../../core/access/application/implicit-grants.registry';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';

/** The keys that open the project pages for read: given to anyone on a project's team, at the scope «own», which means only the projects they are on. What they may do inside a project is still decided by their role there. */
const TEAM_KEYS = [CorePermission.ProjectsView, CorePermission.ProjectsOverviewView, CorePermission.ProjectsPlanView, CorePermission.ProjectsRequestsView, CorePermission.ProjectsCostsView, CorePermission.ProjectsTargetsView, CorePermission.ProjectsRecordsView, CorePermission.ProjectsTasksView, CorePermission.ProjectsReportsView, CorePermission.ProjectsChatView, CorePermission.ProjectsPaymentsView, CorePermission.ProjectsFilesView, CorePermission.ProjectsStakeholdersView];

/** Being put on a project's team gives the person the project management menu and the projects page with their own projects in it (and takes it away when they are on no team). */
@Injectable()
export class ProjectTeamGrantsProvider implements ImplicitGrantsProvider, OnModuleInit {
  constructor(private readonly members: ProjectMemberRepository, private readonly registry: ImplicitGrantsRegistry) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  async grantsFor(userId: string): Promise<PermissionGrant[]> {
    return (await this.members.projectIdsOf(userId)).length > 0 ? TEAM_KEYS.map((key) => ({ key, scope: 'own' as const })) : [];
  }
}
