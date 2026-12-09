import { MENTION_TOKEN, type ChatMessageDto, type ChatThreadRowDto } from '@arweqah-platform/shared';
import { formatDate } from '@/shared/lib/format-date';

export type InboxFilter = 'all' | 'unread' | 'mentions';
export type SourceFilter = 'all' | ChatThreadRowDto['kind'];

/** The inbox rows that match the search box and the chip chosen. */
export function narrowThreads(rows: ChatThreadRowDto[], { term, filter, projectTitle, source = 'all' }: { term: string; filter: InboxFilter; projectTitle: string; source?: SourceFilter }): ChatThreadRowDto[] {
  const needle = term.trim().toLowerCase();
  return rows.filter((r) => (source === 'all' || r.kind === source) && (filter === 'all' || (filter === 'unread' ? r.unread > 0 : r.mentions > 0)) && (!needle || `${r.title || projectTitle} ${r.lastBody ?? ''}`.toLowerCase().includes(needle)));
}

/** A message's text as plain words: each mention is `@name`. */
export function plainText(message: Pick<ChatMessageDto, 'body' | 'people'>): string {
  return message.body.replace(MENTION_TOKEN, (_all, id: string) => `@${message.people.find((p) => p.id.toLowerCase() === id.toLowerCase())?.name ?? ''}`);
}

/** The id of the first message the reader has not seen: written after they last read, by someone else. Null when nothing is new. */
export function firstUnreadId(messages: ChatMessageDto[], readAt: string | null): string | null {
  return messages.find((m) => !m.mine && !m.deleted && (readAt === null || m.createdAt > readAt))?.id ?? null;
}

/** The day a message was written, as the date the platform shows (the day separators of the thread). */
export const dayOf = (iso: string): string => formatDate(iso);

/** Where the reader finds a conversation in its own place (the «view» button): the item of the records tab, or the request; the project's own conversation has none. */
export function viewPath(projectId: string, row: ChatThreadRowDto): string | null {
  if (row.kind === 'record') return `/projects/${projectId}/records?open=${row.ref}`;
  if (row.kind === 'request') return `/projects/${projectId}/requests?open=${row.ref}`;
  return null;
}
