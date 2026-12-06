import { z } from 'zod';

/** The ten parts of a project the manager can share with the owner party. Requests are shared one by one (their own flag); the others are shared as a whole section. */
export const OWNER_SHARE_SECTIONS = ['requests', 'plan', 'product_log', 'risks', 'targets', 'files', 'payments', 'costs', 'reports', 'chats'] as const;
export type OwnerShareSection = (typeof OWNER_SHARE_SECTIONS)[number];

/** The sections that can be switched on today (the rest wait for their tab to be built). */
export const OWNER_SHARE_AVAILABLE: readonly OwnerShareSection[] = ['plan', 'files', 'payments', 'costs'];

export const OWNER_LINK_STATUSES = ['none', 'active', 'disabled', 'expired'] as const;
export type OwnerLinkStatus = (typeof OWNER_LINK_STATUSES)[number];

/** Behaviour of the link: whether the client may create requests for the team, whether it gets an e-mail on each update, and the day the link stops working. */
export const ownerLinkSettingsSchema = z.strictObject({
  allowRequests: z.boolean(),
  notifyEmail: z.boolean(),
  expiresOn: z.iso.date(),
});
export type OwnerLinkSettingsInput = z.infer<typeof ownerLinkSettingsSchema>;

/** The sections shared with the owner party (a section not listed is closed). */
export const ownerSharesSchema = z.strictObject({
  sections: z.array(z.enum(OWNER_SHARE_SECTIONS)).max(OWNER_SHARE_SECTIONS.length),
});
export type OwnerSharesInput = z.infer<typeof ownerSharesSchema>;

export interface OwnerLinkDto {
  status: OwnerLinkStatus;
  /** The full address to give the client; null before the link exists. */
  url: string | null;
  expiresOn: string | null;
  allowRequests: boolean;
  notifyEmail: boolean;
  /** How many stakeholders can enter now. */
  accessCount: number;
  createdAt: string | null;
}

export interface OwnerShareDto {
  section: OwnerShareSection;
  /** False while the section's tab is not built yet. */
  available: boolean;
  shared: boolean;
}

export interface OwnerSharesDto {
  sections: OwnerShareDto[];
}
