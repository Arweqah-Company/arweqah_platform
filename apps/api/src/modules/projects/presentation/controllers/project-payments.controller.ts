import { Body, Controller, Get, HttpCode, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ProjectPaymentsPageDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectPaymentsService } from '../../application/services/project-payments.service';
import { SavePaymentsBody } from '../dtos/project-payments.dtos';

/** The «Payments» sub-tab of «Payments and contract»: the payments list, its forecast and its one save.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds `view_pays` / `pays_edit`, else 403); the amounts are left out for a role without `view_amounts`.
 */
@ApiTags('projects')
@Controller('projects/:id/payments')
@HiddenWithPage('projects')
export class ProjectPaymentsController {
  constructor(private readonly payments: ProjectPaymentsService) {}

  @Get()
  page(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectPaymentsPageDto> {
    return this.payments.page(id, user.id);
  }

  @Put()
  @HttpCode(204)
  async save(@Param() { id }: IdParam, @Body() body: SavePaymentsBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.payments.save(id, body, user.id);
  }
}
