import { DEFAULT_INVOICE_ORDER } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { canRevise, currentStage, nextStep, stageComplete, stageMove, stepOpen, undoSet, type PathState } from './billing-path';

const state = (done: string[], over: Partial<PathState> = {}): PathState => ({ order: [...DEFAULT_INVOICE_ORDER], done: new Set(done), deliverablesDone: false, ...over });
const step = (id: string) => ({ id, stage: 'draft' as const, index: 0, attach: false, optional: false });

describe('billing path rules (FR-271)', () => {
  it('starts at the deliverables stage and moves on when they reach 100 %', () => {
    expect(currentStage(state([]))).toBe('deliv');
    expect(nextStep(state([]))).toBeNull();
    expect(currentStage(state([], { deliverablesDone: true }))).toBe('draft');
    expect(nextStep(state([], { deliverablesDone: true }))?.id).toBe('d1');
  });

  it('opens only the next step, and a stage after the ones before it are complete', () => {
    const s = state([], { deliverablesDone: true });
    expect(stepOpen({ ...step('d1') }, s)).toBe(true);
    expect(stepOpen({ id: 'd2', stage: 'draft', index: 1, attach: false, optional: false }, s)).toBe(false);
    expect(stepOpen({ id: 'i1', stage: 'inv', index: 0, attach: false, optional: false }, s)).toBe(false);
    expect(stepOpen({ id: 'd1', stage: 'draft', index: 0, attach: false, optional: false }, state(['d1'], { deliverablesDone: true }))).toBe(false);
  });

  it('the optional client confirmation never holds the path back; the treasury ends it', () => {
    const all = ['deliv', 'd1', 'd2', 'd3', 'd4', 'd5', 'i1', 'i2', 'i3', 'i4', 'c1'];
    const s = state(all);
    expect(nextStep(s)?.id).toBe('t2');
    expect(stepOpen({ id: 't1', stage: 'col', index: 0, attach: false, optional: true }, s)).toBe(true);
    expect(currentStage(state([...all, 't2']))).toBe('done');
    expect(stageComplete('col', state([...all, 't2']))).toBe(true);
  });

  it('follows the project order of the stages', () => {
    const s = state([], { order: ['draft', 'deliv', 'inv', 'cert', 'col'] });
    expect(currentStage(s)).toBe('draft');
  });

  it('a change to the draft is allowed once it is issued and until the invoice is asked for', () => {
    const base = ['deliv', 'd1', 'd2'];
    expect(canRevise(state(base))).toBe(false);
    expect(canRevise(state([...base, 'd3', 'd4']))).toBe(true);
    expect(canRevise(state([...base, 'd3', 'd4', 'd5', 'i1']))).toBe(false);
  });

  it('taking a step back takes every step after it too', () => {
    expect(undoSet('d4', [...DEFAULT_INVOICE_ORDER])).toEqual(['d4', 'd5', 'i1', 'i2', 'i3', 'i4', 'c1', 't1', 't2']);
    expect(undoSet('zz', [...DEFAULT_INVOICE_ORDER])).toEqual([]);
  });

  it('moving a payment by hand marks what is before and clears what is after', () => {
    const s = state(['deliv', 'd1', 'i1']);
    const move = stageMove('inv', s);
    expect(move.mark).toEqual(['d2', 'd3', 'd4', 'd5']);
    expect(move.clear).toEqual(['i1']);
    expect(stageMove('deliv', s).clear).toEqual(['deliv', 'd1', 'i1']);
    expect(stageMove('done', state([])).mark).toEqual(['deliv', 'd1', 'd2', 'd3', 'd4', 'd5', 'i1', 'i2', 'i3', 'i4', 'c1', 't2']);
  });
});
