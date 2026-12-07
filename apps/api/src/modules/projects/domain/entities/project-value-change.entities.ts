import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** One value an item of a change request asks to change; filled in when the manager executes it. */
export interface StoredItemValue {
  kind: string;
  recordId: string | null;
  newValue: string;
  executedAt: string | null;
  executedBy: string | null;
  appliedValue: string | null;
}

/** An item of a change request: what is to change (one or several agreed values). The request itself changes nothing; the manager edits each value and picks the item as the reason. */
@Entity('project_change_items')
@Index('IDX_project_change_items_change', ['changeId'])
export class ProjectChangeItem extends BaseEntity {
  @Column({ name: 'change_id', type: 'uuid' })
  changeId: string;

  @Column({ type: 'integer', default: 0 })
  position: number;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  values: StoredItemValue[];

  @ManyToOne('ProjectChangeRequest', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'change_id', foreignKeyConstraintName: 'FK_project_change_items_change' })
  change?: unknown;
}

/** The record of one change of an agreed value: before and after, who, when, and why (an item of a change request, or an entry correction with a note and an optional document). */
@Entity('project_value_changes')
@Index('IDX_project_value_changes_project', ['projectId', 'createdAt'])
export class ProjectValueChange extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'varchar', length: 20 })
  kind: string;

  /** The payment or target changed; null for the contract. */
  @Column({ name: 'record_id', type: 'uuid', nullable: true })
  recordId: string | null;

  @Column({ name: 'record_name', type: 'varchar', length: 300, nullable: true })
  recordName: string | null;

  @Column({ type: 'varchar', length: 40 })
  before: string;

  @Column({ type: 'varchar', length: 40 })
  after: string;

  /** `change_item` or `entry_correction`. */
  @Column({ type: 'varchar', length: 20 })
  reason: string;

  @Column({ name: 'item_id', type: 'uuid', nullable: true })
  itemId: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ name: 'file_id', type: 'uuid', nullable: true })
  fileId: string | null;

  @Column({ name: 'changed_by', type: 'uuid', nullable: true })
  changedBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_value_changes_project' })
  project?: unknown;
}
