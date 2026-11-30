import { describe, expect, it } from 'vitest';
import { asksToClose, canAdvance, cleanComment, effectiveMode, expiryOf, finalStatus, fixToken, riyadhDayStart, stageAllowed, ticketComment, ticketReason, tokenMatches } from './problem-fix.rules';

describe('FR-237 the workflow token', () => {
  it('is the same for the same secret and run, and differs for another run or secret', () => {
    expect(fixToken('s', 'run-1')).toBe(fixToken('s', 'run-1'));
    expect(fixToken('s', 'run-1')).not.toBe(fixToken('s', 'run-2'));
    expect(fixToken('s', 'run-1')).not.toBe(fixToken('t', 'run-1'));
  });
  it('matches only the exact token', () => {
    const token = fixToken('s', 'run-1');
    expect(tokenMatches('s', 'run-1', token)).toBe(true);
    expect(tokenMatches('s', 'run-2', token)).toBe(false);
    expect(tokenMatches('s', 'run-1', token.slice(1))).toBe(false);
    expect(tokenMatches('s', 'run-1', undefined)).toBe(false);
    expect(tokenMatches('s', 'run-1', '')).toBe(false);
  });
});

describe('FR-235 modes and the day', () => {
  it('keeps merging into main off where the server does not allow it', () => {
    expect(effectiveMode('dev_and_live', false)).toBe('dev_only');
    expect(effectiveMode('dev_and_live', true)).toBe('dev_and_live');
    expect(effectiveMode('dry_run', false)).toBe('dry_run');
  });
  it('starts the day at midnight in Riyadh', () => {
    // 21:30 UTC is already the next day in Riyadh (00:30); 20:30 UTC is still the same day (23:30).
    expect(riyadhDayStart(new Date('2026-12-01T21:30:00Z')).toISOString()).toBe('2026-12-01T21:00:00.000Z');
    expect(riyadhDayStart(new Date('2026-12-01T20:30:00Z')).toISOString()).toBe('2026-11-30T21:00:00.000Z');
  });
  it('lets a run last six hours', () => {
    expect(expiryOf(new Date('2026-12-01T00:00:00Z')).toISOString()).toBe('2026-12-01T06:00:00.000Z');
  });
});

describe('FR-237 progress only goes forward', () => {
  it('moves from a stage to the same or a later one, never back', () => {
    expect(canAdvance('dispatched', 'dev_pr_open')).toBe(true);
    expect(canAdvance('fixing', 'dev_pr_open')).toBe(true);
    expect(canAdvance('dev_merged', 'dev_pr_open')).toBe(false);
    expect(canAdvance('live_pr_open', 'live_merged')).toBe(true);
  });
  it('never moves a finished run', () => {
    expect(canAdvance('completed', 'fixing')).toBe(false);
    expect(canAdvance('cancelled', 'fixing')).toBe(false);
  });
  it('a dry run reports no merge, a dev-only run no live step', () => {
    expect(stageAllowed('dry_run', 'dev_merged')).toBe(false);
    expect(stageAllowed('dry_run', 'dev_pr_open')).toBe(true);
    expect(stageAllowed('dev_only', 'live_pr_open')).toBe(false);
    expect(stageAllowed('dev_and_live', 'live_merged')).toBe(true);
  });
});

describe('FR-238 the end of a run', () => {
  it('maps what the workflow answered to the last status', () => {
    expect(finalStatus({ outcome: 'code_fix', liveDeployFailed: false })).toBe('completed');
    expect(finalStatus({ outcome: 'no_code', liveDeployFailed: false })).toBe('completed');
    expect(finalStatus({ outcome: 'code_fix', liveDeployFailed: true })).toBe('live_deploy_failed');
    expect(finalStatus({ outcome: 'needs_human', liveDeployFailed: false })).toBe('needs_human');
    expect(finalStatus({ outcome: 'failed', liveDeployFailed: false })).toBe('failed');
  });
  it('asks to close only after a finished fix or an explanation', () => {
    expect(asksToClose('completed', 'code_fix')).toBe(true);
    expect(asksToClose('completed', 'no_code')).toBe(true);
    expect(asksToClose('needs_human', 'needs_human')).toBe(false);
    expect(asksToClose('live_deploy_failed', 'code_fix')).toBe(false);
  });
  it('cleans the comment: no links, no code, no markup, cut to the limit', () => {
    const dirty = 'تم الإصلاح https://github.com/x/y/pull/9 وهذا ```rm -rf /``` <script>alert(1)</script>\u0000 تفاصيل';
    const clean = cleanComment(dirty, 4000);
    expect(clean).not.toMatch(/https?:|```|<|>/);
    expect(clean.includes(String.fromCharCode(0))).toBe(false);
    expect(clean).toContain('تم الإصلاح');
    expect(cleanComment('x'.repeat(50), 10)).toHaveLength(10);
  });
  it('puts the fixed line with the starter first', () => {
    expect(ticketComment('تم', 'سارة')).toBe('كُتب بمساعدة Claude بطلب من سارة\n\nتم');
  });
  it('says why a ticket cannot be fixed: type not selected, not open, a run active (FR-247, FR-248)', () => {
    const report = { typeId: 'report', status: 'open' };
    expect(ticketReason(report, ['report'], false)).toBeNull();
    expect(ticketReason(report, ['a', 'report'], false)).toBeNull();
    expect(ticketReason({ ...report, typeId: 'other' }, ['report'], false)).toBe('not_a_report');
    expect(ticketReason({ ...report, status: 'closed' }, ['report'], false)).toBe('closed');
    expect(ticketReason(report, ['report'], true)).toBe('active');
    expect(ticketReason(report, [], false)).toBe('not_a_report');
  });
});
