import { describe, expect, it } from 'vitest';
import type { ReportFiguresDto } from '@arweqah-platform/shared';
import { ownerFigures, ownerSectionsOf } from './report-owner-copy';

describe('FR-276 owner party copy', () => {
  it('never shows costs or lessons, even when the settings allow them', () => {
    const sections = { on: ['costs', 'lessons', 'changes', 'upcoming', 'payments'] as const, comments: {}, extra: [], files: [] };
    expect(ownerSectionsOf({ ...sections, on: [...sections.on] }, { ownerSections: ['costs', 'lessons', 'changes', 'payments'] })).toEqual(['changes', 'payments']);
  });

  it('keeps only the shared risks and hides the internal gap', () => {
    const figures: ReportFiguresDto = { computedStatus: 'at_risk', gap: 9, lateShare: 0, progress: 40, planned: 49, deliverables: 3, done: 0, inProgress: 1, late: [], lateCount: 0, risks: [{ id: 'a', title: 'A', grade: 'high', severity: 20 }, { id: 'b', title: 'B', grade: 'low', severity: 2 }], sharedRisks: [{ id: 'b', title: 'B', grade: 'low', severity: 2 }] };
    expect(ownerFigures(figures)).toMatchObject({ gap: 0, risks: [{ id: 'b' }], sharedRisks: [], progress: 40 });
  });
});
