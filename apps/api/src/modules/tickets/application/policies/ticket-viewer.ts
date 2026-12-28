import { CorePermission } from '@arweqah-platform/shared';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import type { ArchiveReach, TicketViewer } from '../../domain/types/ticket.types';

const reachOf = (ctx: AccessContext, key: string): ArchiveReach => ({ held: ctx.scopeOf(key) !== null, people: ctx.nodeScopeOf(key) });

/**
 * Who is looking at tickets: the person, how far their view permission reaches (the tickets of the people in that scope),
 * and which departments they may handle through the reply permission (their tickets: reply, ask to close, close without execution).
 */
export function viewerOf(ctx: AccessContext): TicketViewer {
  return { userId: ctx.userId, canAnswerReply: ctx.has(CorePermission.TicketsCommentReply), canMention: ctx.has(CorePermission.TicketsCommentMention), canEditReply: ctx.has(CorePermission.TicketsReplyEdit), canDeleteReply: ctx.has(CorePermission.TicketsReplyDelete), canRate: ctx.has(CorePermission.TicketsRate), canViewRating: ctx.has(CorePermission.TicketsRatingView), canConfirmClose: ctx.has(CorePermission.TicketsConfirmClose), canExport: ctx.has(CorePermission.TicketsExport), canArchiveView: ctx.has(CorePermission.TicketsArchiveView), canFix: ctx.has(CorePermission.TicketsFixWithClaude), archive: reachOf(ctx, CorePermission.TicketsArchive), restore: reachOf(ctx, CorePermission.TicketsRestore), view: ctx.nodeScopeOf(CorePermission.TicketsView), handle: ctx.nodeScopeOf(CorePermission.TicketsReply), reassign: ctx.nodeScopeOf(CorePermission.TicketsReassign), reassignHeld: ctx.scopeOf(CorePermission.TicketsReassign) !== null, chooseHandler: ctx.nodeScopeOf(CorePermission.TicketsChooseHandler), createTask: ctx.nodeScopeOf(CorePermission.TicketsCreateTask), createTaskHeld: ctx.scopeOf(CorePermission.TicketsCreateTask) !== null, delete: ctx.nodeScopeOf(CorePermission.TicketsDelete), deleteOwn: ctx.scopeOf(CorePermission.TicketsDelete) !== null };
}
