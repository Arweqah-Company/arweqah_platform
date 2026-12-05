import { projectRequestFlow, type ProjectRequestOrigin, type ProjectRequestType, type ProjectRequestSide } from '@arweqah-platform/shared';

export interface FlowState {
  origin: ProjectRequestOrigin;
  type: ProjectRequestType;
  step: number;
  cancelled: boolean;
}

/** Who holds the request now: the side of its current step, or nobody when it is done or cancelled. */
export function holderOf(s: FlowState): ProjectRequestSide | null {
  if (s.cancelled) return null;
  return projectRequestFlow(s.origin, s.type)[s.step]?.holder ?? null;
}

export const isClosed = (s: FlowState): boolean => holderOf(s) === null;

/** The step after this one, or null when the request is already at its last step. */
export function nextStep(s: FlowState): number | null {
  return s.step + 1 < projectRequestFlow(s.origin, s.type).length ? s.step + 1 : null;
}

/** The key of a step (`in_progress`, `approval`…), for the log. */
export const stepKey = (s: FlowState, step: number = s.step): string => projectRequestFlow(s.origin, s.type)[step]?.key ?? 'done';

/** A rejection (asking for changes) only makes sense for an approval waiting for the owner party. */
export const canReject = (s: FlowState): boolean => s.type === 'approval' && holderOf(s) === 'owner';
