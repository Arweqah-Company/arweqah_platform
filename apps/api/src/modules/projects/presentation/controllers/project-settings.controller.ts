import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { DeletedItemDto, InvoiceSettingsDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectSettingsService } from '../../application/services/project-settings.service';
import { InvoiceSettingsBody, ProjectSettingsBody, RestoreParams } from '../dtos/project-settings.dtos';

/** The settings of one project besides its team and stages: the last plan level and visible sections, the billing path and the deleted items.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key, else 403).
 */
@ApiTags('projects')
@Controller('projects/:id')
@HiddenWithPage('projects')
export class ProjectSettingsController {
  constructor(private readonly settings: ProjectSettingsService) {}

  @Put('settings')
  @HttpCode(204)
  async save(@Param() { id }: IdParam, @Body() body: ProjectSettingsBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.settings.saveSettings(id, body, user.id);
  }

  @Get('invoice-settings')
  invoice(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<InvoiceSettingsDto> {
    return this.settings.invoice(id, user.id);
  }

  @Put('invoice-settings')
  saveInvoice(@Param() { id }: IdParam, @Body() body: InvoiceSettingsBody, @CurrentUser() user: SessionUser): Promise<InvoiceSettingsDto> {
    return this.settings.saveInvoice(id, body, user.id);
  }

  @Get('deleted')
  deleted(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<DeletedItemDto[]> {
    return this.settings.deleted(id, user.id);
  }

  @Post('deleted/:kind/:itemId/restore')
  @HttpCode(204)
  async restore(@Param() { id, kind, itemId }: RestoreParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.settings.restore(id, kind, itemId, user.id);
  }
}
