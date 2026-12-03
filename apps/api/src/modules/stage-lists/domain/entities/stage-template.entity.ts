import { Column, Entity, Index } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** An item of the list that tracks what is done and what is left under each of the five stages of a project. */
@Entity('project_stage_templates')
export class StageTemplate extends SoftDeletableEntity {
  @Column({ type: 'smallint' })
  stage: number;

  @Index('UQ_project_stage_templates_name', ['stage', 'name'], { unique: true, where: 'deleted_at IS NULL' })
  @Column({ type: 'varchar', length: 200 })
  name: string;

  /** `none`, `document` (an uploaded document type) or `condition` (a condition of the platform). */
  @Column({ name: 'link_kind', type: 'varchar', length: 12, default: 'none' })
  linkKind: string;

  /** The document type code (`0.1`) or the condition key. */
  @Column({ name: 'link_ref', type: 'varchar', length: 30, nullable: true })
  linkRef: string | null;

  /** The order inside its stage. */
  @Column({ type: 'int', default: 0 })
  seq: number;
}

export const STAGE_LIST_ENTITIES = [StageTemplate];
