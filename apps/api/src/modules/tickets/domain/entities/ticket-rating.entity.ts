import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

/**
 * The stars the sender gave a ticket when they confirmed its closing (FR-251): one per ticket. `rated_user_id` is whoever last held the
 * ticket (null when it went to the department only); `desk_id` is its department, which the average falls back to.
 */
@Entity('ticket_ratings')
@Check('CHK_ticket_ratings_stars', '"stars" BETWEEN 1 AND 5')
@Index('UQ_ticket_ratings_ticket', ['ticketId'], { unique: true })
@Index('IDX_ticket_ratings_rated_user', ['ratedUserId'])
@Index('IDX_ticket_ratings_desk', ['deskId'])
export class TicketRating {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'ticket_id', type: 'uuid' })
  ticketId: string;

  @Column({ name: 'rater_user_id', type: 'uuid' })
  raterUserId: string;

  @Column({ name: 'rated_user_id', type: 'uuid', nullable: true })
  ratedUserId: string | null;

  @Column({ name: 'desk_id', type: 'uuid' })
  deskId: string;

  @Column({ type: 'smallint' })
  stars: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne('Ticket', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id', foreignKeyConstraintName: 'FK_ticket_ratings_ticket' })
  private readonly ticketFk?: unknown;

  @ManyToOne('User', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rater_user_id', foreignKeyConstraintName: 'FK_ticket_ratings_rater' })
  private readonly raterFk?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'rated_user_id', foreignKeyConstraintName: 'FK_ticket_ratings_rated' })
  private readonly ratedFk?: unknown;

  @ManyToOne('OrgNode', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'desk_id', foreignKeyConstraintName: 'FK_ticket_ratings_desk' })
  private readonly deskFk?: unknown;
}
