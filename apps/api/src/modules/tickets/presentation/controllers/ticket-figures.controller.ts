import { Controller, Get, Query, StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type TicketFiguresDto } from '@arweqah-platform/shared';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { Access, HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { TicketFiguresReportService } from '../../application/services/ticket-figures-report.service';
import { TicketFiguresService } from '../../application/services/ticket-figures.service';
import { FiguresQueryDto, FiguresReportQueryDto } from '../dtos/tickets.dtos';

/** Needs the figures key (no admin mode); the service limits the figures to the caller's departments (all for a platform manager). */
@ApiTags('tickets')
@Controller('tickets/figures')
@HiddenWithPage('ticket-figures')
export class TicketFiguresController {
  constructor(
    private readonly figures: TicketFiguresService,
    private readonly report: TicketFiguresReportService,
  ) {}

  @Get()
  @RequirePermission(CorePermission.TicketsFiguresView)
  figuresOf(@Access() ctx: AccessContext, @Query() query: FiguresQueryDto): Promise<TicketFiguresDto> {
    return this.figures.figuresFor(ctx, query);
  }

  @Get('report')
  @RequirePermission(CorePermission.TicketsFiguresExport)
  async download(@Access() ctx: AccessContext, @Query() query: FiguresReportQueryDto): Promise<StreamableFile> {
    const content = await this.report.pdfOf(ctx, query);
    return new StreamableFile(content, { type: 'application/pdf', disposition: 'attachment; filename="ticket-figures.pdf"', length: content.length });
  }
}
