import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** One record of a project (FR-273): a risk, a decision, a lesson learned, correspondence … The columns every kind has are real columns (so the list can search and filter them); what belongs to one kind only is in `data`. */
@Entity('project_records')
@Index('IDX_project_records_project', ['projectId', 'recordedOn'])
export class ProjectRecord extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  /** `risk`, `dec`, `lesson` or `corr` (meeting and stakeholder join later). */
  @Column({ type: 'varchar', length: 10 })
  type: string;

  /** The risk, the decision text, the lesson, the correspondence subject. */
  @Column({ type: 'varchar', length: 300 })
  title: string;

  @Column({ name: 'owner_user_id', type: 'uuid', nullable: true })
  ownerUserId: string | null;

  @Column({ name: 'recorded_on', type: 'date' })
  recordedOn: string;

  /** Risk: `open` / `closed`; decision: `open` / `decided`; null for the other kinds. */
  @Column({ type: 'varchar', length: 12, nullable: true })
  status: string | null;

  /** A risk's probability × impact, kept so the list can sort and filter by it; null for the other kinds. */
  @Column({ type: 'integer', nullable: true })
  severity: number | null;

  /** A risk the team chose to show the owner party. */
  @Column({ name: 'shared_with_owner', type: 'boolean', default: false })
  sharedWithOwner: boolean;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  data: Record<string, unknown>;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_records_project' })
  project?: unknown;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'owner_user_id', foreignKeyConstraintName: 'FK_project_records_owner' })
  owner?: unknown;
}
