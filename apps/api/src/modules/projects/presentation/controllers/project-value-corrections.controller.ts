import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ValueChangeDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectValueChangesService } from '../../application/services/project-value-changes.service';

/** The entry corrections of one project's agreed values (FR-275, FR-283), read only: the settings tab «value changes log».
 * security: self-scoped. No platform key: the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds `psettings.tab_corrections`, else 403); nothing is written here.
 */
@ApiTags('projects')
@Controller('projects/:id/value-corrections')
@HiddenWithPage('projects')
export class ProjectValueCorrectionsController {
  constructor(private readonly changes: ProjectValueChangesService) {}

  @Get()
  list(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ValueChangeDto[]> {
    return this.changes.correctionsOf(id, user.id);
  }
}
