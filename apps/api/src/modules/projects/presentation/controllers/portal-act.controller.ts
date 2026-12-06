import { Body, Controller, HttpCode, Param, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PortalActionsService, type PortalActor } from '../../application/services/portal-actions.service';
import { PortalUser, type PortalCaller } from '../../application/policies/portal.guard';
import { PortalChangeParams, PortalCreateRequestBody, PortalMessageBody, PortalReasonBody, PortalRequestParams } from '../dtos/portal.dtos';
import { PortalPost } from './portal-route';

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
  async message(@Param() { id }: PortalRequestParams, @Body() body: PortalMessageBody, @PortalUser() who: PortalCaller, @Req() req: Request): Promise<{ id: string }> {
    return { id: await this.actions.writeMessage(actorOf(who, req), id, body) };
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
