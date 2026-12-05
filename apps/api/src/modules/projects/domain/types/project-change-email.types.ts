import type { ChangeEmailStatus } from '@arweqah-platform/shared';

export interface ChangeEmailView {
  id: string;
  changeId: string;
  to: string[];
  failed: string[];
  subject: string;
  body: string;
  attachPdf: boolean;
  status: ChangeEmailStatus;
  error: string | null;
  sentBy: string | null;
  sentAt: Date;
}

export type ChangeEmailWrite = Omit<ChangeEmailView, 'id' | 'sentAt'>;
