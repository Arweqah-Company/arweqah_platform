import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../../common/domain/base.entity';

/** A budget line of a project: an item of the expense catalog on a deliverable of the plan. The same record is the spending item (`stage`): planned, due, spent, unsettled or cancelled. Amounts include tax. */
@Entity('project_budget_lines')
@Index('UQ_project_budget_lines_deliverable_item', ['deliverableId', 'expenseItemId'], { unique: true })
@Index('IDX_project_budget_lines_project', ['projectId'])
export class ProjectBudgetLine extends BaseEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'deliverable_id', type: 'uuid' })
  deliverableId: string;

  @Column({ name: 'expense_item_id', type: 'uuid' })
  expenseItemId: string;

  @Column({ type: 'varchar', length: 300, default: '' })
  description: string;

  @Column({ type: 'numeric', precision: 14, scale: 2 })
  planned: string;

  @Column({ name: 'expected_on', type: 'date', nullable: true })
  expectedOn: string | null;

  @Column({ type: 'varchar', length: 200, default: '' })
  beneficiary: string;

  /** `planned`, `due`, `spent`, `unsettled` or `cancelled`. */
  @Column({ type: 'varchar', length: 12, default: 'planned' })
  stage: string;

  /** The amount actually spent; kept for `spent` and `unsettled`, null for the other stages. */
  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true })
  spent: string | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_budget_lines_project' })
  project?: unknown;

  @ManyToOne('ProjectPlanItem', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'deliverable_id', foreignKeyConstraintName: 'FK_project_budget_lines_deliverable' })
  deliverable?: unknown;

  @ManyToOne('ExpenseCategory', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'expense_item_id', foreignKeyConstraintName: 'FK_project_budget_lines_item' })
  expenseItem?: unknown;
}
