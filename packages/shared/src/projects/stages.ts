import { z } from 'zod';
import type { StageLinkKind } from '../stage-lists/schemas';

/** Skipping an item: the reason is optional (decision 61). */
export const skipItemSchema = z.strictObject({ reason: z.string().trim().max(300).nullish().transform((v) => v || null) });
export type SkipItemInput = z.infer<typeof skipItemSchema>;

export type StageItemState = 'todo' | 'locked' | 'done' | 'skipped';

/** One item of a stage list inside a project. `extra` marks an item made for this project alone. */
export interface ProjectStageItemDto {
  id: string;
  name: string;
  extra: boolean;
  linkKind: StageLinkKind;
  /** A document type code or a condition key. */
  linkRef: string | null;
  /** The name of the linked document type (null for the other kinds). */
  documentName: string | null;
  state: StageItemState;
  skipReason: string | null;
}

export interface ProjectStageDto {
  stage: number;
  /** Items done out of all of them (skipped ones count in the total, not in the done). */
  done: number;
  total: number;
  skipped: number;
  items: ProjectStageItemDto[];
}

export interface ProjectStagesDto {
  /** The current stage (0…4). */
  current: number;
  stages: ProjectStageDto[];
}

export interface MoveStageResultDto {
  stage: number;
  skipped: number;
}
