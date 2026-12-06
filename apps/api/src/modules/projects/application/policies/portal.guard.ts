import { CanActivate, ExecutionContext, Injectable, createParamDecorator } from '@nestjs/common';
import type { PortalMeDto } from '@arweqah-platform/shared';
import type { Request } from 'express';
import { PortalAuthService } from '../services/portal-auth.service';

/** The name of the portal's cookie (one place, so the guard and the controller never spell it twice). */
export const PORTAL_COOKIE = 'ow_session';

const secretOf = (req: Request): string | undefined => {
  const value = (req.cookies as Record<string, unknown> | undefined)?.[PORTAL_COOKIE];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};

export interface PortalCaller extends PortalMeDto {
  projectId: string;
  stakeholderId: string;
  sessionId: string;
}

type PortalRequest = Request & { portal?: PortalCaller };

/** Lets a request through only with a live owner-party session for the link in the path (the cookie's secret, the link, the person's access: all checked on every call). Anything else is a 401 that says nothing more. */
@Injectable()
export class PortalGuard implements CanActivate {
  constructor(private readonly auth: PortalAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<PortalRequest>();
    const token = (req.params as Record<string, string | undefined>).token ?? '';
    req.portal = await this.auth.authenticate(token, secretOf(req));
    return true;
  }
}

/** The signed-in person of the owner party (set by `PortalGuard`). */
export const PortalUser = createParamDecorator((_data: unknown, context: ExecutionContext): PortalCaller => {
  const req = context.switchToHttp().getRequest<PortalRequest>();
  if (!req.portal) throw new Error('PortalGuard is missing on this route');
  return req.portal;
});
