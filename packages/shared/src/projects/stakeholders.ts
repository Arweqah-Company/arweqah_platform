import { z } from 'zod';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A stakeholder: a person of the owner party in one project. The e-mail is the person's login to the owner link and is unique inside the project. */
export const stakeholderSchema = z.strictObject({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().max(200).regex(EMAIL),
  phone: z.string().trim().max(30).nullish().transform((v) => v || null),
});
export type StakeholderInput = z.infer<typeof stakeholderSchema>;

export const STAKEHOLDER_ACCESS = ['none', 'on', 'off'] as const;
export type StakeholderAccess = (typeof STAKEHOLDER_ACCESS)[number];

export const stakeholdersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  access: z.enum(STAKEHOLDER_ACCESS).optional(),
});
export type StakeholdersQuery = z.infer<typeof stakeholdersQuerySchema>;

export interface StakeholderDto {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  access: StakeholderAccess;
  lastLoginAt: string | null;
  /** True while five wrong passwords keep the person out of the owner link (until the lock ends or the manager opens it). */
  locked: boolean;
}

/** The answer of granting access or regenerating the password: the password is shown once and never stored in the clear. */
export interface StakeholderPasswordDto {
  stakeholder: StakeholderDto;
  password: string;
}
