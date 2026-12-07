import { z } from 'zod';
import { valueReasonSchema } from './value-changes';
import type { PaymentBillingDto } from './billing-path';

/** One payment of the contract: its name, its share of the contract value (percent), the due date and the plan deliverables it is tied to. An `id` keeps an existing payment; one without is new. */
export const paymentInputSchema = z.strictObject({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(200),
  percent: z.number().gt(0).max(100),
  dueOn: z.iso.date().nullish().transform((v) => v ?? null),
  deliverableIds: z.array(z.uuid()).max(100).default([]),
});

/** The whole list of payments in one save: payments not listed are deleted, listed ones keep the order given. */
/** `reason`: why an existing payment's share changes (FR-275); required then. */
export const savePaymentsSchema = z.strictObject({ payments: z.array(paymentInputSchema).max(60), reason: valueReasonSchema.optional() });
export type SavePaymentsInput = z.infer<typeof savePaymentsSchema>;

export interface PaymentDto {
  id: string;
  name: string;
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
  /** The sum of the amounts of the payments whose path is finished; null without the amounts key. */
  collected: number | null;
  payments: PaymentDto[];
  /** Planned and expected collection by month; empty for a person without the amounts key. */
  forecast: PaymentForecastMonth[];
  deliverables: { id: string; code: string; name: string }[];
}
