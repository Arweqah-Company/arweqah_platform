import { Injectable } from '@nestjs/common';
import { ProjectRoleUsagePort } from '../../domain/contracts/project-role-usage.port';

/** The stand-in until the project team (phase 2) provides the real port: no member holds a role yet. */
@Injectable()
export class NoProjectRoleUsageAdapter extends ProjectRoleUsagePort {
  memberCount(): Promise<number> {
    return Promise.resolve(0);
  }
}
