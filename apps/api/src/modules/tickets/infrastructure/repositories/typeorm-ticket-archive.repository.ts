import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { TICKET_ARCHIVE_DAYS } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { TicketArchiveRepository } from '../../domain/contracts/ticket-archive.repository';
import { TicketSettings } from '../../domain/entities/ticket-archive.entities';
import { archivedSql } from './ticket-sql';

const ROW = 1;

@Injectable()
export class TypeOrmTicketArchiveRepository extends TicketArchiveRepository {
  constructor(private readonly ds: DataSource) {
    super();
  }

  async afterDays(): Promise<number> {
    const row = await this.ds.getRepository(TicketSettings).findOneBy({ id: ROW });
    return row?.archiveAfterDays ?? TICKET_ARCHIVE_DAYS.default;
  }

  async saveAfterDays(days: number, updatedBy: string): Promise<void> {
    await this.ds.getRepository(TicketSettings).save({ id: ROW, archiveAfterDays: days, updatedBy });
  }

  async longestReopenWindowDays(): Promise<number> {
    const rows = await this.ds.query('SELECT COALESCE(max(reopen_window_days), 0)::int AS n FROM ticket_desks');
    return rows[0]?.n ?? 0;
  }

  async mark(ticketId: string, userId: string, kind: 'archive' | 'restore'): Promise<void> {
    const column = kind === 'archive' ? 'archived_at' : 'restored_at'; // fixed names, never user text
    await this.ds.query(
      `INSERT INTO ticket_archives (ticket_id, user_id, ${column}) VALUES ($1, $2, now()) ON CONFLICT (ticket_id, user_id) DO UPDATE SET ${column} = now()`,
      [ticketId, userId],
    );
  }

  async clearFor(ticketId: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.ds.manager).query('DELETE FROM ticket_archives WHERE ticket_id = $1', [ticketId]);
  }

  async isArchived(ticketId: string, userId: string, afterDays: number): Promise<boolean> {
    const sql = `SELECT ${archivedSql('$2', '$3')} AS yes FROM tickets t WHERE t.id = $1`; // placeholders only, no user text
    const rows = await this.ds.query(sql, [ticketId, userId, afterDays]);
    return rows[0]?.yes === true;
  }
}
