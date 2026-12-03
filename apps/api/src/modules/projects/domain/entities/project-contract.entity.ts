import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** The contract of a project (one per project). Phase 1 writes it from the project form; phase 2 edits it in the «Payments and contract» tab. */
@Entity('project_contracts')
@Unique('UQ_project_contracts_project', ['projectId'])
export class ProjectContract extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'contract_no', type: 'varchar', length: 100 })
  contractNo: string;

  @Column({ name: 'signed_on', type: 'date', nullable: true })
  signedOn: string | null;

  /** The value before tax, in riyals. */
  @Column({ type: 'numeric', precision: 14, scale: 2 })
  value: string;

  @Column({ name: 'vat_percent', type: 'numeric', precision: 5, scale: 2, default: 15 })
  vatPercent: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  party: string | null;

  /** What our role is in the contract: alone, the lead partner, or a partner. */
  @Column({ name: 'our_role', type: 'varchar', length: 20, default: 'solo' })
  ourRole: string;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_contracts_project' })
  project?: unknown;
}
