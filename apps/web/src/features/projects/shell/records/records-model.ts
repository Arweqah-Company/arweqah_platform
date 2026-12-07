import { riskGrade, type RecordRowDto, type RecordType, type RiskGrade } from '@arweqah-platform/shared';

export const GRADE_TONE: Record<RiskGrade, 'danger' | 'warning' | 'neutral'> = { high: 'danger', medium: 'warning', low: 'neutral' };

/** The grade of a risk row from its severity (probability × impact), null for the other kinds. */
export const gradeOf = (row: RecordRowDto): RiskGrade | null => (row.type === 'risk' && row.severity !== null ? riskGrade(row.severity, 1) : null);

/** The team key suffix of each kind: `<type>_<action>`. */
export const recordKey = (type: RecordType, action: 'create' | 'edit' | 'delete'): string => `projects.records.${type}_${action}`;

/** The statuses a row of this kind can have (the status filter's choices). */
export const STATUS_OF: Partial<Record<RecordType, string[]>> = { risk: ['open', 'closed'], dec: ['open', 'decided'], meet: ['complete', 'late', 'open'] };
export const ALL_STATUSES = ['open', 'closed', 'decided', 'complete', 'late'];
