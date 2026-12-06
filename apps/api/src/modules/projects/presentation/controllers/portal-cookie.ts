import type { Response } from 'express';
import { PORTAL_COOKIE } from '../../application/policies/portal.guard';


/** The portal's cookie is only sent to the portal's own routes, never to scripts and never from another site. */
export function setPortalCookie(res: Response, secret: string, maxAgeMs: number, secure: boolean): void {
  res.cookie(PORTAL_COOKIE, secret, { httpOnly: true, sameSite: 'strict', secure, path: '/api/portal', maxAge: maxAgeMs });
}

export function clearPortalCookie(res: Response, secure: boolean): void {
  res.clearCookie(PORTAL_COOKIE, { httpOnly: true, sameSite: 'strict', secure, path: '/api/portal' });
}
