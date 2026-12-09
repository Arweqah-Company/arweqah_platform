import { Body, Controller, Get, Header, HttpCode, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import type { PortalMeDto } from '@arweqah-platform/shared';
import type { Request, Response } from 'express';
import { AppConfig } from '../../../../config/app-config.service';
import { PortalAuthService } from '../../application/services/portal-auth.service';
import { PortalLoginBody, PortalTokenParam } from '../dtos/portal.dtos';
import { PortalGuard, PortalUser, type PortalCaller } from '../../application/policies/portal.guard';
import { clearPortalCookie, setPortalCookie } from './portal-cookie';

/** The owner party's portal: sign in with the secret link, an e-mail and a password, then read and act on what the project manager shared. A separate door from the employees' sign-in (its own cookie, only valid on `/api/portal`).
 * security: public entry with its own session. `@AllowAnonymous()` keeps the employees' session out of it; `login` answers every failure alike (401, or 429 for a lock) and is throttled per address and locked per person; every other route is behind `PortalGuard` (cookie secret + live link + live access), and every response is `no-store` and `noindex`.
 */
@ApiTags('portal')
@Controller('portal/:token')
export class PortalController {
  constructor(
    private readonly auth: PortalAuthService,
    private readonly config: AppConfig,
  ) {}

  @Post('login')
  @AllowAnonymous()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Header('X-Robots-Tag', 'noindex')
  async login(@Param() { token }: PortalTokenParam, @Body() body: PortalLoginBody, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<PortalMeDto> {
    const out = await this.auth.login(token, body, { ip: req.ip ?? null, userAgent: req.headers['user-agent'] ?? null });
    setPortalCookie(res, out.secret, out.maxAgeMs, this.config.isProduction);
    return out.me;
  }

  @Post('logout')
  @AllowAnonymous()
  @HttpCode(204)
  @UseGuards(PortalGuard)
  @Header('Cache-Control', 'no-store')
  @Header('X-Robots-Tag', 'noindex')
  async logout(@PortalUser() who: PortalCaller, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(who.sessionId);
    clearPortalCookie(res, this.config.isProduction);
  }

  @Get('me')
  @AllowAnonymous()
  @UseGuards(PortalGuard)
  @Header('Cache-Control', 'no-store')
  @Header('X-Robots-Tag', 'noindex')
  me(@PortalUser() who: PortalCaller): PortalMeDto {
    return { person: who.person, project: who.project, preview: who.preview };
  }
}
