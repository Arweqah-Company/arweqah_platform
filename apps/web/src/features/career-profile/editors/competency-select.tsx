import { COMPETENCY_VALUES, type CareerContent } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { FormField, Select } from '@/shared/ui';
import { competencyLabel as keyOf } from '../competency-label';

export type UnitCompetency = NonNullable<CareerContent['learning']['periods'][number]['units'][number]['competency']>;

/** The values that mean «not part of the level». */
const NOT_NEEDED: ReadonlySet<string> = new Set(['', COMPETENCY_VALUES[2], COMPETENCY_VALUES[3]]);

/** Each competency of the title at each level it asks for, once. */
export function competencyOptions(content: CareerContent): UnitCompetency[] {
  const all = content.competencies.flatMap((c) => c.values.filter((v) => !NOT_NEEDED.has(v)).map((level) => ({ name: c.name, level })));
  return [...new Map(all.map((c) => [keyOf(c), c])).values()];
}

/** The competency a unit builds; a saved one that the competencies no longer hold stays chosen until changed. */
export function CompetencySelect({ value, options, onChange }: { value?: UnitCompetency; options: UnitCompetency[]; onChange: (next: UnitCompetency | undefined) => void }) {
  const { t } = useTranslation('career-profile');
  const all = value && !options.some((o) => keyOf(o) === keyOf(value)) ? [value, ...options] : options;
  return (
    <FormField label={t('learning.columns.competency')} hint={all.length ? undefined : t('editor.noCompetencies')}>
      {(p) => (
        <Select {...p} value={value ? keyOf(value) : ''} onChange={(e) => onChange(all.find((o) => keyOf(o) === e.target.value))}>
          <option value="">—</option>
          {all.map((o) => <option key={keyOf(o)} value={keyOf(o)}>{keyOf(o)}</option>)}
        </Select>
      )}
    </FormField>
  );
}
