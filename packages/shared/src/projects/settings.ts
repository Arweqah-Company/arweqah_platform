import { z } from 'zod';

/** The last level of the plan: 3 = detailed activity (four levels, the default), 2 = general activity (three levels). */
export const PLAN_LAST_LEVELS = [3, 2] as const;
export type PlanLastLevel = (typeof PLAN_LAST_LEVELS)[number];

/** The sections an owner of the key can hide for one project (the eleven that can be hidden; overview and settings are fixed). */
export const HIDEABLE_PROJECT_SECTIONS = ['plan', 'requests', 'records', 'targets', 'files', 'payments', 'costs', 'reports', 'chat', 'stake', 'tasks'] as const;
export type HideableProjectSection = (typeof HIDEABLE_PROJECT_SECTIONS)[number];

export const projectSettingsSchema = z.strictObject({
  planLastLevel: z.union([z.literal(3), z.literal(2)]),
  hiddenSections: z.array(z.enum(HIDEABLE_PROJECT_SECTIONS)).max(11),
});
export type ProjectSettingsInput = z.infer<typeof projectSettingsSchema>;

/** The five stages of the billing path: fixed in number and in steps; only their order changes per project. */
export const INVOICE_STAGES = [
  { id: 'deliv', ar: 'إنجاز المخرجات', en: 'Deliverables completed', noteAr: 'من الخطة مباشرة: تكتمل بإنجاز كل مخرجات الدفعة 100%', noteEn: 'Straight from the plan: complete when every deliverable of the payment is 100%', steps: [] },
  { id: 'draft', ar: 'مسودة الفاتورة', en: 'Invoice draft', noteAr: '', noteEn: '', steps: [{ ar: 'طلب إصدار مسودة', en: 'Request a draft', roleAr: 'مدير المشروع', roleEn: 'Project manager' }, { ar: 'اعتماد إصدار المسودة', en: 'Approve issuing the draft', roleAr: 'ضبط المشاريع', roleEn: 'Project control' }, { ar: 'إصدار المسودة', en: 'Issue the draft', roleAr: 'المحاسب', roleEn: 'Accountant' }, { ar: 'اعتماد مدير المشروع على المسودة', en: 'Project manager approves the draft', roleAr: 'مدير المشروع', roleEn: 'Project manager' }, { ar: 'إرفاق المسودة', en: 'Attach the draft', roleAr: 'المحاسب', roleEn: 'Accountant' }] },
  { id: 'inv', ar: 'فاتورة الدفعة', en: 'Payment invoice', noteAr: 'بناءً على تفاصيل آخر مسودة', noteEn: 'Built on the details of the latest draft', steps: [{ ar: 'طلب إصدار الفاتورة', en: 'Request the invoice', roleAr: 'مدير المشروع', roleEn: 'Project manager' }, { ar: 'اعتماد إصدار الفاتورة', en: 'Approve issuing the invoice', roleAr: 'المدير التنفيذي أو مدير قطاع التشغيل', roleEn: 'Executive director or operations sector manager' }, { ar: 'إصدار الفاتورة', en: 'Issue the invoice', roleAr: 'المحاسب', roleEn: 'Accountant' }, { ar: 'إرفاق الفاتورة', en: 'Attach the invoice', roleAr: 'المحاسب', roleEn: 'Accountant' }] },
  { id: 'cert', ar: 'شهادة الإنجاز', en: 'Completion certificate', noteAr: 'ملف مرفق', noteEn: 'An attached file', steps: [{ ar: 'إرفاق شهادة الإنجاز', en: 'Attach the completion certificate', roleAr: 'مدير المشروع', roleEn: 'Project manager' }] },
  { id: 'col', ar: 'تأكيد التحصيل', en: 'Collection confirmation', noteAr: '', noteEn: '', steps: [{ ar: 'التأكيد من طرف العميل', en: 'Confirmation by the client', roleAr: 'العميل', roleEn: 'Client' }, { ar: 'التأكيد النهائي من طرف الخزينة', en: 'Final confirmation by the treasury', roleAr: 'الخزينة', roleEn: 'Treasury' }] },
] as const;
export type InvoiceStageId = (typeof INVOICE_STAGES)[number]['id'];
export const DEFAULT_INVOICE_ORDER: InvoiceStageId[] = INVOICE_STAGES.map((s) => s.id);

/** A real calendar day (2026-13-45 is refused, not left for the database to fail on). */
const day = z.iso.date();

/** The billing path of one project: the order of the five stages (each once), the day it is effective from and the two durations. */
export const invoiceSettingsSchema = z
  .strictObject({
    stageOrder: z.array(z.enum(['deliv', 'draft', 'inv', 'cert', 'col'])).length(5),
    effectiveFrom: day.nullish().transform((v) => v ?? null),
    issueDays: z.number().int().min(1).max(90),
    certAlertDays: z.number().int().min(1).max(365),
  })
  .superRefine((v, ctx) => {
    if (new Set(v.stageOrder).size !== 5) ctx.addIssue({ code: 'custom', path: ['stageOrder'], message: 'Each stage appears once' });
  });
export type InvoiceSettingsInput = z.infer<typeof invoiceSettingsSchema>;

export interface InvoiceSettingsDto {
  stageOrder: InvoiceStageId[];
  effectiveFrom: string | null;
  issueDays: number;
  certAlertDays: number;
}

export type DeletedItemKind = 'stakeholder' | 'file';

/** An item deleted from a project that can be brought back from the settings. */
export interface DeletedItemDto {
  kind: DeletedItemKind;
  id: string;
  name: string;
  /** The tab it belonged to (`stake` or `files`). */
  section: 'stake' | 'files';
  deletedByNameAr: string | null;
  deletedByNameEn: string | null;
  deletedAt: string;
}
