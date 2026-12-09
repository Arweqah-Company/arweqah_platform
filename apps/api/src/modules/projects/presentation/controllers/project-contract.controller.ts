import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ProjectContractPageDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectChangesService } from '../../application/services/project-changes.service';
import { ProjectContractService } from '../../application/services/project-contract.service';
import { ChangeParams, CreateChangeBody, SaveContractBody, SetAddendumBody, UpdateChangeBody } from '../dtos/project-contract.dtos';

/** The contract side of «Payments and contract»: the contract card and the change requests, decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the services starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key of the action, else 403); the amounts are left out for a role without `view_amounts`.
 */
@ApiTags('projects')
@Controller('projects/:id')
@HiddenWithPage('projects')
export class ProjectContractController {
  constructor(private readonly contract: ProjectContractService, private readonly changes: ProjectChangesService) {}

  @Get('contract')
  page(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<ProjectContractPageDto> {
    return this.contract.page(id, user.id);
  }

  @Put('contract')
  @HttpCode(204)
  async save(@Param() { id }: IdParam, @Body() body: SaveContractBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.contract.save(id, body, user.id);
  }

  @Post('changes')
  async create(@Param() { id }: IdParam, @Body() body: CreateChangeBody, @CurrentUser() user: SessionUser): Promise<{ id: string }> {
    return { id: await this.changes.create(id, body, user.id) };
  }

  @Put('changes/:changeId')
  @HttpCode(204)
  async update(@Param() { id, changeId }: ChangeParams, @Body() body: UpdateChangeBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.changes.update(id, changeId, body, user.id);
  }

  @Post('changes/:changeId/send')
  @HttpCode(204)
  async send(@Param() { id, changeId }: ChangeParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.changes.send(id, changeId, user.id);
  }

  @Post('changes/:changeId/approve')
  @HttpCode(204)
  async approve(@Param() { id, changeId }: ChangeParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.changes.approve(id, changeId, user.id);
  }

  @Post('changes/:changeId/reject')
  @HttpCode(204)
  async reject(@Param() { id, changeId }: ChangeParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.changes.reject(id, changeId, user.id);
  }

  @Post('changes/:changeId/cancel')
  @HttpCode(204)
  async cancel(@Param() { id, changeId }: ChangeParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.changes.cancel(id, changeId, user.id);
  }

  @Put('changes/:changeId/addendum')
  @HttpCode(204)
  async addendum(@Param() { id, changeId }: ChangeParams, @Body() body: SetAddendumBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.changes.setAddendum(id, changeId, body.fileId, user.id);
  }

  @Delete('changes/:changeId')
  @HttpCode(204)
  async remove(@Param() { id, changeId }: ChangeParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.changes.remove(id, changeId, user.id);
  }
}
