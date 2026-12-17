import { z } from 'zod';
import { valueReasonSchema } from './value-changes';
import type { PaymentBillingDto } from './billing-path';

/** One payment of the contract: its name, its amount before tax (SAR; the share of the contract value is worked out from it, FR-287), the due date and the plan deliverables it is tied to. An `id` keeps an existing payment; one without is new. */
export const paymentInputSchema = z.strictObject({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(200),
  amount: z.number().gt(0).max(999_999_999_999.99).multipleOf(0.01),
  dueOn: z.iso.date().nullish().transform((v) => v ?? null),
  deliverableIds: z.array(z.uuid()).max(100).default([]),
});

/** The whole list of payments in one save: payments not listed are deleted, listed ones keep the order given. */
/** `reason`: why an existing payment's amount changes (FR-275); required then. */
export const savePaymentsSchema = z.strictObject({ payments: z.array(paymentInputSchema).max(60), reason: valueReasonSchema.optional() });
export type SavePaymentsInput = z.infer<typeof savePaymentsSchema>;

/** Payments read from a file (FR-286): added after the ones the project has, never replacing or deleting them. */
export const appendPaymentsSchema = z.strictObject({ payments: z.array(paymentInputSchema.omit({ id: true })).min(1).max(60) });
export type AppendPaymentsInput = z.infer<typeof appendPaymentsSchema>;

export const APPEND_REFUSALS = ['exceeds_contract', 'unknown_deliverable'] as const;
export type AppendRefusal = (typeof APPEND_REFUSALS)[number];
/** Which rows of the call were added and which were refused (by their place in the call, from 0), and why. */
export interface AppendPaymentsResultDto {
  added: number;
  refused: { index: number; reason: AppendRefusal }[];
}

export interface PaymentDto {
  id: string;
  name: string;
  /** The share of the contract value worked out from the amount (two decimals). */
  percent: number;
  /** Null for a person without the amounts key. */
  amount: number | null;
  dueOn: string | null;
  deliverables: { id: string; code: string; name: string }[];
  /** Due date passed and the billing path not finished. */
  late: boolean;
  billing: PaymentBillingDto;
}

export interface PaymentForecastMonth {
  month: string;
  planned: number;
  expected: number;
}

/** What the «Payments» sub-tab shows. */
export interface ProjectPaymentsPageDto {
  hasContract: boolean;
  contractValue: number | null;
  totalPercent: number;
  /** The sum of the payments' amounts; null without the amounts key. The payments are complete when it equals `contractValue` to the halala. */
  totalAmount: number | null;
  /** The sum of the amounts of the payments whose path is finished; null without the amounts key. */
  collected: number | null;
  payments: PaymentDto[];
  /** Planned and expected collection by month; empty for a person without the amounts key. */
  forecast: PaymentForecastMonth[];
  deliverables: { id: string; code: string; name: string }[];
}
