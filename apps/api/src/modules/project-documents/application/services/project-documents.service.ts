import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { CreateProjectDocumentInput, ProjectDocumentDto, UpdateProjectDocumentInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { ProjectDocumentUsagePort } from '../../domain/contracts/project-document-usage.port';
import { ProjectDocumentRepository } from '../../domain/contracts/project-document.repository';
import { ProjectDocumentInUseError, ProjectDocumentNameTakenError } from '../../domain/errors/project-document.errors';
import { PROJECT_DOCUMENT_AUDIT } from '../messages/project-document.messages';
import { toProjectDocumentDto } from '../transformers/project-document.transformer';

@Injectable()
export class ProjectDocumentsService {
  constructor(
    private readonly repo: ProjectDocumentRepository,
    private readonly usage: ProjectDocumentUsagePort,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  async list(): Promise<ProjectDocumentDto[]> {
    return (await this.repo.list()).map(toProjectDocumentDto);
  }

  async create(input: CreateProjectDocumentInput, actorId: string): Promise<ProjectDocumentDto> {
    if (await this.repo.nameTaken(input.mainSection, input.name)) throw new ProjectDocumentNameTakenError();
    const id = await this.tx.run((tx) => this.repo.insert(input, tx));
    const created = await this.get(id);
    this.audit(actorId, PROJECT_DOCUMENT_AUDIT.created, id, { code: created.code, name: input.name, required: input.required });
    return created;
  }

  async update(id: string, input: UpdateProjectDocumentInput, actorId: string): Promise<ProjectDocumentDto> {
    const current = await this.get(id);
    if (await this.repo.nameTaken(current.mainSection, input.name, id)) throw new ProjectDocumentNameTakenError();
    await this.tx.run((tx) => this.repo.update(id, input, tx));
    this.audit(actorId, PROJECT_DOCUMENT_AUDIT.updated, id, { code: current.code, name: input.name, required: input.required });
    return this.get(id);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const current = await this.get(id);
    if (await this.usage.isUsed(id)) throw new ProjectDocumentInUseError();
    await this.tx.run((tx) => this.repo.softDelete(id, tx));
    this.audit(actorId, PROJECT_DOCUMENT_AUDIT.deleted, id, { code: current.code, name: current.name });
  }

  private async get(id: string): Promise<ProjectDocumentDto> {
    const found = await this.repo.find(id);
    if (!found) throw new NotFoundError('ProjectDocumentType', id);
    return toProjectDocumentDto(found);
  }

  private audit(actorId: string | null, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'project_document', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
