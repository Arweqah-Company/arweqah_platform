import { z } from 'zod';

/** The five stages of a project (the same in every project). */
export const PROJECT_STAGES = [
  { number: 0, ar: 'التأسيس', en: 'Setup' },
  { number: 1, ar: 'التخطيط', en: 'Planning' },
  { number: 2, ar: 'التنفيذ', en: 'Execution' },
  { number: 3, ar: 'الأرشفة', en: 'Archiving' },
  { number: 4, ar: 'الإغلاق', en: 'Closing' },
] as const;

/** The conditions of the platform an item can be linked to: the item is not complete until the condition holds (checked inside the project, phase 2). */
export const STAGE_LIST_CONDITIONS = [
  { key: 'contract', ar: 'بيانات العقد مُدخلة', en: 'Contract details entered' },
  { key: 'team', ar: 'فريق المشروع فيه عضو', en: 'The project team has a member' },
  { key: 'plan', ar: 'الخطة فيها مخرج واحد على الأقل', en: 'The plan has at least one deliverable' },
  { key: 'budget', ar: 'ميزانية المخرجات مُدخلة', en: 'The deliverables budget is entered' },
  { key: 'pays', ar: 'خطة الدفعات مُدخلة', en: 'The payments plan is entered' },
  { key: 'report', ar: 'صدر تقرير حالة', en: 'A status report was issued' },
  { key: 'costs', ar: 'لا بنود صرف غير مسوّاة', en: 'No unsettled spending items' },
  { key: 'folders', ar: 'مجلدات الملفات الإلزامية مكتملة', en: 'The required file folders are complete' },
] as const;
export type StageListConditionKey = (typeof STAGE_LIST_CONDITIONS)[number]['key'];

export const STAGE_LINK_KINDS = ['none', 'document', 'condition'] as const;
export type StageLinkKind = (typeof STAGE_LINK_KINDS)[number];

const DOCUMENT_CODE = /^\d{1,2}\.\d{1,3}$/;

/** An item of a stage list: its stage, its name and what it is linked to (nothing, a document type by its code, or a condition of the platform). */
export const upsertStageListSchema = z
  .strictObject({
    stage: z.number().int().min(0).max(4),
    name: z.string().trim().min(2).max(200),
    linkKind: z.enum(STAGE_LINK_KINDS).default('none'),
    linkRef: z.string().trim().max(30).nullish().transform((v) => v || null),
  })
  .superRefine((v, ctx) => {
    if (v.linkKind === 'none' && v.linkRef !== null) ctx.addIssue({ code: 'custom', path: ['linkRef'], message: 'No link takes no reference' });
    if (v.linkKind === 'document' && !(v.linkRef !== null && DOCUMENT_CODE.test(v.linkRef))) ctx.addIssue({ code: 'custom', path: ['linkRef'], message: 'Choose the document type' });
    if (v.linkKind === 'condition' && !STAGE_LIST_CONDITIONS.some((c) => c.key === v.linkRef)) ctx.addIssue({ code: 'custom', path: ['linkRef'], message: 'Choose the condition' });
  });
export type UpsertStageListInput = z.infer<typeof upsertStageListSchema>;

export interface StageListDto {
  id: string;
  stage: number;
  name: string;
  linkKind: StageLinkKind;
  /** A document type code (`0.1`) or a condition key (`contract`); null when there is no link. */
  linkRef: string | null;
  /** The name of the linked document type (null for the other kinds, or when that document was deleted). */
  documentName: string | null;
}
