import { Injectable } from '@nestjs/common';
import { ProjectRoleUsagePort } from '../../../project-roles/domain/contracts/project-role-usage.port';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';

/** Tells the project roles page how many team members hold a role (the port of the roles module). */
@Injectable()
export class ProjectRoleUsageAdapter extends ProjectRoleUsagePort {
  constructor(private readonly members: ProjectMemberRepository) {
    super();
  }

  memberCount(roleId: string): Promise<number> {
    return this.members.countByRole(roleId);
  }
}
