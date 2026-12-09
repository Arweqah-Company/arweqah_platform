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
  authorUserId: string | null;
  side: 'team' | 'owner';
  authorName: string | null;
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
  authorUserId: string | null;
  /** Only for a message of the owner party. */
  owner?: { stakeholderId: string; name: string };
  body: string;
  sharedWithOwner: boolean;
}

/** What the inbox shows of a thread for one reader. */
export interface ThreadSummaryView {
  recordId: string | null;
  lastBody: string | null;
  lastAt: Date | null;
  lastAuthorUserId: string | null;
  /** The name of the last writer when it is a person of the owner party. */
  lastOwnerName: string | null;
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
  authorUserId: string | null;
  side: 'team' | 'owner';
  authorName: string | null;
  authorStakeholderId: string | null;
  body: string;
  createdAt: Date;
}

/** The shared message an answer of the owner party points at: where it is, and who on the team wrote it (to tell them). */
export interface SharedParentView {
  id: string;
  threadId: string;
  authorUserId: string | null;
}
