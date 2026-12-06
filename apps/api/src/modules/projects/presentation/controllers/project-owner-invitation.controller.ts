import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { OwnerInvitationDto, OwnerInvitationPreviewDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectOwnerInvitationService } from '../../application/services/project-owner-invitation.service';
import { SendOwnerInvitationBody } from '../dtos/project-owner-link.dtos';

/** The invitation e-mail to the owner party: preview, send, and the log of what was sent. Decided by the caller's team role in this project.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds `client_email`, else 403). No password is ever returned or logged.
 */
@ApiTags('projects')
@Controller('projects/:id/owner-link/invitations')
@HiddenWithPage('projects')
export class ProjectOwnerInvitationController {
  constructor(private readonly invitations: ProjectOwnerInvitationService) {}

  @Get('preview')
  preview(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<OwnerInvitationPreviewDto> {
    return this.invitations.preview(id, user.id);
  }

  @Get()
  list(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<OwnerInvitationDto[]> {
    return this.invitations.list(id, user.id);
  }

  @Post()
  send(@Param() { id }: IdParam, @Body() body: SendOwnerInvitationBody, @CurrentUser() user: SessionUser): Promise<OwnerInvitationDto> {
    return this.invitations.send(id, body, user.id);
  }
}
