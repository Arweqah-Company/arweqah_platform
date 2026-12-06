import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ChangeEmailDto, ChangeEmailPreviewDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectChangeEmailService } from '../../application/services/project-change-email.service';
import { ChangeEmailParams, ChangeEmailRetryParams, SendChangeEmailBody } from '../dtos/project-change-email.dtos';

/** Emailing a change request to the client: the window's defaults, the send, the log and the retry of a failed one.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role holds `chg_email` or `chg_email_log`, else 403); the addresses are limited to the client and the project's stakeholders, a draft is refused, a request of another project is a 404.
 */
@ApiTags('projects')
@Controller('projects/:id/changes/:changeId')
@HiddenWithPage('projects')
export class ProjectChangeEmailController {
  constructor(private readonly service: ProjectChangeEmailService) {}

  @Get('email-preview')
  preview(@Param() { id, changeId }: ChangeEmailParams, @CurrentUser() user: SessionUser): Promise<ChangeEmailPreviewDto> {
    return this.service.preview(id, changeId, user.id);
  }

  @Get('emails')
  list(@Param() { id, changeId }: ChangeEmailParams, @CurrentUser() user: SessionUser): Promise<ChangeEmailDto[]> {
    return this.service.list(id, changeId, user.id);
  }

  @Post('emails')
  send(@Param() { id, changeId }: ChangeEmailParams, @Body() body: SendChangeEmailBody, @CurrentUser() user: SessionUser): Promise<ChangeEmailDto> {
    return this.service.send({ projectId: id, changeId, actorId: user.id }, body);
  }

  @Post('emails/:emailId/retry')
  retry(@Param() { id, changeId, emailId }: ChangeEmailRetryParams, @CurrentUser() user: SessionUser): Promise<ChangeEmailDto> {
    return this.service.retry({ projectId: id, changeId, emailId, actorId: user.id });
  }
}
