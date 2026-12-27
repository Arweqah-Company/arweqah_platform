import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { filterUnits, learningFilterFields, type LearningRow } from './learning-list';

const unit = (title: string, competency?: { name: string; level: string }) => ({ title, provider: '', priority: 'إلزامي', language: 'عربي', competency }) as unknown as LearningRow;
const units = [unit('A', { name: 'C', level: 'L1' }), unit('B', { name: 'D', level: 'L2' }), unit('E')];

describe('the filters of the learning units (FR-291)', () => {
  it('narrows by competency, offering those of the units', () => {
    const field = learningFilterFields(((key: string) => key) as unknown as TFunction<'career-profile'>, units).find((f) => f.id === 'competency');
    expect(field && 'options' in field && field.options.map((o) => o.value)).toEqual(['C · L1', 'D · L2']);
    expect(filterUnits(units, '', { competency: 'D · L2' }).map((u) => u.title)).toEqual(['B']);
  });
});
