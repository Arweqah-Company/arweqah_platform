import { z } from 'zod';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = z.string().regex(DAY);
const optionalText = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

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
  stage: number;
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
