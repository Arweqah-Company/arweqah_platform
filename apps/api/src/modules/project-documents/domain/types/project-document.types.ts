export interface ProjectDocumentView {
  id: string;
  mainSection: number;
  seq: number;
  name: string;
  description: string | null;
  required: boolean;
}

export interface ProjectDocumentWrite {
  mainSection: number;
  name: string;
  description: string | null;
  required: boolean;
}
