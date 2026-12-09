import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../common/domain/base.entity';

@Entity('files')
export class StoredFile extends BaseEntity {
  @Index()
  /** The employee who uploaded it; empty for a file that came from a person outside the platform (the owner party's portal), whose author is recorded where the file is used. */
  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId: string | null;

  /** Random server-side key; the original name is never used as a path. */
  @Column({ name: 'storage_key', type: 'varchar', length: 200, unique: true })
  storageKey: string;

  @Column({ name: 'original_name', type: 'varchar', length: 200 })
  originalName: string;

  @Column({ name: 'content_type', type: 'varchar', length: 100 })
  contentType: string;

  @Column({ type: 'int' })
  size: number;

  @ManyToOne('User')
  @JoinColumn({ name: 'owner_id', foreignKeyConstraintName: 'FK_files_owner' })
  private readonly ownerFk?: unknown;
}
