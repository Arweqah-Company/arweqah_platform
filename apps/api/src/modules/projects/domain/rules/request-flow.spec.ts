import { projectRequestColumn } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { canReject, holderOf, isClosed, nextStep, stepKey } from './request-flow';

const at = (origin: 'team' | 'owner', type: 'approval' | 'info', step: number, cancelled = false) => ({ origin, type, step, cancelled });

describe('request flow (FR-267)', () => {
  it('a team approval: the team works, the owner party approves, done', () => {
    expect([0, 1, 2].map((s) => holderOf(at('team', 'approval', s)))).toEqual(['team', 'owner', null]);
    expect(stepKey(at('team', 'approval', 1))).toBe('approval');
    expect(canReject(at('team', 'approval', 1))).toBe(true);
    expect(canReject(at('team', 'approval', 0))).toBe(false);
  });

  it('a team information request: the owner party answers, the team confirms, done', () => {
    expect([0, 1, 2, 3].map((s) => holderOf(at('team', 'info', s)))).toEqual(['owner', 'owner', 'team', null]);
    expect(canReject(at('team', 'info', 0))).toBe(false);
  });

  it('an owner approval and an owner information request', () => {
    expect([0, 1].map((s) => holderOf(at('owner', 'approval', s)))).toEqual(['team', null]);
    expect([0, 1, 2, 3].map((s) => holderOf(at('owner', 'info', s)))).toEqual(['team', 'team', 'owner', null]);
  });

  it('the next step stops at the last one; a cancelled request is closed', () => {
    expect(nextStep(at('team', 'approval', 0))).toBe(1);
    expect(nextStep(at('team', 'approval', 2))).toBeNull();
    expect(isClosed(at('team', 'info', 0, true))).toBe(true);
    expect(holderOf(at('team', 'info', 0, true))).toBeNull();
  });

  it('the board column of each step', () => {
    expect(projectRequestColumn(at('team', 'approval', 0))).toBe('in_progress');
    expect(projectRequestColumn(at('team', 'approval', 1))).toBe('waiting');
    expect(projectRequestColumn(at('team', 'approval', 2))).toBe('done');
    expect(projectRequestColumn(at('team', 'info', 0))).toBe('new');
    expect(projectRequestColumn(at('team', 'info', 3))).toBe('done');
    expect(projectRequestColumn(at('team', 'info', 0, true))).toBe('done');
  });
});
