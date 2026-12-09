import { stepsOfStage, type InvoiceStageId, type PaymentStepDef } from '@arweqah-platform/shared';

/** What is known about a payment's path: the project's stage order, the steps done (the first stage, which has no steps, is the pseudo-step `deliv`), and whether its deliverables are all at 100 %. */
export interface PathState {
  order: InvoiceStageId[];
  done: ReadonlySet<string>;
  deliverablesDone: boolean;
}

export const DELIV = 'deliv';

/** A stage is complete when its required steps are all done (the first stage: its deliverables are at 100 %, or it was moved by hand). */
export function stageComplete(stage: InvoiceStageId, state: PathState): boolean {
  if (stage === DELIV) return state.deliverablesDone || state.done.has(DELIV);
  return stepsOfStage(stage).every((s) => s.optional || state.done.has(s.id));
}

/** The first stage in the project's order that is not complete, or `done`. */
export function currentStage(state: PathState): InvoiceStageId | 'done' {
  return state.order.find((s) => !stageComplete(s, state)) ?? 'done';
}

/** The steps of the whole path in the project's order. */
export function pathSteps(order: InvoiceStageId[]): PaymentStepDef[] {
  return order.flatMap((stage) => stepsOfStage(stage));
}

/** Whether a step may be done now: every stage before its stage is complete, and every required step before it in its own stage is done. */
export function stepOpen(step: PaymentStepDef, state: PathState): boolean {
  if (state.done.has(step.id)) return false;
  const before = state.order.slice(0, state.order.indexOf(step.stage));
  if (!before.every((s) => stageComplete(s, state))) return false;
  return stepsOfStage(step.stage).filter((s) => s.index < step.index && !s.optional).every((s) => state.done.has(s.id));
}

/** The step to do next: the first required step of the current stage that is not done (none in the first stage or when done). */
export function nextStep(state: PathState): PaymentStepDef | null {
  const stage = currentStage(state);
  if (stage === 'done') return null;
  return stepsOfStage(stage).find((s) => !s.optional && !state.done.has(s.id)) ?? null;
}

/** «Ask for a change» to the draft: the draft is issued (d3) and the invoice has not been asked for yet (i1). */
export function canRevise(state: PathState): boolean {
  return state.done.has('d3') && !state.done.has('i1') && state.order.slice(0, state.order.indexOf('draft')).every((s) => stageComplete(s, state));
}

/** The steps to take back with `stepId`: it and every step after it on the path (the deliverables pseudo-step goes with a first-stage move by hand). */
export function undoSet(stepId: string, order: InvoiceStageId[]): string[] {
  const path = pathSteps(order).map((s) => s.id);
  const at = path.indexOf(stepId);
  return at < 0 ? [] : path.slice(at);
}

/** Putting a payment at `target`: the stages before it are done (what is not done becomes a step moved by hand), the stages from it on are cleared. */
export function stageMove(target: InvoiceStageId | 'done', state: PathState): { mark: string[]; clear: string[] } {
  const at = target === 'done' ? state.order.length : state.order.indexOf(target);
  const before = state.order.slice(0, at);
  const after = state.order.slice(at);
  const idsOf = (stage: InvoiceStageId) => (stage === DELIV ? [DELIV] : stepsOfStage(stage).map((s) => s.id));
  const mark = before.flatMap((stage) => (stage === DELIV ? [DELIV] : stepsOfStage(stage).filter((s) => !s.optional).map((s) => s.id))).filter((id) => !state.done.has(id));
  const clear = after.flatMap(idsOf).filter((id) => state.done.has(id));
  return { mark, clear };
}

