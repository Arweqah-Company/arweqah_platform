import { Column, Entity, Index, Unique } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** A type of document uploaded inside every project (the catalog of «Document types»). */
@Entity('project_document_types')
@Unique('UQ_project_document_types_code', ['mainSection', 'seq'])
export class ProjectDocumentType extends SoftDeletableEntity {
  @Column({ name: 'main_section', type: 'smallint' })
  mainSection: number;

  /** The number inside the main section: the code is `mainSection.seq`. */
  @Column({ type: 'int' })
  seq: number;

  @Index('UQ_project_document_types_name', ['mainSection', 'name'], { unique: true, where: 'deleted_at IS NULL' })
  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description: string | null;

  @Column({ type: 'boolean', default: false })
  required: boolean;
}

export const PROJECT_DOCUMENT_ENTITIES = [ProjectDocumentType];
