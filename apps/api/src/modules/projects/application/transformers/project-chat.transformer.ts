import { MENTION_TOKEN, type ChatThreadRowDto, type ChatMessageDto, type ChatPersonDto, type PortalChatMessageDto } from '@arweqah-platform/shared';
import type { ChatMessageView, SharedChatView, ThreadSummaryView } from '../../domain/types/project-thread.types';

export interface ChatNames {
  /** The author or mentioned person by user id. */
  get(id: string): { nameAr: string; nameEn: string } | undefined;
}

/** A message for the team: a deleted one has no text, files or mark; the people it mentions come with their names so the screen can draw them. */
export function toChatMessage(m: ChatMessageView, names: ChatNames, ctx: { actorId: string; sizeOf: (fileId: string) => { size: number | null; contentType: string | null } }): ChatMessageDto {
  const author = m.authorUserId ? names.get(m.authorUserId) : undefined;
  const people: ChatPersonDto[] = m.mentions.flatMap((id) => {
    const n = names.get(id);
    return n ? [{ id, name: n.nameAr }] : [];
  });
  return {
    id: m.id, parentId: m.parentId, author: author && m.authorUserId ? { userId: m.authorUserId, nameAr: author.nameAr, nameEn: author.nameEn } : null, side: m.side, ownerName: m.side === 'owner' ? m.authorName : null, body: m.body, people,
    files: m.files.map((f) => ({ id: f.id, name: f.name, ...ctx.sizeOf(f.fileId) })), edited: m.edited, deleted: m.deleted, createdAt: m.createdAt.toISOString(), sharedWithOwner: m.sharedWithOwner, mine: m.authorUserId !== null && m.authorUserId === ctx.actorId,
  };
}

/** The text with every mention turned into `@name` (the portal draws plain text). */
export const plainBody = (body: string, nameOf: (id: string) => string | undefined): string => body.replace(MENTION_TOKEN, (_all, id: string) => `@${nameOf(id.toLowerCase()) ?? ''}`.trimEnd());

const portalAuthor = (r: SharedChatView, nameOf: (id: string) => string | undefined): string => (r.side === 'owner' ? (r.authorName ?? '') : ((r.authorUserId && nameOf(r.authorUserId)) || ''));

/** What the owner party reads of a shared message: no files, no internal thread title (an item of the records tab only by its title when that item is itself shared), and a reply only to a message it can also see. */
export function toPortalChat(rows: SharedChatView[], nameOf: (id: string) => string | undefined, viewer: string | null = null): PortalChatMessageDto[] {
  const seen = new Set(rows.map((r) => r.id));
  return rows.map((r) => ({
    id: r.id, parentId: r.parentId && seen.has(r.parentId) ? r.parentId : null,
    thread: r.recordId === null ? { kind: 'project', title: null } : { kind: 'record', title: r.recordShared ? r.recordTitle : null },
    author: portalAuthor(r, nameOf), side: r.side, mine: r.side === 'owner' && viewer !== null && r.authorStakeholderId === viewer, body: plainBody(r.body, nameOf), createdAt: r.createdAt.toISOString(),
  }));
}

/** What names an inbox line before its figures. */
export interface ThreadHead {
  ref: string;
  kind: 'project' | 'record' | 'request';
  title: string;
  recordType: string | null;
  seq?: number | null;
}

/** One inbox line: its name, and the last message and counters of the thread when it has one. */
export function toThreadRow(head: ThreadHead, s: ThreadSummaryView | undefined, names: ChatNames): ChatThreadRowDto {
  const none: ThreadSummaryView = { recordId: null, lastBody: null, lastAt: null, lastAuthorUserId: null, lastOwnerName: null, unread: 0, mentions: 0 };
  const t = s ?? none;
  const author = t.lastAuthorUserId ? names.get(t.lastAuthorUserId) : undefined;
  return { ...head, seq: head.seq ?? null, lastBody: t.lastBody, lastAt: t.lastAt ? t.lastAt.toISOString() : null, lastAuthor: author ? author.nameAr : t.lastOwnerName, unread: t.unread, mentions: t.mentions };
}
