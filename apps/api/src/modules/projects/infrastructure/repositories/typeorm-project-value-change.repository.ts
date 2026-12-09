import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { ChangeItemInput, ChangeStatus, ValueKind } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { ProjectValueChangeRepository } from '../../domain/contracts/project-value-change.repository';
import { ProjectChangeRequest } from '../../domain/entities/project-change-request.entities';
import { ProjectChangeItem, ProjectValueChange, type StoredItemValue } from '../../domain/entities/project-value-change.entities';
import type { ChangeItemOwner, ChangeItemView, ItemValueView, ValueChangeRow, ValueChangeWrite } from '../../domain/types/project-value-change.types';

const toValue = (v: StoredItemValue): ItemValueView => ({ kind: v.kind as ValueKind, recordId: v.recordId, newValue: v.newValue, executedAt: v.executedAt, executedBy: v.executedBy, appliedValue: v.appliedValue });
const toItem = (i: ProjectChangeItem): ChangeItemView => ({ id: i.id, changeId: i.changeId, title: i.title, values: i.values.map(toValue) });
const toRow = (c: ProjectValueChange, ref: { seq: number; title: string } | undefined): ValueChangeRow => ({ id: c.id, projectId: c.projectId, kind: c.kind as ValueKind, recordId: c.recordId, recordName: c.recordName, before: c.before, after: c.after, reason: c.reason as ValueChangeRow['reason'], itemId: c.itemId, note: c.note, fileId: c.fileId, changedBy: c.changedBy as string, createdAt: c.createdAt, changeSeq: ref?.seq ?? null, itemTitle: ref?.title ?? null });

@Injectable()
export class TypeOrmProjectValueChangeRepository extends ProjectValueChangeRepository {
  constructor(
    @InjectRepository(ProjectChangeItem) private readonly items: Repository<ProjectChangeItem>,
    @InjectRepository(ProjectValueChange) private readonly changes: Repository<ProjectValueChange>,
    @InjectRepository(ProjectChangeRequest) private readonly requests: Repository<ProjectChangeRequest>,
  ) {
    super();
  }

  async itemsOf(changeIds: string[]): Promise<ChangeItemView[]> {
    if (changeIds.length === 0) return [];
    return (await this.items.find({ where: { changeId: In(changeIds) }, order: { position: 'ASC' } })).map(toItem);
  }

  async findItem(itemId: string): Promise<ChangeItemOwner | null> {
    const item = await this.items.findOneBy({ id: itemId });
    const request = item ? await this.requests.findOneBy({ id: item.changeId }) : null;
    if (!item || !request) return null;
    return { ...toItem(item), projectId: request.projectId, changeStatus: request.status as ChangeStatus, changeSeq: request.seq };
  }

  async replaceItems(changeId: string, items: ChangeItemInput[], tx: TransactionContext): Promise<void> {
    const repo = managerOf(tx, this.items.manager).getRepository(ProjectChangeItem);
    await repo.delete({ changeId });
    if (items.length === 0) return;
    await repo.insert(items.map((it, position) => ({ changeId, position, title: it.title, values: it.values.map((v) => ({ kind: v.kind, recordId: v.recordId, newValue: v.newValue, executedAt: null, executedBy: null, appliedValue: null })) })));
  }

  async saveItemValues(itemId: string, values: ItemValueView[], tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.items.manager).update(ProjectChangeItem, { id: itemId }, { values });
  }

  async insertChanges(rows: ValueChangeWrite[], tx: TransactionContext): Promise<void> {
    if (rows.length) await managerOf(tx, this.changes.manager).getRepository(ProjectValueChange).insert(rows);
  }

  async listChanges(filter: { projectIds: string[] | null; correctionsOnly: boolean }): Promise<ValueChangeRow[]> {
    if (filter.projectIds && filter.projectIds.length === 0) return [];
    const where = { ...(filter.projectIds ? { projectId: In(filter.projectIds) } : {}), ...(filter.correctionsOnly ? { reason: 'entry_correction' } : {}) };
    const rows = await this.changes.find({ where, order: { createdAt: 'DESC' } });
    const itemIds = [...new Set(rows.flatMap((r) => (r.itemId ? [r.itemId] : [])))];
    const owners = new Map<string, { seq: number; title: string }>();
    for (const id of itemIds) {
      const found = await this.findItem(id);
      if (found) owners.set(id, { seq: found.changeSeq, title: found.title });
    }
    return rows.map((r) => toRow(r, r.itemId ? owners.get(r.itemId) : undefined));
  }
}
