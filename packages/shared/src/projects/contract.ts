import { z } from 'zod';
import type { InvoiceSettingsDto } from './settings';
import { projectContractSchema, type ProjectContractDto } from './schemas';

export const CHANGE_CATEGORIES = ['commercial', 'non_commercial'] as const;
export type ChangeCategory = (typeof CHANGE_CATEGORIES)[number];
export const CHANGE_STATUSES = ['draft', 'sent', 'approved', 'rejected'] as const;
export type ChangeStatus = (typeof CHANGE_STATUSES)[number];

/** `ت-001`: the number of a change request inside its project. */
export const changeRequestCode = (seq: number): string => `ت-${String(seq).padStart(3, '0')}`;

const impact = z.number().min(-999_999_999_999).max(999_999_999_999);

/** A change request on the contract: its effect on the value (before tax, plus raises and minus cuts) and on the duration, and the plan deliverables it touches. `send` saves it as «sent for approval» instead of a draft. */
export const createChangeSchema = z.strictObject({
  title: z.string().trim().min(3).max(200),
  category: z.enum(CHANGE_CATEGORIES).default('commercial'),
  requestedOn: z.iso.date(),
  valueImpact: impact,
  durationImpact: z.number().int().min(-3650).max(3650).default(0),
  assessment: z.string().trim().max(2000).default(''),
  description: z.string().trim().max(4000).default(''),
  deliverableIds: z.array(z.uuid()).max(100).default([]),
  send: z.boolean().default(false),
});
export type CreateChangeInput = z.infer<typeof createChangeSchema>;

export const updateChangeSchema = createChangeSchema;
export type UpdateChangeInput = CreateChangeInput;

export const saveContractSchema = projectContractSchema;
export type SaveContractInput = z.infer<typeof saveContractSchema>;

export interface ChangeRequestDto {
  id: string;
  seq: number;
  title: string;
  category: ChangeCategory;
  requestedOn: string;
  /** Null for a person without the amounts key. */
  valueImpact: number | null;
  durationImpact: number;
  assessment: string;
  description: string;
  status: ChangeStatus;
  deliverables: { id: string; code: string; name: string }[];
  createdBy: { userId: string; nameAr: string; nameEn: string } | null;
  decidedAt: string | null;
}

/** What the contract tab shows: the contract (its amounts only for a person who may see them), the approved changes, the current value, the dates, and the change requests. */
export interface ProjectContractPageDto {
  contract: (Omit<ProjectContractDto, 'value' | 'vatPercent'> & { value: number | null; vatPercent: number | null }) | null;
  approvedImpact: number | null;
  currentValue: number | null;
  startDate: string | null;
  endDate: string | null;
  months: number | null;
  client: string | null;
  changes: ChangeRequestDto[];
  /** The project's billing path (the order of the five stages and its periods), shown on the contract tab. */
  billing: InvoiceSettingsDto;
  /** The plan's deliverables a change request can touch. */
  deliverables: { id: string; code: string; name: string }[];
}
