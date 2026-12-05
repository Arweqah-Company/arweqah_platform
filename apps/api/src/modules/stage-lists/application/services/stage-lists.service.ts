import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { StageListDto, UpsertStageListInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { StageListDocumentsPort } from '../../domain/contracts/stage-list-documents.port';
import { StageListRepository } from '../../domain/contracts/stage-list.repository';
import { StageItemDocumentUnknownError, StageItemNameTakenError } from '../../domain/errors/stage-list.errors';
import { STAGE_LIST_AUDIT } from '../messages/stage-list.messages';
import { toStageListDto } from '../transformers/stage-list.transformer';

@Injectable()
export class StageListsService {
  constructor(
    private readonly repo: StageListRepository,
    private readonly documents: StageListDocumentsPort,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  async list(): Promise<StageListDto[]> {
    const items = await this.repo.list();
    const names = await this.documents.namesByCode(items.filter((i) => i.linkKind === 'document' && i.linkRef).map((i) => i.linkRef as string));
    return items.map((i) => toStageListDto(i, names));
  }

  /** The names of document types by code (a project's own extra items link to document types too). */
  documentNames(codes: string[]): Promise<Map<string, string>> {
    return this.documents.namesByCode(codes);
  }

  async create(input: UpsertStageListInput, actorId: string): Promise<StageListDto> {
    await this.check(input);
    const id = await this.tx.run((tx) => this.repo.insert(input, tx));
    this.audit(actorId, STAGE_LIST_AUDIT.created, id, { stage: input.stage, name: input.name, linkKind: input.linkKind });
    return this.get(id);
  }

  async update(id: string, input: UpsertStageListInput, actorId: string): Promise<StageListDto> {
    await this.require(id);
    await this.check(input, id);
    await this.tx.run((tx) => this.repo.update(id, input, tx));
    this.audit(actorId, STAGE_LIST_AUDIT.updated, id, { stage: input.stage, name: input.name, linkKind: input.linkKind });
    return this.get(id);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const item = await this.require(id);
    await this.tx.run((tx) => this.repo.softDelete(id, tx));
    this.audit(actorId, STAGE_LIST_AUDIT.deleted, id, { stage: item.stage, name: item.name });
  }

  private async check(input: UpsertStageListInput, exceptId?: string): Promise<void> {
    if (await this.repo.nameTaken(input.stage, input.name, exceptId)) throw new StageItemNameTakenError();
    if (input.linkKind === 'document' && input.linkRef) {
      const known = await this.documents.namesByCode([input.linkRef]);
      if (!known.has(input.linkRef)) throw new StageItemDocumentUnknownError();
    }
  }

  private async get(id: string): Promise<StageListDto> {
    const item = await this.require(id);
    const names = await this.documents.namesByCode(item.linkKind === 'document' && item.linkRef ? [item.linkRef] : []);
    return toStageListDto(item, names);
  }

  private async require(id: string) {
    const item = await this.repo.find(id);
    if (!item) throw new NotFoundError('StageListItem', id);
    return item;
  }

  private audit(actorId: string, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'stage_list', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
