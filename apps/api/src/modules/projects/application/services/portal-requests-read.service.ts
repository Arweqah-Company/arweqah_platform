import { Injectable } from '@nestjs/common';
import type { PortalRequestDto, PortalRequestRowDto } from '@arweqah-platform/shared';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { FilesService } from '../../../../core/files/application/files.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { ProjectRequestRepository } from '../../domain/contracts/project-request.repository';
import { holderOf } from '../../domain/rules/request-flow';
import type { RequestView } from '../../domain/types/project-request.types';

/** The team-only action codes an owner party never sees (who assigned, what the due date changed to and why, sharing switches). */
const OWNER_VISIBLE_ACTIONS = new Set(['created', 'advanced', 'responded', 'rejected', 'cancelled', 'attached']);

export const requestRow = (r: RequestView): PortalRequestRowDto => ({ id: r.id, seq: r.seq, type: r.type, title: r.title, dueAt: r.dueAt.toISOString(), holder: holderOf(r), cancelled: r.cancelled });

/** What the owner party reads of the requests: only those the team marked as shared, and only the fields an owner party may see. Every method is scoped to the project of the caller's session. */
@Injectable()
export class PortalRequestsReadService {
  constructor(
    private readonly repo: ProjectRequestRepository,
    private readonly files: FilesService,
  ) {}

  /** The shared requests of the project (the team's own and the ones the owner party started), newest first. */
  async shared(projectId: string): Promise<RequestView[]> {
    return (await this.repo.list(projectId)).filter((r) => r.sharedWithOwner).sort((a, b) => b.seq - a.seq);
  }

  async list(projectId: string): Promise<PortalRequestRowDto[]> {
    return (await this.shared(projectId)).map(requestRow);
  }

  /** One shared request with its files and its history; one that is not shared, or belongs to another project, is a 404. */
  async one(projectId: string, id: string): Promise<PortalRequestDto> {
    const found = await this.sharedOne(projectId, id);
    const stored = new Map(await Promise.all(found.files.map(async (f) => [f.fileId, await this.files.getGranted(f.fileId)] as const)));
    return {
      ...requestRow(found),
      priority: found.priority,
      description: found.description,
      step: found.step,
      files: found.files.map((f) => ({ id: f.id, name: f.name, size: stored.get(f.fileId)?.size ?? null, contentType: stored.get(f.fileId)?.contentType ?? null })),
      actions: found.actions.filter((a) => OWNER_VISIBLE_ACTIONS.has(a.action)).map((a) => ({ id: a.id, action: a.action, side: a.side, step: a.params.step ?? null, at: a.at.toISOString() })),
    };
  }

  async fileOf(projectId: string, id: string, entryId: string): Promise<StoredFile> {
    await this.sharedOne(projectId, id);
    const fileId = await this.repo.fileOf(id, entryId);
    if (!fileId) throw new NotFoundError('ProjectRequestFile', entryId);
    return this.files.getGranted(fileId);
  }

  async sharedOne(projectId: string, id: string): Promise<RequestView> {
    const found = await this.repo.find(projectId, id);
    if (!found || !found.sharedWithOwner) throw new NotFoundError('ProjectRequest', id);
    return found;
  }
}
