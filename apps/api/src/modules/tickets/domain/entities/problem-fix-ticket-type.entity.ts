import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';

/** A ticket type «Solve with Claude» is offered on. Leaves with its type (the foreign key cascades). */
@Entity('problem_fix_ticket_types')
export class ProblemFixTicketType {
  @PrimaryColumn({ name: 'ticket_type_id', type: 'uuid' })
  ticketTypeId: string;

  @ManyToOne('TicketType', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_type_id', foreignKeyConstraintName: 'FK_problem_fix_ticket_types_type' })
  private readonly typeFk?: unknown;
}
