import { Injectable } from '@nestjs/common';
import { DataSource, In, MoreThanOrEqual, LessThan } from 'typeorm';
import { PROBLEM_FIX_ACTIVE_STATUSES, type ProblemFixSettingsDto } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProblemFixLiveForbiddenError } from '../../domain/errors/problem-fix.errors';
import { ProblemFixRepository } from '../../domain/contracts/problem-fix.repository';
import { ProblemFixRun } from '../../domain/entities/problem-fix-run.entity';
import { ProblemFixSettings } from '../../domain/entities/problem-fix-settings.entity';
import { ProblemFixTicketType } from '../../domain/entities/problem-fix-ticket-type.entity';
import { Ticket, TicketEvent, TicketType } from '../../domain/entities/ticket.entities';
import type { ProblemFixRunPatch, ProblemFixRunRow, ProblemFixTicketFacts, ProblemFixTypeRow } from '../../domain/types/problem-fix.types';

const ROW = 1;
const UNIQUE_VIOLATION = '23505';
const DEFAULTS: ProblemFixSettingsDto = { enabled: false, mode: 'dry_run', maxRunsPerDay: 5, maxFiles: 15, maxLines: 400, ticketTypeIds: [] };

function toRow(run: ProblemFixRun): ProblemFixRunRow {
  return {
    id: run.id,
    ticketId: run.ticketId,
    startedBy: run.startedBy,
    mode: run.mode,
    status: run.status,
    githubRunId: run.githubRunId,
    devPrNumber: run.devPrNumber,
    devPrUrl: run.devPrUrl,
    livePrNumber: run.livePrNumber,
    livePrUrl: run.livePrUrl,
    outcome: run.outcome,
    comment: run.comment,
    logEntry: run.logEntry,
    error: run.error,
    startedAt: run.startedAt,
    expiresAt: run.expiresAt,
    finishedAt: run.finishedAt,
  };
}

@Injectable()
export class TypeOrmProblemFixRepository extends ProblemFixRepository {
  constructor(private readonly ds: DataSource) {
    super();
  }

  async settings(): Promise<ProblemFixSettingsDto> {
    // One snapshot: a settings save that commits between the two reads must not mix the old row with the new types.
    const { row, types } = await this.ds.transaction('REPEATABLE READ', async (manager) => ({
      row: await manager.getRepository(ProblemFixSettings).findOneBy({ id: ROW }),
      types: await manager.getRepository(ProblemFixTicketType).find({ order: { ticketTypeId: 'ASC' } }),
    }));
    const ticketTypeIds = types.map((t) => t.ticketTypeId);
    return row ? { enabled: row.enabled, mode: row.mode, maxRunsPerDay: row.maxRunsPerDay, maxFiles: row.maxFiles, maxLines: row.maxLines, ticketTypeIds } : { ...DEFAULTS, ticketTypeIds };
  }

  async saveSettings(values: ProblemFixSettingsDto, updatedBy: string, canLive: boolean): Promise<void> {
    const { ticketTypeIds, ...own } = values;
    await this.ds.transaction(async (manager) => {
      const current = await manager.getRepository(ProblemFixSettings).findOne({ where: { id: ROW }, lock: { mode: 'pessimistic_write' } });
      if (values.mode === 'dev_and_live' && !canLive && current?.mode !== 'dev_and_live') throw new ProblemFixLiveForbiddenError();
      await manager.getRepository(ProblemFixSettings).save({ id: ROW, ...own, updatedBy });
      const types = manager.getRepository(ProblemFixTicketType);
      await types.createQueryBuilder().delete().execute();
      if (ticketTypeIds.length > 0) await types.insert(ticketTypeIds.map((ticketTypeId) => ({ ticketTypeId })));
    });
  }

  async typeRows(): Promise<ProblemFixTypeRow[]> {
    const types = await this.ds.getRepository(TicketType).find({ order: { nameAr: 'ASC' } });
    return types.map((t) => ({ id: t.id, deskId: t.deskId, nameAr: t.nameAr, nameEn: t.nameEn, isActive: t.isActive }));
  }

  async existingTypeIds(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const types = await this.ds.getRepository(TicketType).find({ select: { id: true }, where: { id: In(ids) } });
    return types.map((t) => t.id);
  }

  async recentReplies(ticketId: string, count: number, length: number): Promise<string[]> {
    const events = await this.ds.getRepository(TicketEvent).find({ select: { body: true }, where: { ticketId, type: 'reply' }, order: { createdAt: 'DESC' }, take: count });
    return events.map((e) => (e.body ?? '').trim().slice(0, length)).filter((b) => b !== '');
  }

  async createRun(values: Pick<ProblemFixRunRow, 'ticketId' | 'startedBy' | 'mode' | 'startedAt' | 'expiresAt'>, tx: TransactionContext): Promise<ProblemFixRunRow | null> {
    const repo = managerOf(tx, this.ds.manager).getRepository(ProblemFixRun);
    try {
      return toRow(await repo.save(repo.create({ ...values, status: 'queued' })));
    } catch (error) {
      if ((error as { code?: string }).code === UNIQUE_VIOLATION) return null;
      throw error;
    }
  }

  async findRun(id: string): Promise<ProblemFixRunRow | null> {
    const run = await this.ds.getRepository(ProblemFixRun).findOneBy({ id });
    return run ? toRow(run) : null;
  }

  async runsOf(ticketId: string): Promise<ProblemFixRunRow[]> {
    const runs = await this.ds.getRepository(ProblemFixRun).find({ where: { ticketId }, order: { startedAt: 'DESC' }, take: 50 });
    return runs.map(toRow);
  }

  countSince(since: Date): Promise<number> {
    return this.ds.getRepository(ProblemFixRun).count({ where: { startedAt: MoreThanOrEqual(since) } });
  }

  async update(id: string, patch: ProblemFixRunPatch, onlyIn: readonly string[] | null, tx?: TransactionContext): Promise<boolean> {
    const qb = managerOf(tx, this.ds.manager).getRepository(ProblemFixRun).createQueryBuilder().update().set(patch).where('id = :id', { id });
    if (onlyIn) qb.andWhere('status IN (:...onlyIn)', { onlyIn });
    return ((await qb.execute()).affected ?? 0) > 0;
  }

  async activeTicketIds(ticketIds: string[]): Promise<string[]> {
    if (ticketIds.length === 0) return [];
    const runs = await this.ds.getRepository(ProblemFixRun).find({ select: { ticketId: true }, where: { ticketId: In(ticketIds), status: In([...PROBLEM_FIX_ACTIVE_STATUSES]) } });
    return runs.map((r) => r.ticketId);
  }

  async expired(now: Date): Promise<ProblemFixRunRow[]> {
    const runs = await this.ds.getRepository(ProblemFixRun).find({ where: { status: In([...PROBLEM_FIX_ACTIVE_STATUSES]), expiresAt: LessThan(now) }, take: 100 });
    return runs.map(toRow);
  }

  async ticketFacts(ticketId: string): Promise<ProblemFixTicketFacts | null> {
    const t = await this.ds.getRepository(Ticket).findOneBy({ id: ticketId });
    if (!t) return null;
    const type = await this.ds.getRepository(TicketType).findOneBy({ id: t.typeId });
    return { id: t.id, number: Number(t.number), title: t.title, details: t.details, typeId: t.typeId, typeNameAr: type?.nameAr ?? '', typeNameEn: type?.nameEn ?? '', status: t.status, senderUserId: t.senderUserId };
  }
}
