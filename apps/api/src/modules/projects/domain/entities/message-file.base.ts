import { Column, CreateDateColumn, PrimaryGeneratedColumn } from 'typeorm';

/** The columns every message attachment has: which message, which stored file of the core files module, and the name it was sent under. A conversation's entity adds its own table, its index and its foreign keys. */
export abstract class MessageFileBase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'message_id', type: 'uuid' })
  messageId: string;

  @Column({ name: 'file_id', type: 'uuid' })
  fileId: string;

  @Column({ type: 'varchar', length: 250 })
  name: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
