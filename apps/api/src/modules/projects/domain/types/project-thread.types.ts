export interface ThreadView {
  id: string;
  projectId: string;
  recordId: string | null;
}

export interface ChatFileView {
  id: string;
  fileId: string;
  name: string;
}

export interface ChatMessageView {
  id: string;
  threadId: string;
  parentId: string | null;
  authorUserId: string;
  body: string;
  sharedWithOwner: boolean;
  edited: boolean;
  deleted: boolean;
  createdAt: Date;
  files: ChatFileView[];
  mentions: string[];
}

export interface ChatMessageWrite {
  threadId: string;
  parentId: string | null;
  authorUserId: string;
  body: string;
  sharedWithOwner: boolean;
}

/** What the inbox shows of a thread for one reader. */
export interface ThreadSummaryView {
  recordId: string | null;
  lastBody: string | null;
  lastAt: Date | null;
  lastAuthorUserId: string | null;
  unread: number;
  mentions: number;
}

/** A message the team marked «visible to the client», with what the portal needs of its thread. */
export interface SharedChatView {
  id: string;
  parentId: string | null;
  recordId: string | null;
  recordTitle: string | null;
  recordShared: boolean;
  authorUserId: string;
  body: string;
  createdAt: Date;
}
