import { z } from 'zod';

export const CHANGE_EMAIL_STATUSES = ['sent', 'failed'] as const;
export type ChangeEmailStatus = (typeof CHANGE_EMAIL_STATUSES)[number];

/** Send a change request to the client by e-mail: who gets it (the client's address and the project's stakeholders), the subject and message (with `{{variables}}`), and whether the request's PDF goes with it. */
export const sendChangeEmailSchema = z.strictObject({
  to: z.array(z.email().max(254)).min(1).max(20),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().max(5000),
  attachPdf: z.boolean(),
});
export type SendChangeEmailInput = z.infer<typeof sendChangeEmailSchema>;

export interface ChangeEmailRecipientDto {
  email: string;
  name: string;
  source: 'client' | 'stakeholder';
}

/** What the e-mail window opens with: the people it can go to, the default subject and message (as templates and as they will read), and the variables a person can use. */
export interface ChangeEmailPreviewDto {
  recipients: ChangeEmailRecipientDto[];
  subject: string;
  body: string;
  renderedSubject: string;
  renderedBody: string;
  variables: string[];
  pdfName: string;
}

export interface ChangeEmailDto {
  id: string;
  changeId: string;
  to: string[];
  subject: string;
  attachPdf: boolean;
  status: ChangeEmailStatus;
  error: string | null;
  sentBy: { userId: string; nameAr: string; nameEn: string } | null;
  sentAt: string;
}

/** The latest e-mail of a change request, for the «Sent to client» column. */
export interface ChangeEmailSummaryDto {
  status: ChangeEmailStatus;
  at: string;
  count: number;
}
