import type { RecordRowDto, RecordType, RiskGrade } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';
import { AccessBadge } from '../stakeholders/access-badge';
import { GRADE_TONE, gradeOf } from './records-model';

const MEET_TONE: Record<string, 'success' | 'danger' | 'neutral'> = { complete: 'success', late: 'danger', open: 'neutral' };

export function TypeBadge({ type }: { type: RecordType }) {
  const { t } = useTranslation('projects');
  return <Badge tone="info">{t(`records.type.${type}`)}</Badge>;
}

const CHANGE_TONE: Record<string, 'success' | 'danger' | 'neutral'> = { approved: 'success', rejected: 'danger', cancelled: 'danger' };

function RiskState({ row, grade }: { row: RecordRowDto; grade: RiskGrade }) {
  const { t } = useTranslation('projects');
  return <span className="flex items-center gap-2"><Badge tone={GRADE_TONE[grade]}>{t(`records.grade.${grade}`)}</Badge><span dir="ltr" className="text-xs text-muted">{row.severity}</span>{row.status === 'closed' && <Badge tone="success">{t('records.status.closed')}</Badge>}</span>;
}

function MeetingState({ row }: { row: RecordRowDto }) {
  const { t } = useTranslation('projects');
  const status = row.status ?? 'open';
  return <span className="flex items-center gap-2"><Badge tone={MEET_TONE[status]}>{t(`records.status.${status}`)}</Badge>{row.openActions > 0 && <span className="text-xs text-muted">{t('records.openActionsCount', { n: row.openActions })}</span>}</span>;
}

/** A risk shows its grade and the score; a meeting its actions' state; a stakeholder its access; a change request its status; a decision its status; the other kinds nothing. */
export function StateBadge({ row }: { row: RecordRowDto }) {
  const { t } = useTranslation('projects');
  const grade = gradeOf(row);
  if (grade) return <RiskState row={row} grade={grade} />;
  if (row.type === 'meet') return <MeetingState row={row} />;
  if (row.type === 'stake') return <AccessBadge access={row.status as 'on' | 'off' | 'none'} />;
  if (!row.status) return <span className="text-muted">—</span>;
  if (row.type === 'chg') return <Badge tone={CHANGE_TONE[row.status] ?? 'neutral'}>{t(`payments.change.statusOf.${row.status}`)}</Badge>;
  return <Badge tone={row.status === 'decided' ? 'success' : 'neutral'}>{t(`records.status.${row.status}`)}</Badge>;
}
