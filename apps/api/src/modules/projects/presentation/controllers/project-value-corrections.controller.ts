import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type ValueChangeDto } from '@arweqah-platform/shared';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { Access, HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectValueChangesService } from '../../application/services/project-value-changes.service';

/** The entry corrections of agreed values (FR-275), read only, for operations management.
 * security: platform key `projects.corrections.view` with the scopes «all» (every project) and «own» (the projects the person is on the team of); nothing is written here.
 */
@ApiTags('projects')
@Controller('project-value-corrections')
@HiddenWithPage('project-corrections')
export class ProjectValueCorrectionsController {
  constructor(private readonly changes: ProjectValueChangesService) {}

  @Get()
  @RequirePermission(CorePermission.ProjectsCorrectionsView)
  list(@Access() ctx: AccessContext): Promise<ValueChangeDto[]> {
    return this.changes.list(ctx, true);
  }
}
