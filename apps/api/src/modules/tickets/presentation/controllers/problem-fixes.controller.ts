import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { CorePermission } from '@arweqah-platform/shared';
import type { ProblemFixAckDto, ProblemFixBriefDto, ProblemFixRunDto, ProblemFixSettingsDto, ProblemFixTicketDto, ProblemFixTypeOptionDto } from '@arweqah-platform/shared';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { Access, HiddenWithPage, RequireAdminMode, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { AgentHidden } from '../../../../core/agent/presentation/agent-hidden.decorator';
import { ProblemFixMachineService } from '../../application/services/problem-fix-machine.service';
import { ProblemFixSettingsService } from '../../application/services/problem-fix-settings.service';
import { ProblemFixService } from '../../application/services/problem-fix.service';
import { ProblemFixProgressBody, ProblemFixResultBody, ProblemFixSettingsBody } from '../dtos/problem-fixes.dtos';

/** «Solve with Claude» on a problem report ticket: its state, the start and the stop. Never offered to the chat assistant (it ends in a deploy). */
@ApiTags('tickets')
@AgentHidden()
@Controller('tickets/:id/claude-fix')
export class ProblemFixController {
  constructor(private readonly fixes: ProblemFixService) {}

  @Get()
  @RequirePermission(CorePermission.TicketsFixWithClaudeView)
  state(@Param('id', ParseUUIDPipe) id: string): Promise<ProblemFixTicketDto> {
    return this.fixes.forTicket(id);
  }

  @Post()
  @RequirePermission(CorePermission.TicketsFixWithClaude)
  start(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: SessionUser, @Access() ctx: AccessContext): Promise<ProblemFixRunDto> {
    return this.fixes.start(id, user.id, ctx.has(CorePermission.TicketsFixLive));
  }

  @Post(':runId/stop')
  @HttpCode(200)
  @RequirePermission(CorePermission.TicketsFixWithClaudeStop)
  stop(@Param('id', ParseUUIDPipe) id: string, @Param('runId', ParseUUIDPipe) runId: string, @CurrentUser() user: SessionUser): Promise<ProblemFixRunDto> {
    return this.fixes.stop(id, runId, user.id);
  }
}

@ApiTags('tickets')
@AgentHidden()
@Controller('problem-fix-settings')
@RequireAdminMode()
@HiddenWithPage('problem-report-settings')
export class ProblemFixSettingsController {
  constructor(private readonly settings: ProblemFixSettingsService) {}

  @Get()
  @RequirePermission(CorePermission.TicketsReportSettingsView)
  get(): Promise<ProblemFixSettingsDto> {
    return this.settings.get();
  }

  @Get('ticket-types')
  @RequirePermission(CorePermission.TicketsReportSettingsView)
  typeOptions(): Promise<ProblemFixTypeOptionDto[]> {
    return this.settings.typeOptions();
  }

  @Put()
  @RequirePermission(CorePermission.TicketsFixSettingsEdit)
  update(@Body() body: ProblemFixSettingsBody, @CurrentUser() user: SessionUser, @Access() ctx: AccessContext): Promise<ProblemFixSettingsDto> {
    return this.settings.update(body, user.id, ctx.has(CorePermission.TicketsFixLive));
  }
}

const TOKEN_HEADER = 'x-problem-fix-token';

/** What the workflow on GitHub calls. No session: each call carries the token made from the shared secret and the run's number (checked in the service). Never offered to the chat assistant. */
@ApiTags('tickets')
@AgentHidden()
@Controller('problem-fixes/:runId')
export class ProblemFixMachineController {
  constructor(private readonly machine: ProblemFixMachineService) {}

  @Get('brief')
  @AllowAnonymous()
  brief(@Param('runId', ParseUUIDPipe) runId: string, @Headers(TOKEN_HEADER) token?: string): Promise<ProblemFixBriefDto> {
    return this.machine.brief(runId, token);
  }

  @Post('progress')
  @AllowAnonymous()
  @HttpCode(200)
  progress(@Param('runId', ParseUUIDPipe) runId: string, @Body() body: ProblemFixProgressBody, @Headers(TOKEN_HEADER) token?: string): Promise<ProblemFixAckDto> {
    return this.machine.progress(runId, token, body);
  }

  @Post('result')
  @AllowAnonymous()
  @HttpCode(204)
  result(@Param('runId', ParseUUIDPipe) runId: string, @Body() body: ProblemFixResultBody, @Headers(TOKEN_HEADER) token?: string): Promise<void> {
    return this.machine.result(runId, token, body);
  }
}
