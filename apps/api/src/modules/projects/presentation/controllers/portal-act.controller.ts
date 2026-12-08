import { Body, Controller, HttpCode, Param, Req, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { MAX_UPLOAD_CEILING_BYTES } from '@arweqah-platform/shared';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PortalActionsService, type PortalActor } from '../../application/services/portal-actions.service';
import { PortalUser, type PortalCaller } from '../../application/policies/portal.guard';
import { PortalChangeParams, PortalChatReplyBody, PortalCreateRequestBody, PortalDecisionReplyBody, PortalMessageBody, PortalReasonBody, PortalRequestParams } from '../dtos/portal.dtos';
import { PortalPost } from './portal-route';

const MAX_PORTAL_FILES = 5;

const actorOf = (who: PortalCaller, req: Request): PortalActor => ({ projectId: who.projectId, stakeholderId: who.stakeholderId, name: who.person.name, email: who.person.email, ip: req.ip ?? null, userAgent: req.headers['user-agent']?.slice(0, 300) ?? null });

/** What the owner party does in the portal: ask for something, answer a step, accept / reject / comment on a change request. Every action is final and recorded with who did it.
 * security: self-scoped. Every route is `PortalPost` = `@AllowAnonymous()` (the employees' session is not used here) + `PortalGuard` (the owner-party cookie, the live link, the person's access), `no-store` and `noindex`; the project and the person come from the session, never from the request, and the body of each route is a strict schema.
 */
@ApiTags('portal')
@Controller('portal/:token')
export class PortalActController {
  constructor(private readonly actions: PortalActionsService) {}

  @PortalPost('requests')
  async createRequest(@Body() body: PortalCreateRequestBody, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<{ id: string }> {
    return { id: await this.actions.createRequest(actorOf(who, req), body) };
  }

  @PortalPost('requests/:id/messages')
  // Text and/or up to five files in one call (multipart) so no file is ever left without its message; JSON without files works too.
  @UseInterceptors(FilesInterceptor('files', MAX_PORTAL_FILES, { limits: { fileSize: MAX_UPLOAD_CEILING_BYTES, files: MAX_PORTAL_FILES } }))
  async message(@Param() { id }: PortalRequestParams, @Body() body: PortalMessageBody, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<{ id: string }> {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    return { id: await this.actions.writeMessage(actorOf(who, req), id, body, files.map((f) => ({ buffer: f.buffer, originalName: f.originalname, size: f.size }))) };
  }

  @PortalPost('requests/:id/step')
  @HttpCode(204)
  async step(@Param() { id }: PortalRequestParams, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<void> {
    await this.actions.stepRequest(actorOf(who, req), id);
  }

  @PortalPost('requests/:id/reject')
  @HttpCode(204)
  async reject(@Param() { id }: PortalRequestParams, @Body() body: PortalReasonBody, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<void> {
    await this.actions.rejectRequest(actorOf(who, req), id, body);
  }

  @PortalPost('decisions/:id/reply')
  @HttpCode(204)
  async replyDecision(@Param() { id }: PortalChangeParams, @Body() body: PortalDecisionReplyBody, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<void> {
    await this.actions.replyDecision(actorOf(who, req), id, body);
  }

  @PortalPost('chats/:id/reply')
  async replyChat(@Param() { id }: PortalChangeParams, @Body() body: PortalChatReplyBody, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<{ id: string }> {
    return { id: await this.actions.replyChat(actorOf(who, req), id, body) };
  }

  @PortalPost('changes/:id/accept')
  @HttpCode(204)
  async accept(@Param() { id }: PortalChangeParams, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<void> {
    await this.actions.decideChange(actorOf(who, req), id, 'accept');
  }

  @PortalPost('changes/:id/reject')
  @HttpCode(204)
  async rejectChange(@Param() { id }: PortalChangeParams, @Body() body: PortalReasonBody, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<void> {
    await this.actions.decideChange(actorOf(who, req), id, 'reject', body);
  }

  @PortalPost('changes/:id/comment')
  @HttpCode(204)
  async comment(@Param() { id }: PortalChangeParams, @Body() body: PortalReasonBody, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<void> {
    await this.actions.decideChange(actorOf(who, req), id, 'comment', body);
  }
}
