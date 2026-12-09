import type { PlanTone } from '@arweqah-platform/shared';

/** A plan item as stored. `seq` is its place in the whole plan (the list is in plan order); `parentId` follows from the levels. */
export interface PlanItemView {
  id: string;
  projectId: string;
  parentId: string | null;
  seq: number;
  level: number;
  name: string;
  start: string | null;
  end: string | null;
  progress: number;
  assigneeUserId: string | null;
  milestone: boolean;
  dependencies: PlanDependencyView[];
  actualStart: string | null;
  actualEnd: string | null;
  noEarlierThan: string | null;
  bindingDate: string | null;
  note: string;
  tone: PlanTone | null;
  baselineStart: string | null;
  baselineEnd: string | null;
}

export interface PlanDependencyView {
  predecessorId: string;
  type: 'FS' | 'SS' | 'FF' | 'SF';
  lag: number;
}

/** A row ready to be stored: already checked, with its id (kept or new) and the id of its parent; the project and the baseline are not part of a save. */
export type PlanItemWrite = Omit<PlanItemView, 'projectId' | 'baselineStart' | 'baselineEnd'>;
