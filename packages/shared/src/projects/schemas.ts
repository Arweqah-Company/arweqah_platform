import { z } from 'zod';
import { valueReasonSchema } from './value-changes';

/** A real calendar day (2026-13-45 is refused, not left for the database to fail on). */
const day = z.iso.date();
const optionalText = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

export const PROJECT_OUR_ROLES = ['solo', 'lead_partner', 'partner'] as const;
export type ProjectOurRole = (typeof PROJECT_OUR_ROLES)[number];

/** The contract of a project (one per project): its number and its value before tax go together. The value changes only by the manager's own edit, with a reason (FR-275). */
export const projectContractSchema = z.strictObject({
  contractNo: z.string().trim().min(1).max(100),
  signedOn: day.nullish().transform((v) => v ?? null),
  value: z.number().min(0).max(999_999_999_999),
  vatPercent: z.number().min(0).max(100).default(15),
  party: optionalText(200),
  ourRole: z.enum(PROJECT_OUR_ROLES).default('solo'),
});
export type ProjectContractInput = z.infer<typeof projectContractSchema>;

export interface ProjectContractDto {
  contractNo: string;
  signedOn: string | null;
  value: number;
  vatPercent: number;
  party: string | null;
  ourRole: ProjectOurRole;
}

/** A project, as the form of phase 1 writes it: only the name is required; the contract, the plan and the rest are filled inside the project (phase 2). */
export const upsertProjectSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(200),
    zohoCode: optionalText(50),
    managerUserId: z.uuid().nullish().transform((v) => v ?? null),
    portfolioId: z.uuid().nullish().transform((v) => v ?? null),
    clientId: z.uuid().nullish().transform((v) => v ?? null),
    startDate: day.nullish().transform((v) => v ?? null),
    endDate: day.nullish().transform((v) => v ?? null),
    /** Optional on create; on edit, omitted or null leaves the contract as it is (an edit of its value or of the end date needs a reason, FR-275). */
    contract: projectContractSchema.nullish().transform((v) => v ?? null),
    /** When the manager is changed: true takes the previous manager off the project team (they are replaced by the new one); false or left out keeps them on the team. */
    removePreviousManager: z.boolean().optional(),
    /** Why the contract value or the end date changes (FR-275); required when an existing one changes. */
    reason: valueReasonSchema.optional(),
  })
  .superRefine((v, ctx) => {
    if (v.startDate && v.endDate && v.endDate < v.startDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'The end cannot be before the start' });
  });
export type UpsertProjectInput = z.infer<typeof upsertProjectSchema>;

export const PROJECT_HEALTH = ['on_track', 'at_risk', 'off_track'] as const;
export type ProjectHealth = (typeof PROJECT_HEALTH)[number];

/** The filters of the list (all optional, all applied by the API). */
export const projectsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  portfolioId: z.uuid().optional(),
  stage: z.coerce.number().int().min(0).max(4).optional(),
  health: z.enum(PROJECT_HEALTH).optional(),
  managerId: z.uuid().optional(),
  clientId: z.uuid().optional(),
  startFrom: day.optional(),
  startTo: day.optional(),
});
export type ProjectsQuery = z.infer<typeof projectsQuerySchema>;

export interface ProjectDto {
  id: string;
  name: string;
  zohoCode: string | null;
  client: { id: string; name: string } | null;
  portfolio: { id: string; nameAr: string; nameEn: string } | null;
  manager: { userId: string; nameAr: string; nameEn: string } | null;
  startDate: string | null;
  endDate: string | null;
  contract: ProjectContractDto | null;
  stage: number;
  /** 3 = detailed activity is the last level (the default), 2 = general activity. */
  planLastLevel: 3 | 2;
  /** The sections hidden for this project. */
  hiddenSections: string[];
  /** Progress and plan are zero until the project interior exists (phase 2); the status follows from their gap. */
  progress: number;
  planned: number;
  health: ProjectHealth;
}

/** What the project form chooses from. */
export interface ProjectOptionsDto {
  clients: { id: string; name: string }[];
  portfolios: { id: string; nameAr: string; nameEn: string }[];
  /** The people who manage at least one project (the manager filter of the list). */
  managers: { userId: string; nameAr: string; nameEn: string }[];
}
