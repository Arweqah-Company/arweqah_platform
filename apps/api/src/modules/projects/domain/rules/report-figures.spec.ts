import { describe, expect, it } from 'vitest';
import { DEFAULT_REPORT_THRESHOLDS } from '@arweqah-platform/shared';
import { plannedOf, reportFigures } from './report-figures';

const d = (code: string, progress: number, start: string, end: string) => ({ code, name: `D${code}`, progress, start, end });

describe('FR-276 report figures', () => {
  it('plannedOf is the share of the span passed, clamped', () => {
    expect(plannedOf({ start: '2026-01-01', end: '2026-01-10' }, '2025-12-01')).toBe(0);
    expect(plannedOf({ start: '2026-01-01', end: '2026-01-10' }, '2026-01-05')).toBe(50);
    expect(plannedOf({ start: '2026-01-01', end: '2026-01-10' }, '2026-03-01')).toBe(100);
    expect(plannedOf({ start: null, end: null }, '2026-03-01')).toBe(0);
  });

  it('on track when progress follows the plan', () => {
    const f = reportFigures({ deliverables: [d('1', 50, '2026-01-01', '2026-01-10')], risks: [], today: '2026-01-05', thresholds: DEFAULT_REPORT_THRESHOLDS });
    expect(f).toMatchObject({ computedStatus: 'on_track', gap: 0, progress: 50, planned: 50, lateCount: 0 });
  });

  it('late deliverables raise the status and the three latest come first', () => {
    const rows = [d('1', 0, '2026-01-01', '2026-01-02'), d('2', 20, '2026-01-01', '2026-01-04'), d('3', 100, '2026-01-01', '2026-01-03'), d('4', 0, '2026-01-01', '2026-01-03'), d('5', 0, '2026-01-01', '2026-02-01')];
    const f = reportFigures({ deliverables: rows, risks: [], today: '2026-01-10', thresholds: DEFAULT_REPORT_THRESHOLDS });
    expect(f.lateCount).toBe(3);
    expect(f.late.map((x) => x.code)).toEqual(['1', '4', '2']);
    expect(f.late[0]?.daysLate).toBe(8);
    expect(f.computedStatus).toBe('off_track');
    expect(f.done).toBe(1);
  });

  it('keeps the three highest risks and an empty plan is on track', () => {
    const risks = [1, 2, 3, 4].map((n) => ({ id: String(n), title: `R${n}`, severity: n * 3, grade: 'low' as const, shared: n % 2 === 0 }));
    const f = reportFigures({ deliverables: [], risks, today: '2026-01-10', thresholds: DEFAULT_REPORT_THRESHOLDS });
    expect(f.risks.map((r) => r.id)).toEqual(['4', '3', '2']);
    expect(f.sharedRisks.map((r) => r.id)).toEqual(['4', '2']);
    expect(f.computedStatus).toBe('on_track');
  });
});
