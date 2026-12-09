import { z } from 'zod';
import { INVOICE_STAGES, type InvoiceStageId } from './settings';

/** One step of a payment's billing path: `id` is the permission suffix (`projects.payments.step_<id>`), `stage` the stage it belongs to and `index` its place in that stage's steps. */
export interface PaymentStepDef {
  id: string;
  stage: InvoiceStageId;
  index: number;
  /** The step takes one file. */
  attach: boolean;
  /** May be skipped and never holds the path back. */
  optional: boolean;
}

/** The twelve fixed steps of the four stages that have steps (the first stage, «deliverables completed», has none); «ask for a change» to the draft is an action on the fourth step, not a step. */
export const PAYMENT_STEPS: readonly PaymentStepDef[] = [
  { id: 'd1', stage: 'draft', index: 0, attach: false, optional: false },
  { id: 'd2', stage: 'draft', index: 1, attach: false, optional: false },
  { id: 'd3', stage: 'draft', index: 2, attach: false, optional: false },
  { id: 'd4', stage: 'draft', index: 3, attach: false, optional: false },
  { id: 'd5', stage: 'draft', index: 4, attach: true, optional: false },
  { id: 'i1', stage: 'inv', index: 0, attach: false, optional: false },
  { id: 'i2', stage: 'inv', index: 1, attach: false, optional: false },
  { id: 'i3', stage: 'inv', index: 2, attach: false, optional: false },
  { id: 'i4', stage: 'inv', index: 3, attach: true, optional: false },
  { id: 'c1', stage: 'cert', index: 0, attach: true, optional: false },
  { id: 't1', stage: 'col', index: 0, attach: false, optional: true },
  { id: 't2', stage: 'col', index: 1, attach: false, optional: false },
];

export const PAYMENT_STEP_IDS = PAYMENT_STEPS.map((s) => s.id);
export type PaymentStepId = (typeof PAYMENT_STEPS)[number]['id'];

/** The steps of one stage, in their order. */
export const stepsOfStage = (stage: InvoiceStageId): PaymentStepDef[] => PAYMENT_STEPS.filter((s) => s.stage === stage);

/** The name, the role in charge (Arabic and English) of a step, from the fixed table of stages. */
export function stepText(step: PaymentStepDef): { ar: string; en: string; roleAr: string; roleEn: string } {
  const stage = INVOICE_STAGES.find((s) => s.id === step.stage);
  const text = stage?.steps[step.index] as { ar: string; en: string; roleAr: string; roleEn: string };
  return text;
}

export const completeStepSchema = z.strictObject({ fileId: z.uuid().optional(), skip: z.boolean().optional() });
export type CompleteStepInput = z.infer<typeof completeStepSchema>;

export const reviseDraftSchema = z.strictObject({ reason: z.string().trim().min(1).max(1000) });
export type ReviseDraftInput = z.infer<typeof reviseDraftSchema>;

/** The stage to put a payment at: one of the five, or `done` (every stage done). */
export const setStageSchema = z.strictObject({ stage: z.enum(['deliv', 'draft', 'inv', 'cert', 'col', 'done']) });
export type SetStageInput = z.infer<typeof setStageSchema>;

export type PathPerson = { userId: string; nameAr: string; nameEn: string };

export interface PathStepDto {
  id: string;
  /** `done` · `next` (the one to do now) · `optional` (open, may be skipped) · `later`. */
  status: 'done' | 'next' | 'optional' | 'later';
  doneBy: PathPerson | null;
  doneAt: string | null;
  fileName: string | null;
  manual: boolean;
  skipped: boolean;
  /** The caller holds the step's key, so the button shows. */
  canDo: boolean;
  /** The caller may take the step back (key held, not moved by hand). */
  canUndo: boolean;
}

export interface PathStageDto {
  id: InvoiceStageId;
  status: 'done' | 'current' | 'later';
  steps: PathStepDto[];
  /** The first stage only: deliverables at 100 % of the payment's deliverables. */
  deliverables: { done: number; total: number } | null;
  /** The stage was moved by hand. */
  manual: boolean;
}

export interface DraftRevisionDto {
  reason: string;
  by: PathPerson | null;
  at: string;
}

/** What the payment-path window shows. */
export interface PaymentPathDto {
  paymentId: string;
  name: string;
  percent: number;
  amount: number | null;
  dueOn: string | null;
  deliverables: { id: string; code: string; name: string }[];
  stages: PathStageDto[];
  /** The current stage, or `done`. */
  current: InvoiceStageId | 'done';
  revisions: DraftRevisionDto[];
  canRevise: boolean;
  canSetStage: boolean;
  canPrintDraft: boolean;
  canPrintInvoice: boolean;
}

/** The two columns of the payments table: the stage the payment is at and what comes next. */
export interface PaymentBillingDto {
  current: InvoiceStageId | 'done';
  /** 1-based place of the current stage in the project's order, 0 when done. */
  position: number;
  /** The step to do next (null in the first stage and when done), and whether the caller may do it. */
  next: { id: string; canDo: boolean } | null;
  deliverables: { done: number; total: number };
}

export interface PrintDocumentDto {
  kind: 'draft' | 'invoice';
  number: string;
  projectName: string;
  client: string | null;
  paymentName: string;
  date: string;
  deliverables: { code: string; name: string }[];
  /** Null without the amounts key. */
  beforeTax: number | null;
  vatPercent: number | null;
  vat: number | null;
  total: number | null;
}
