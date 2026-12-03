import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** A node of the expense catalog: a stamp (level 1), a group (level 2) or an item (level 3). The catalog is one for all projects. */
@Entity('expense_categories')
@Unique('UQ_expense_categories_code', ['code'])
@Index('UQ_expense_categories_name_child', ['parentId', 'name'], { unique: true, where: 'deleted_at IS NULL AND parent_id IS NOT NULL' })
@Index('UQ_expense_categories_name_stamp', ['name'], { unique: true, where: 'deleted_at IS NULL AND parent_id IS NULL' })
export class ExpenseCategory extends SoftDeletableEntity {
  @Index('IDX_expense_categories_parent')
  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId: string | null;

  @ManyToOne(() => ExpenseCategory, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'parent_id', foreignKeyConstraintName: 'FK_expense_categories_parent' })
  parent?: ExpenseCategory | null;

  /** 1 = stamp, 2 = group, 3 = item; never changes. */
  @Column({ type: 'smallint' })
  level: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  /** The position among the siblings (the highest ever used + 1, so a deleted position is never reused). */
  @Column({ type: 'int' })
  seq: number;

  /** `1`, `1.3`, `1.3.2`: the parent's code and the position; shown in the export only. */
  @Column({ type: 'varchar', length: 40 })
  code: string;
}

export const EXPENSE_ENTITIES = [ExpenseCategory];
