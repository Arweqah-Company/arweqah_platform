import { Get, Header, Post, UseGuards, applyDecorators } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { PortalGuard } from '../../application/policies/portal.guard';

const closed = [AllowAnonymous(), UseGuards(PortalGuard), Header('Cache-Control', 'no-store'), Header('X-Robots-Tag', 'noindex')];

/** A GET route of the owner party's portal: its own session (never the employees'), and nothing cached or indexed. */
export const PortalGet = (path: string) => applyDecorators(Get(path), ...closed);
/** A POST route of the owner party's portal, same rules as `PortalGet`. */
export const PortalPost = (path: string) => applyDecorators(Post(path), ...closed);
