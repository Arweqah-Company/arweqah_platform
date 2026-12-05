import type { DependencyType } from '@arweqah-platform/shared';

/** One row read from a plan file, before it is matched to the plan: the same fields whatever the file type. `preds` are the file's own ids (a UID in MS Project, a WBS number in a CSV). */
export interface FileRow {
  /** The row's own id in the file (MS Project UID, or its WBS number in a CSV). */
  uid: string;
  /** Where it was in the file (CSV line, MS Project task position), for the notes. */
  line: number;
  level: number;
  name: string;
  start: string | null;
  end: string | null;
  progress: number;
  assignee: string;
  milestone: boolean;
  preds: { uid: string; type: DependencyType; lag: number }[];
  actualStart: string | null;
  actualEnd: string | null;
  noEarlierThan: string | null;
  bindingDate: string | null;
}

/** Why a row of a file was not taken, or taken only in part, as a code the screen translates (`plan.files.problem.<code>`). */
export interface FileProblem {
  line: number;
  code: 'noName' | 'badLevel' | 'badDate' | 'unknownPerson' | 'badLink';
}

export const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
