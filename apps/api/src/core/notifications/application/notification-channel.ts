import type { EmailPurpose, NotificationChannel as ChannelName } from '@arweqah-platform/shared';
import type { Recipient } from '../domain/notification.repository';

export interface OutgoingMessage {
  title: string;
  body: string;
  link: string | null;
  purpose?: EmailPurpose;
}

/** Strategy: one class per delivery channel (email, SMS…). Adding a channel = adding a class. */
export abstract class NotificationChannel {
  abstract readonly name: Exclude<ChannelName, 'in_app'>;
  abstract send(recipient: Recipient, message: OutgoingMessage): Promise<void>;
}

/** DI token for the list of external channels. */
export const NOTIFICATION_CHANNELS = Symbol('NOTIFICATION_CHANNELS');

/** A file sent with a mail (a PDF of a change request, for one). */
export interface MailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: MailAttachment[];
  /** Why it is sent; recorded in the e-mail log (never the body). */
  purpose?: EmailPurpose;
}

/** What the mail server answered when it accepted the message. */
export interface MailReceipt {
  messageId: string | null;
  response: string | null;
}

export abstract class MailSender {
  abstract send(mail: OutgoingMail): Promise<MailReceipt>;
}

export abstract class SmsSender {
  abstract send(sms: { to: string; text: string }): Promise<void>;
}
