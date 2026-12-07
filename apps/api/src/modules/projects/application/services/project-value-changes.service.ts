import { Injectable } from '@nestjs/common';
import { CorePermission, type ValueChangeDto, type ValueReason } from '@arweqah-platform/shared';
import { NotFoundError } from '../../../../common/domain/domain-error';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectValueChangeRepository } from '../../domain/contracts/project-value-change.repository';
import { ProjectValueReasonInvalidError, ProjectValueReasonRequiredError } from '../../domain/errors/project.errors';
import { fits, isExecuted, realEdits } from '../../domain/rules/value-changes';
import type { ChangeItemOwner, ValueChangeWrite, ValueEdit } from '../../domain/types/project-value-change.types';

interface Ref { projectId: string; actorId: string }

/** The one place an agreed value's change is recorded (FR-275): without a reason nothing is saved; an item of an approved change request is marked executed (who, when, what was entered), an entry correction keeps its note. */
@Injectable()
export class ProjectValueChangesService {
  constructor(
    private readonly repo: ProjectValueChangeRepository,
    private readonly projects: ProjectRepository,
    private readonly members: ProjectMemberRepository,
    private readonly people: PeopleLookupService,
  ) {}

  /** Call inside the transaction that saves the values; throws before anything is written when the reason is missing or does not fit. */
  async record(ref: Ref, edits: ValueEdit[], reason: ValueReason | undefined, tx: TransactionContext): Promise<void> {
    const real = realEdits(edits);
    if (real.length === 0) return;
    if (!reason) throw new ProjectValueReasonRequiredError();
    const write = (e: ValueEdit, extra: Pick<ValueChangeWrite, 'reason' | 'itemId' | 'note' | 'fileId'>): ValueChangeWrite => ({ projectId: ref.projectId, kind: e.kind, recordId: e.recordId, recordName: e.recordName, before: e.before, after: e.after, changedBy: ref.actorId, ...extra });
    if (reason.type === 'correction') {
      await this.repo.insertChanges(real.map((e) => write(e, { reason: 'entry_correction', itemId: null, note: reason.note, fileId: reason.fileId ?? null })), tx);
      return;
    }
    const edit = real[0] as ValueEdit;
    if (real.length !== 1) throw new ProjectValueReasonInvalidError('an item covers one value at a time: change them one by one');
    await this.execute(ref, { edit, reason }, tx);
    await this.repo.insertChanges([write(edit, { reason: 'change_item', itemId: reason.itemId, note: null, fileId: null })], tx);
  }

  private async execute(ref: Ref, pick: { edit: ValueEdit; reason: Extract<ValueReason, { type: 'change_item' }> }, tx: TransactionContext): Promise<void> {
    const item = await this.usable(ref, pick.reason.itemId);
    const value = item.values[pick.reason.valueIndex];
    if (!value) throw new ProjectValueReasonInvalidError('the item has no such value');
    if (isExecuted(value)) throw new ProjectValueReasonInvalidError('this value of the item was already executed');
    if (!fits(value, pick.edit)) throw new ProjectValueReasonInvalidError('the item is about another value');
    const values = item.values.map((v, i) => (i === pick.reason.valueIndex ? { ...v, executedAt: new Date().toISOString(), executedBy: ref.actorId, appliedValue: pick.edit.after } : v));
    await this.repo.saveItemValues(item.id, values, tx);
  }

  private async usable(ref: Ref, itemId: string): Promise<ChangeItemOwner> {
    const item = await this.repo.findItem(itemId);
    if (!item || item.projectId !== ref.projectId) throw new NotFoundError('ChangeItem', itemId);
    if (item.changeStatus !== 'approved') throw new ProjectValueReasonInvalidError('its change request is not approved');
    return item;
  }

  /** The recorded changes the caller may read: every project for the scope «all», otherwise the projects they are on the team of. `correctionsOnly` is the operations list of entry corrections. */
  async list(ctx: AccessContext, correctionsOnly: boolean): Promise<ValueChangeDto[]> {
    const projectIds = ctx.scopeOf(CorePermission.ProjectsCorrectionsView) === 'all' ? null : await this.members.projectIdsOf(ctx.userId);
    const rows = await this.repo.listChanges({ projectIds, correctionsOnly });
    const names = new Map((await Promise.all([...new Set(rows.map((r) => r.projectId))].map((id) => this.projects.find(id)))).flatMap((p) => (p ? [[p.id, p.name] as const] : [])));
    const who = await this.people.describe(rows.map((r) => r.changedBy));
    return rows.map((r) => ({ id: r.id, projectId: r.projectId, projectName: names.get(r.projectId) ?? '', kind: r.kind, recordName: r.recordName, before: r.before, after: r.after, reason: r.reason, note: r.note, fileId: r.fileId, changeSeq: r.changeSeq, itemTitle: r.itemTitle, changedBy: who.get(r.changedBy) ? { userId: r.changedBy, nameAr: (who.get(r.changedBy) as { nameAr: string }).nameAr, nameEn: (who.get(r.changedBy) as { nameEn: string }).nameEn } : null, changedAt: r.createdAt.toISOString() }));
  }
}
