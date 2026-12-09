import { PAYMENT_STEPS, stepsOfStage, type PaymentStepDef, type InvoiceStageId, type PathPerson, type PathStageDto, type PathStepDto, type PaymentBillingDto } from '@arweqah-platform/shared';
import { currentStage, DELIV, nextStep, stepOpen, type PathState } from '../../domain/rules/billing-path';
import type { PaymentStepView } from '../../domain/types/project-payment-path.types';

/** What the path of one payment is worked out from: the project's stage order, the steps done on it, the deliverables it covers and how far each one is. */
export interface PathFacts {
  order: InvoiceStageId[];
  steps: PaymentStepView[];
  deliverableIds: string[];
  progress: Map<string, number>;
}

/** Whether the caller holds the key of a step or action, by its suffix (`d1`, `undo_step`, `set_stage`…). */
export type CanDo = (suffix: string) => boolean;

export const deliverableCount = (f: PathFacts): { done: number; total: number } => ({ done: f.deliverableIds.filter((id) => (f.progress.get(id) ?? 0) >= 100).length, total: f.deliverableIds.length });

/** The state the rules work on: the steps done, and whether every deliverable of the payment is at 100 % (a payment with none is not complete by the plan; it moves by hand). */
export function stateOf(f: PathFacts): PathState {
  const count = deliverableCount(f);
  return { order: f.order, done: new Set(f.steps.map((s) => s.stepKey)), deliverablesDone: count.total > 0 && count.done === count.total };
}

/** The «billing stage» and «next step» of a payment's row in the table. */
export function billingOf(f: PathFacts, can: CanDo): PaymentBillingDto {
  const state = stateOf(f);
  const current = currentStage(state);
  const next = nextStep(state);
  return { current, position: current === 'done' ? 0 : f.order.indexOf(current) + 1, next: next ? { id: next.id, canDo: can(`step_${next.id}`) } : null, deliverables: deliverableCount(f) };
}

function statusOf(def: PaymentStepDef, ctx: { f: PathFacts; state: PathState }): PathStepDto['status'] {
  if (ctx.f.steps.some((s) => s.stepKey === def.id)) return 'done';
  if (nextStep(ctx.state)?.id === def.id) return 'next';
  return def.optional && stepOpen(def, ctx.state) ? 'optional' : 'later';
}

function doneFields(row: PaymentStepView | undefined, who: Map<string, PathPerson>): Pick<PathStepDto, 'doneBy' | 'doneAt' | 'fileName' | 'manual' | 'skipped'> {
  if (!row) return { doneBy: null, doneAt: null, fileName: null, manual: false, skipped: false };
  return { doneBy: (row.doneBy && who.get(row.doneBy)) || null, doneAt: row.doneAt.toISOString(), fileName: row.fileName, manual: row.manual, skipped: row.skipped };
}

function stepDto(id: string, ctx: { f: PathFacts; state: PathState; who: Map<string, PathPerson>; can: CanDo }): PathStepDto {
  const def = PAYMENT_STEPS.find((s) => s.id === id)!;
  const row = ctx.f.steps.find((s) => s.stepKey === id);
  const fields = doneFields(row, ctx.who);
  return { id, status: statusOf(def, ctx), ...fields, canDo: ctx.can(`step_${id}`), canUndo: !!row && !row.manual && ctx.can('undo_step') };
}

/** The stages of a payment in the project's order, each with its status and its steps. */
export function stagesOf(f: PathFacts, who: Map<string, PathPerson>, can: CanDo): PathStageDto[] {
  const state = stateOf(f);
  const current = currentStage(state);
  const reached = current === 'done' ? f.order.length : f.order.indexOf(current);
  return f.order.map((id, at) => {
    const steps = stepsOfStage(id).map((s) => stepDto(s.id, { f, state, who, can }));
    const manual = id === DELIV ? !!f.steps.find((s) => s.stepKey === DELIV)?.manual : steps.some((s) => s.manual);
    return { id, status: at < reached ? 'done' : at === reached ? 'current' : 'later', steps, deliverables: id === DELIV ? deliverableCount(f) : null, manual };
  });
}
