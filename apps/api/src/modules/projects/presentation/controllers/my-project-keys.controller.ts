import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { MyProjectKeysDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { ProjectAccessService } from '../../application/services/project-access.service';

/** The keys the caller's own team roles hold across their projects (FR-288): what the user manual needs to show the project tabs they may use.
 * security: self-scoped. No platform key: it answers only about the signed-in person (never another user, never a project's data), and an empty list for someone on no team.
 */
@ApiTags('projects')
@Controller('project-keys')
export class MyProjectKeysController {
  constructor(private readonly access: ProjectAccessService) {}

  @Get('mine')
  async mine(@CurrentUser() user: SessionUser): Promise<MyProjectKeysDto> {
    return { keys: await this.access.keysOf(user.id) };
  }
}
