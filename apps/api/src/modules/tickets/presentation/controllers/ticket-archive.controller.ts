import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type ArchiveClosedResultDto, type TicketArchiveSettingsDto } from '@arweqah-platform/shared';
import { IdParam } from '../../../../common/presentation/zod-query';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { Access, HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { viewerOf } from '../../application/policies/ticket-viewer';
import { TicketArchiveService } from '../../application/services/ticket-archive.service';
import { ArchiveClosedBody, TicketArchiveSettingsBody } from '../dtos/tickets.dtos';

/** Archiving closed tickets for the person (FR-233). Registered before `tickets/:id`: `archive-closed` is a fixed path. */
@ApiTags('tickets')
@Controller('tickets')
@HiddenWithPage('tickets')
export class TicketArchiveController {
  constructor(private readonly archive: TicketArchiveService) {}

  @Post('archive-closed')
  @HttpCode(200)
  @RequirePermission(CorePermission.TicketsArchive)
  archiveClosed(@Access() ctx: AccessContext, @Body() body: ArchiveClosedBody): Promise<ArchiveClosedResultDto> {
    return this.archive.archiveClosed(viewerOf(ctx), body);
  }

  @Post(':id/archive')
  @HttpCode(204)
  @RequirePermission(CorePermission.TicketsArchive)
  async archiveOne(@Access() ctx: AccessContext, @Param() { id }: IdParam): Promise<void> {
    await this.archive.archive(viewerOf(ctx), id);
  }

  @Post(':id/restore')
  @HttpCode(204)
  @RequirePermission(CorePermission.TicketsRestore)
  async restore(@Access() ctx: AccessContext, @Param() { id }: IdParam): Promise<void> {
    await this.archive.restore(viewerOf(ctx), id);
  }
}

/** The one number of the automatic archive: «after how many days a closed ticket leaves the lists», on the setup page. */
@ApiTags('tickets')
@Controller('tickets/setup/archive')
@HiddenWithPage('ticket-setup')
export class TicketArchiveSettingsController {
  constructor(private readonly archive: TicketArchiveService) {}

  @Get()
  @RequirePermission(CorePermission.TicketsSettingsEdit)
  get(): Promise<TicketArchiveSettingsDto> {
    return this.archive.settings();
  }

  @Put()
  @RequirePermission(CorePermission.TicketsSettingsEdit)
  update(@Access() ctx: AccessContext, @Body() body: TicketArchiveSettingsBody): Promise<TicketArchiveSettingsDto> {
    return this.archive.updateSettings(body, ctx.userId);
  }
}
