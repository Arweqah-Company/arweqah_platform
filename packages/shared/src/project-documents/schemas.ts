import { z } from 'zod';

/** The eleven fixed main sections of the project documents (numbered 0…10). */
export const PROJECT_DOCUMENT_SECTIONS = [
  { number: 0, ar: 'إدارة المشروع والحوكمة', en: 'Project management and governance' },
  { number: 1, ar: 'إدارة النطاق والمتطلبات', en: 'Scope and requirements' },
  { number: 2, ar: 'إدارة الجدول الزمني', en: 'Schedule' },
  { number: 3, ar: 'الإدارة المالية', en: 'Finance' },
  { number: 4, ar: 'إدارة أصحاب المصلحة', en: 'Stakeholders' },
  { number: 5, ar: 'إدارة الموارد والفريق', en: 'Resources and team' },
  { number: 6, ar: 'إدارة المخاطر والتحديات', en: 'Risks and issues' },
  { number: 7, ar: 'إدارة الجودة والمخرجات', en: 'Quality and deliverables' },
  { number: 8, ar: 'إدارة المشتريات والموردين', en: 'Procurement and suppliers' },
  { number: 9, ar: 'الاتصالات والمراسلات والاجتماعات', en: 'Communications and meetings' },
  { number: 10, ar: 'التسليم والإغلاق والدروس المستفادة', en: 'Delivery, closing and lessons learned' },
] as const;

export const MAIN_SECTION_NUMBERS = PROJECT_DOCUMENT_SECTIONS.map((s) => s.number);

/** The main section is chosen when the type is created and never changes; the code (`3.4`) is made by the API. */
export const createProjectDocumentSchema = z.strictObject({
  mainSection: z.number().int().min(0).max(10),
  name: z.string().trim().min(2).max(200),
  description: z.string().trim().max(500).nullish().transform((v) => v || null),
  required: z.boolean().default(false),
});
export type CreateProjectDocumentInput = z.infer<typeof createProjectDocumentSchema>;

export const updateProjectDocumentSchema = createProjectDocumentSchema.omit({ mainSection: true });
export type UpdateProjectDocumentInput = z.infer<typeof updateProjectDocumentSchema>;

export interface ProjectDocumentDto {
  id: string;
  /** `3.4`: the main section number and the sequence inside it. */
  code: string;
  mainSection: number;
  name: string;
  description: string | null;
  required: boolean;
}
