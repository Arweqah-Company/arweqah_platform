import { z } from 'zod';
import { careerContentSchema, careerLearningSchema } from './content';

/**
 * The content file (FR-290): one workbook for what a title's path holds. What the file fills (a list, or a single field) replaces that of the
 * title; what it leaves empty stays. One title per request.
 */
export const careerImportContentSchema = careerContentSchema
  .omit({ learning: true })
  .partial()
  .extend({ learning: careerLearningSchema.partial().optional() })
  .refine((content) => Object.values(content).some((value) => value !== undefined), 'nothing to import');
export type CareerImportContent = z.infer<typeof careerImportContentSchema>;

/**
 * `POST /career/content-import`: `dryRun` (the default) only reports what the title's rows would do, with the version of the title it read; a real
 * run sends that version back, and a title saved by someone since is refused (`content_changed`).
 */
export const importCareerContentSchema = z.strictObject({
  titleCode: z.string().trim().min(1).max(40),
  content: careerImportContentSchema,
  dryRun: z.boolean().default(true),
  expectedVersion: z.number().int().min(0).optional(),
}).refine((input) => input.dryRun || input.expectedVersion !== undefined, { path: ['expectedVersion'], message: 'the previewed version is required to save' });
export type ImportCareerContentInput = z.infer<typeof importCareerContentSchema>;

export const CAREER_IMPORT_REASONS = ['title_not_found', 'content_changed'] as const;
export type CareerImportReason = (typeof CAREER_IMPORT_REASONS)[number];

export interface CareerContentImportResultDto {
  dryRun: boolean;
  status: 'updated' | 'unchanged' | 'rejected';
  reason: CareerImportReason | null;
  /** The version of the title's content that was read (absent for an unknown code). */
  version?: number;
}
