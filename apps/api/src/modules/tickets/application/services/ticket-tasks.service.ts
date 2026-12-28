import { Injectable } from '@nestjs/common';
import { CorePermission, type LinkedTaskInput, type LinkedTasksDto, type PersonRefDto } from '@arweqah-platform/shared';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { ForbiddenError } from '../../../../common/domain/domain-error';
import { LinkedTasksService } from '../../../tasks/application/services/linked-tasks.service';
import { TicketDirectory } from '../../domain/contracts/ticket-directory.port';
import { TicketRepository } from '../../domain/contracts/ticket.repository';
import { ReassignTargetError } from '../../domain/errors/ticket.errors';
import type { TicketRow, TicketViewer } from '../../domain/types/ticket.types';
import { TicketAccessPolicy } from '../policies/ticket-access.policy';
import { viewerOf } from '../policies/ticket-viewer';

/** The tasks of a ticket (FR-298): the unit side sees them and makes them; the ticket's hours are their sum. */
@Injectable()
export class TicketTasksService {
  constructor(
    private readonly tickets: TicketRepository,
    private readonly directory: TicketDirectory,
    private readonly policy: TicketAccessPolicy,
    private readonly tasks: LinkedTasksService,
  ) {}

  async list(ctx: AccessContext, ticketId: string): Promise<LinkedTasksDto> {
    const { viewer, ticket } = await this.ticket(ctx, ticketId);
    if (!this.policy.mayViewTasks(viewer, ticket)) throw new ForbiddenError();
    return this.tasks.list(ctx, { ticketId });
  }

  /** Who a new task of this ticket may go to: the employees of its unit and below. */
  async assignees(ctx: AccessContext, ticketId: string, search?: string): Promise<PersonRefDto[]> {
    const { ticket } = await this.creatable(ctx, ticketId);
    return (await this.candidates(ctx, ticket, { search })).map((p) => ({ id: p.id, name: p.name }));
  }

  async create(ctx: AccessContext, ticketId: string, input: LinkedTaskInput): Promise<LinkedTasksDto> {
    const { ticket } = await this.creatable(ctx, ticketId);
    const [target] = await this.candidates(ctx, ticket, { userId: input.assigneeUserId });
    if (!target) throw new ReassignTargetError();
    await this.tasks.create(ctx, input, { ticketId });
    return this.tasks.list(ctx, { ticketId });
  }

  private candidates(ctx: AccessContext, ticket: TicketRow, filter: { search?: string; userId?: string }) {
    const companyId = ctx.placement.companyId ?? ticket.deskCompanyId;
    return this.directory.reassignCandidates({ companyId, nodeIds: null, unitId: ticket.deskId }, filter);
  }

  private async ticket(ctx: AccessContext, id: string): Promise<{ viewer: TicketViewer; ticket: TicketRow }> {
    const viewer = viewerOf(ctx);
    const found = await this.tickets.find(id);
    this.policy.assertCanView(viewer, found);
    return { viewer, ticket: found as TicketRow };
  }

  private async creatable(ctx: AccessContext, id: string): Promise<{ viewer: TicketViewer; ticket: TicketRow }> {
    const result = await this.ticket(ctx, id);
    if (!ctx.has(CorePermission.TicketsCreateTask) || !this.policy.mayCreateTask(result.viewer, result.ticket)) throw new ForbiddenError();
    return result;
  }
}
