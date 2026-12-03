import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** A file or a link added under a document type of one project (the Files tab). A file points to the stored file of the core files module; a deleted entry stays (soft) so it can be restored from the settings. */
@Entity('project_file_entries')
export class ProjectFileEntry extends SoftDeletableEntity {
  @Index('IDX_project_file_entries_project_doc')
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  /** The document type's code (`0.1`). */
  @Column({ name: 'doc_code', type: 'varchar', length: 10 })
  docCode: string;

  @Column({ type: 'varchar', length: 8 })
  kind: string;

  @Column({ name: 'file_id', type: 'uuid', nullable: true })
  fileId: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  url: string | null;

  @Column({ type: 'varchar', length: 250 })
  name: string;

  @Column({ name: 'added_by', type: 'uuid', nullable: true })
  addedBy: string | null;

  /** Who deleted it (for the «Deleted items» tab). */
  @Column({ name: 'deleted_by', type: 'uuid', nullable: true })
  deletedBy: string | null;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_file_entries_project' })
  project?: unknown;

  @ManyToOne('StoredFile', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'file_id', foreignKeyConstraintName: 'FK_project_file_entries_file' })
  file?: unknown;
}

/** «Required» of a document type changed for one project only (the page of document types keeps the default for every project). No row = the default. */
@Entity('project_document_required')
export class ProjectDocumentRequired {
  @PrimaryColumn({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @PrimaryColumn({ name: 'doc_code', type: 'varchar', length: 10 })
  docCode: string;

  @Column({ type: 'boolean' })
  required: boolean;

  @ManyToOne('Project', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_project_document_required_project' })
  project?: unknown;
}
