import { z } from 'zod';

/** The values agreed with the owner party (FR-275). The system never changes them by itself: the manager edits one and says why. A deliverable's quantity and price are not in this system's plan yet, so they are not listed. */
/** `payment_percent` is kept for records written before payments were entered by amount (FR-287); new ones use `payment_amount`. */
export const VALUE_KINDS = ['contract_value', 'contract_end', 'payment_percent', 'payment_amount', 'target_value'] as const;
export type ValueKind = (typeof VALUE_KINDS)[number];

/** Why an agreed value changes: a value of an item of an approved change request (shown as executed, with who and when), or an «entry correction» with a note and an optional document. */
export const valueReasonSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('change_item'), itemId: z.uuid(), valueIndex: z.number().int().min(0).max(19) }),
  z.strictObject({ type: z.literal('correction'), note: z.string().trim().min(3).max(1000), fileId: z.uuid().nullish() }),
]);
export type ValueReason = z.infer<typeof valueReasonSchema>;

/** One value an item of a change request asks to change: the kind, the record it belongs to (null for the contract) and the new value as text (a number, or a date for the contract end). */
/** The contract's value and end date belong to the project (no record); a payment or a target is named by its id. */
export const VALUE_KINDS_WITH_RECORD: readonly ValueKind[] = ['payment_percent', 'payment_amount', 'target_value'];
export const changeItemValueSchema = z
  .strictObject({
    kind: z.enum(VALUE_KINDS),
    recordId: z.uuid().nullish().transform((v) => v ?? null),
    newValue: z.string().trim().min(1).max(40),
  })
  .refine((v) => (VALUE_KINDS_WITH_RECORD.includes(v.kind) ? v.recordId !== null : v.recordId === null), { path: ['recordId'], message: 'record_mismatch' })
  .refine((v) => (v.kind === 'contract_end' ? /^\d{4}-\d{2}-\d{2}$/.test(v.newValue) : /^-?\d+(\.\d{1,2})?$/.test(v.newValue)), { path: ['newValue'], message: 'value_format' });
export const changeItemSchema = z.strictObject({
  title: z.string().trim().min(2).max(200),
  values: z.array(changeItemValueSchema).min(1).max(20),
});
export type ChangeItemInput = z.infer<typeof changeItemSchema>;

/** A value of an item as shown: executed when `executedAt` is set; `partial` when what was entered differs from the asked value. */
export interface ChangeItemValueDto {
  kind: ValueKind;
  recordId: string | null;
  /** Names the record (a payment, a target); null for the contract. */
  recordName: string | null;
  newValue: string;
  executedAt: string | null;
  executedBy: { userId: string; nameAr: string; nameEn: string } | null;
  appliedValue: string | null;
  partial: boolean;
}
export interface ChangeItemDto {
  id: string;
  title: string;
  values: ChangeItemValueDto[];
}

/** One recorded change of an agreed value. */
export interface ValueChangeDto {
  id: string;
  projectId: string;
  projectName: string;
  kind: ValueKind;
  recordName: string | null;
  before: string;
  after: string;
  reason: 'change_item' | 'entry_correction';
  note: string | null;
  fileId: string | null;
  changeSeq: number | null;
  itemTitle: string | null;
  changedBy: { userId: string; nameAr: string; nameEn: string } | null;
  changedAt: string;
}

/** Attaches the signed addendum (a stored file) to a change request, or removes it (null). */
export const setAddendumSchema = z.strictObject({ fileId: z.uuid().nullable() });
export type SetAddendumInput = z.infer<typeof setAddendumSchema>;
