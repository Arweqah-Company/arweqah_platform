export interface MessageFileView {
  id: string;
  fileId: string;
  name: string;
}

export interface MessageView {
  id: string;
  requestId: string;
  parentId: string | null;
  authorUserId: string | null;
  authorStakeholderId: string | null;
  authorName: string | null;
  side: 'team' | 'owner';
  body: string;
  edited: boolean;
  deleted: boolean;
  createdAt: Date;
  files: MessageFileView[];
  /** The people who liked it. */
  likedBy: string[];
}

export interface MessageWrite {
  requestId: string;
  parentId: string | null;
  authorUserId: string | null;
  authorStakeholderId?: string | null;
  authorName?: string | null;
  side: 'team' | 'owner';
  body: string;
}
