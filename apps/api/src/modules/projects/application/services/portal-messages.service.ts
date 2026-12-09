import { Injectable } from '@nestjs/common';
import type { PortalMessageDto } from '@arweqah-platform/shared';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { FilesService } from '../../../../core/files/application/files.service';
import type { StoredFile } from '../../../../core/files/domain/stored-file.entity';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectRequestMessageRepository } from '../../domain/contracts/project-request-message.repository';
import type { MessageView } from '../../domain/types/project-request-message.types';
import { PortalRequestsReadService } from './portal-requests-read.service';

/** The conversation of a shared request as the owner party reads it: the team's messages and its own, text only. A request that is not shared has no conversation for it (404). */
@Injectable()
export class PortalMessagesService {
  constructor(
    private readonly messages: ProjectRequestMessageRepository,
    private readonly requests: PortalRequestsReadService,
    private readonly people: PeopleLookupService,
    private readonly files: FilesService,
  ) {}

  /** The stored file of a message attachment of a shared request, for the preview window or the download. */
  async fileOf(projectId: string, requestId: string, entry: { messageId: string; entryId: string }): Promise<StoredFile> {
    await this.requests.sharedOne(projectId, requestId);
    const fileId = await this.messages.fileOf(entry.messageId, entry.entryId);
    if (!fileId || !(await this.messages.find(requestId, entry.messageId))) throw new NotFoundError('ProjectRequestMessageFile', entry.entryId);
    return this.files.getGranted(fileId);
  }

  async list(projectId: string, requestId: string, stakeholderId: string | null): Promise<PortalMessageDto[]> {
    await this.requests.sharedOne(projectId, requestId);
    const rows = await this.messages.list(requestId);
    const names = await this.people.describe([...new Set(rows.flatMap((m) => (m.authorUserId ? [m.authorUserId] : [])))]);
    const stored = new Map(await Promise.all([...new Set(rows.flatMap((m) => m.files.map((f) => f.fileId)))].map(async (id) => [id, await this.files.getGranted(id)] as const)));
    const authorOf = (m: MessageView): { ar: string; en: string } => {
      if (m.side === 'owner' && !m.authorUserId) return { ar: m.authorName ?? '', en: m.authorName ?? '' };
      const team = m.authorUserId ? names.get(m.authorUserId) : undefined;
      return { ar: team?.nameAr ?? '', en: team?.nameEn ?? '' };
    };
    return rows.map((m) => ({ id: m.id, parentId: m.parentId, authorNameAr: authorOf(m).ar, authorNameEn: authorOf(m).en, side: m.side, recordedByTeam: m.side === 'owner' && !!m.authorUserId, body: m.body, deleted: m.deleted, createdAt: m.createdAt.toISOString(), files: m.files.map((f) => ({ id: f.id, name: f.name, size: stored.get(f.fileId)?.size ?? null, contentType: stored.get(f.fileId)?.contentType ?? null })), mine: m.side === 'owner' && !!stakeholderId && m.authorStakeholderId === stakeholderId }));
  }
}
