export interface FileEntryView {
  id: string;
  projectId: string;
  docCode: string;
  kind: 'file' | 'link';
  fileId: string | null;
  url: string | null;
  name: string;
  addedBy: string | null;
  addedAt: Date;
}

export interface FileEntryWrite {
  docCode: string;
  kind: 'file' | 'link';
  fileId: string | null;
  url: string | null;
  name: string;
  addedBy: string;
}
