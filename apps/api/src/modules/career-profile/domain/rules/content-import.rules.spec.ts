import { EMPTY_CAREER_CONTENT, type CareerContent } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { mergeImport } from './content-import.rules';

const unit = { priority: 'إلزامي' as const, title: 'أمان العمل', provider: '', duration: 'ساعتان', minutes: 120, language: 'عربي', link: '' };
const current: CareerContent = {
  ...EMPTY_CAREER_CONTENT,
  summary: 'ملخص',
  ackText: 'إقرار',
  learning: { badges: [], rule: '', periods: [{ name: 'السنة 1', units: [{ ...unit, id: 'u-1' }] }] },
};

describe('mergeImport (FR-290)', () => {
  it('replaces only what the file holds', () => {
    const merged = mergeImport(current, { ackText: 'جديد', learning: { rule: 'قاعدة' } });
    expect(merged).toMatchObject({ summary: 'ملخص', ackText: 'جديد' });
    expect(merged.learning).toEqual({ ...current.learning, rule: 'قاعدة' });
  });

  it('keeps the id of a unit with the same name in the same period, and gives none to another', () => {
    const periods = [{ name: 'السنة 1', units: [{ ...unit, link: 'https://a.example' }, { ...unit, title: 'جديدة' }] }, { name: 'السنة 2', units: [unit] }];
    const merged = mergeImport(current, { learning: { badges: [], rule: '', periods } });
    expect(merged.learning.periods.flatMap((p) => p.units.map((u) => u.id))).toEqual(['u-1', undefined, undefined]);
  });
});
