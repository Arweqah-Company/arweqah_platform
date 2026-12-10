import { mergeActions, type StoredAction } from './meeting-actions';
import { riskGrade, type RecordInput, type RiskGrade } from '@arweqah-platform/shared';

/** What goes into the common columns and what into `data`, for each kind of record. */
export interface RecordColumns {
  title: string;
  status: string | null;
  severity: number | null;
  sharedWithOwner: boolean;
  data: Record<string, unknown>;
}

/** The kinds kept in the records table; a stakeholder lives in the stakeholders table. */
export type StoredRecordInput = Exclude<RecordInput, { type: 'stake' }>;

export function columnsOf(input: StoredRecordInput, before: StoredAction[] = [], by: { actorId: string; now: string } = { actorId: '', now: '' }): RecordColumns {
  switch (input.type) {
    case 'risk':
      return { title: input.title, status: 'open', severity: input.probability * input.impact, sharedWithOwner: input.sharedWithOwner, data: { probability: input.probability, impact: input.impact, category: input.category, mitigation: input.mitigation } };
    case 'dec':
      return { title: input.title, status: input.status, severity: null, sharedWithOwner: input.sharedWithOwner, data: { details: input.details, replyBy: input.replyBy } };
    case 'meet':
      return { title: input.title, status: null, severity: null, sharedWithOwner: false, data: { kind: input.kind, attendees: input.attendees, decisions: input.decisions, actions: mergeActions(input.actions, before, by) } };
    case 'lesson':
      return { title: input.title, status: null, severity: null, sharedWithOwner: false, data: { category: input.category, phase: input.phase, whatHappened: input.whatHappened, recommendation: input.recommendation } };
    case 'corr':
      return { title: input.title, status: null, severity: null, sharedWithOwner: false, data: { kind: input.kind, deliverableId: input.deliverableId } };
  }
}

/** The grade of a stored risk (its probability and impact are in `data`). */
export const gradeOfRisk = (data: Record<string, unknown>): RiskGrade => riskGrade(Number(data.probability ?? 3), Number(data.impact ?? 3));
