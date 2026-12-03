import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { projectKeyOf, type AddFileEntryInput, type ProjectFileEntryDto, type ProjectFilesDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { FilesService } from '../../../../core/files/application/files.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { ProjectDocumentsService } from '../../../project-documents/application/services/project-documents.service';
import { ProjectFileRepository } from '../../domain/contracts/project-file.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectFileDocumentUnknownError, ProjectFileKindError } from '../../domain/errors/project.errors';
import type { FileEntryView } from '../../domain/types/project-file.types';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';

const KEY = { view: projectKeyOf('files', 'view'), upload: projectKeyOf('files', 'upload'), link: projectKeyOf('files', 'add_link'), preview: projectKeyOf('files', 'preview'), download: projectKeyOf('files', 'download'), delete: projectKeyOf('files', 'delete'), required: projectKeyOf('files', 'required') };

/** The files and links under the document types of one project. A file is uploaded first (core files, by its owner), then attached here by its id; reading, previewing and downloading are decided by the caller's team role in this project. */
@Injectable()
export class ProjectFilesService {
  constructor(
    private readonly repo: ProjectFileRepository,
    private readonly projects: ProjectRepository,
    private readonly documents: ProjectDocumentsService,
    private readonly files: FilesService,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  async list(projectId: string, actorId: string): Promise<ProjectFilesDto> {
    await this.guard(projectId, actorId, KEY.view);
    const entries = await this.repo.list(projectId);
    const [base, stored, people, overrides] = await Promise.all([this.documents.list(), this.storedOf(entries), this.people.describe(entries.flatMap((e) => (e.addedBy ? [e.addedBy] : []))), this.repo.requiredOverrides(projectId)]);
    const documents = base.map((d) => ({ ...d, required: overrides.get(d.code) ?? d.required }));
    return { documents, entries: entries.map((e) => this.toDto(e, stored.get(e.fileId ?? ''), people.get(e.addedBy ?? ''))) };
  }

  async add(projectId: string, docCode: string, input: AddFileEntryInput, actorId: string): Promise<void> {
    await this.guard(projectId, actorId, input.fileId ? KEY.upload : KEY.link);
    const document = (await this.documents.list()).find((d) => d.code === docCode);
    if (!document) throw new ProjectFileDocumentUnknownError();
    const stored = input.fileId ? await this.files.getOwned(input.fileId, actorId) : null;
    const name = stored ? stored.originalName : (input.url as string);
    await this.tx.run(async (tx) => {
      await this.repo.insert(projectId, { docCode, kind: stored ? 'file' : 'link', fileId: stored?.id ?? null, url: input.url, name, addedBy: actorId }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.fileAdded, params: { name, document: document.name } }, tx);
    });
    this.audit(actorId, PROJECT_AUDIT.fileAdded, projectId, { docCode });
  }

  /** «Required» of one document type for this project only (the default stays in the document types page). */
  async setRequired(projectId: string, docCode: string, required: boolean, actorId: string): Promise<void> {
    await this.guard(projectId, actorId, KEY.required);
    const document = (await this.documents.list()).find((d) => d.code === docCode);
    if (!document) throw new ProjectFileDocumentUnknownError();
    await this.tx.run(async (tx) => {
      await this.repo.setRequired(projectId, docCode, required, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: required ? PROJECT_LOG.requiredOn : PROJECT_LOG.requiredOff, params: { document: document.name } }, tx);
    });
    this.audit(actorId, PROJECT_AUDIT.requiredChanged, projectId, { docCode, required });
  }

  async remove(projectId: string, entryId: string, actorId: string): Promise<void> {
    await this.guard(projectId, actorId, KEY.delete);
    const entry = await this.require(projectId, entryId);
    await this.tx.run(async (tx) => {
      await this.repo.softDelete(entryId, actorId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.fileDeleted, params: { name: entry.name } }, tx);
    });
    this.audit(actorId, PROJECT_AUDIT.fileDeleted, projectId, { docCode: entry.docCode });
  }

  /** The stored file of an entry for the preview window or the download (a link has neither). */
  async fileOf(projectId: string, entryId: string, actorId: string, use: 'preview' | 'download'): Promise<StoredFile> {
    await this.guard(projectId, actorId, KEY[use]);
    const entry = await this.require(projectId, entryId);
    if (!entry.fileId) throw new ProjectFileKindError();
    return this.files.getGranted(entry.fileId);
  }

  private async storedOf(entries: FileEntryView[]): Promise<Map<string, StoredFile>> {
    const ids = [...new Set(entries.flatMap((e) => (e.fileId ? [e.fileId] : [])))];
    return new Map(await Promise.all(ids.map(async (id) => [id, await this.files.getGranted(id)] as const)));
  }

  private toDto(e: FileEntryView, stored: StoredFile | undefined, person: { nameAr: string; nameEn: string } | undefined): ProjectFileEntryDto {
    return { id: e.id, docCode: e.docCode, kind: e.kind, name: e.name, size: stored?.size ?? null, contentType: stored?.contentType ?? null, url: e.url, addedByNameAr: person?.nameAr ?? null, addedByNameEn: person?.nameEn ?? null, addedAt: e.addedAt.toISOString() };
  }

  private async guard(projectId: string, actorId: string, key: string): Promise<void> {
    if (!(await this.projects.find(projectId))) throw new NotFoundError('Project', projectId);
    await this.access.assertKey(actorId, projectId, key);
  }

  private async require(projectId: string, id: string): Promise<FileEntryView> {
    const found = await this.repo.find(projectId, id);
    if (!found) throw new NotFoundError('ProjectFileEntry', id);
    return found;
  }

  private audit(actorId: string, action: string, projectId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'project', entityId: projectId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
