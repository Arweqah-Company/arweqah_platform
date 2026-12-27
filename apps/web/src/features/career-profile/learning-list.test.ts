import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { competencyKey } from './competency-label';
import { filterUnits, learningFilterFields, type LearningRow } from './learning-list';

const unit = (title: string, competency?: { name: string; level: string }) => ({ title, provider: '', priority: 'إلزامي', language: 'عربي', competency }) as unknown as LearningRow;
const units = [unit('A', { name: 'C', level: 'L1' }), unit('B', { name: 'D', level: 'L2' }), unit('E')];

describe('the filters of the learning units (FR-291)', () => {
  it('narrows by competency, offering those of the units', () => {
    const field = learningFilterFields(((key: string) => key) as unknown as TFunction<'career-profile'>, units).find((f) => f.id === 'competency');
    expect(field && 'options' in field && field.options.map((o) => o.value)).toEqual([competencyKey({ name: 'C', level: 'L1' }), competencyKey({ name: 'D', level: 'L2' })]);
    expect(filterUnits(units, '', { competency: competencyKey({ name: 'D', level: 'L2' }) }).map((u) => u.title)).toEqual(['B']);
  });

  it('keeps apart two competencies whose labels read the same', () => {
    const same = [unit('X', { name: 'A · B', level: 'C' }), unit('Y', { name: 'A', level: 'B · C' })];
    const field = learningFilterFields(((key: string) => key) as unknown as TFunction<'career-profile'>, same).find((f) => f.id === 'competency');
    const options = field && 'options' in field ? field.options : [];
    expect(options).toHaveLength(2);
    expect(filterUnits(same, '', { competency: options[1]!.value }).map((u) => u.title)).toEqual(['Y']);
  });
});
