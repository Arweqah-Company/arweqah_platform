import { LEARNING_PRIORITIES, type CareerContent } from '@arweqah-platform/shared';
import type { TFunction } from 'i18next';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { matchesText } from '@/shared/lib/text-match';
import { competencyKey, competencyLabel } from './competency-label';
import { UNIT_STATES, type UnitState } from './proof-status';
import type { FilterField } from '@/shared/ui';

export type LearningUnit = CareerContent['learning']['periods'][number]['units'][number];
export interface LearningRow extends LearningUnit {
  period: string;
  /** The employee's progress on the unit; left out in a preview (nobody's progress). */
  state?: UnitState;
}

type Filters = Record<string, string | undefined>;

const nameOfCompetency = (unit: LearningRow): string => (unit.competency ? competencyLabel(unit.competency) : '');
const keyOfCompetency = (unit: LearningRow): string => (unit.competency ? competencyKey(unit.competency) : '');

/** What each filter compares a unit with. */
const FILTERED: Record<string, (unit: LearningRow) => string> = {
  priority: (u) => u.priority,
  language: (u) => u.language,
  competency: keyOfCompetency,
  state: (u) => u.state ?? 'todo',
};

/** The units of one period that the search and the filters (priority, language, competency, state) keep. */
export function filterUnits(units: readonly LearningRow[], term: string, filters: Filters): LearningRow[] {
  const kept = (u: LearningRow) => Object.entries(FILTERED).every(([id, value]) => !filters[id] || value(u) === filters[id]);
  return units.filter((u) => matchesText([u.title, u.provider], term) && kept(u));
}

export function learningFilterFields(t: TFunction<'career-profile'>, units: readonly LearningRow[], withState = false): FilterField[] {
  const languages = [...new Set(units.map((u) => u.language))];
  const competencies = [...new Map(units.flatMap((u) => (u.competency ? [[competencyKey(u.competency), competencyLabel(u.competency)] as const] : [])))];
  const state: FilterField[] = withState ? [{ id: 'state', label: t('learning.columns.state'), type: 'select', options: UNIT_STATES.map((x) => ({ value: x, label: t(`proof.state.${x}`) })) }] : [];
  return [
    { id: 'priority', label: t('learning.columns.priority'), type: 'select', options: LEARNING_PRIORITIES.map((p) => ({ value: p, label: p })) },
    { id: 'language', label: t('learning.columns.language'), type: 'select', options: languages.map((l) => ({ value: l, label: l })) },
    { id: 'competency', label: t('learning.columns.competency'), type: 'select', options: competencies.map(([value, label]) => ({ value, label })) },
    ...state,
  ];
}

export function learningExportColumns(t: TFunction<'career-profile'>, withState = false): ExportColumn<LearningRow>[] {
  return [
    { id: 'period', header: t('learning.columns.period'), value: (u) => u.period },
    { id: 'priority', header: t('learning.columns.priority'), value: (u) => u.priority },
    { id: 'unit', header: t('learning.columns.unit'), value: (u) => u.title },
    { id: 'competency', header: t('learning.columns.competency'), value: nameOfCompetency },
    { id: 'provider', header: t('learning.columns.provider'), value: (u) => u.provider },
    { id: 'duration', header: t('learning.columns.duration'), value: (u) => u.duration },
    { id: 'minutes', header: t('learning.columns.minutes'), value: (u) => u.minutes },
    { id: 'language', header: t('learning.columns.language'), value: (u) => u.language },
    { id: 'link', header: t('learning.columns.link'), value: (u) => u.link },
    ...(withState ? [{ id: 'state', header: t('learning.columns.state'), value: (u: LearningRow) => t(`proof.state.${u.state ?? 'todo'}`) }] : []),
  ];
}
