import type { RecordRowDto, RecordType } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';
import { AccessBadge } from '../stakeholders/access-badge';
import { GRADE_TONE, gradeOf } from './records-model';

const MEET_TONE: Record<string, 'success' | 'danger' | 'neutral'> = { complete: 'success', late: 'danger', open: 'neutral' };

export function TypeBadge({ type }: { type: RecordType }) {
  const { t } = useTranslation('projects');
  return <Badge tone="info">{t(`records.type.${type}`)}</Badge>;
}

/** A risk shows its grade (high, medium, low) and the score; a decision or a closed risk shows its status; the other kinds show nothing. */
export function StateBadge({ row }: { row: RecordRowDto }) {
  const { t } = useTranslation('projects');
  const grade = gradeOf(row);
  if (grade) return <span className="flex items-center gap-2"><Badge tone={GRADE_TONE[grade]}>{t(`records.grade.${grade}`)}</Badge><span dir="ltr" className="text-xs text-muted">{row.severity}</span>{row.status === 'closed' && <Badge tone="success">{t('records.status.closed')}</Badge>}</span>;
  if (row.type === 'meet') return <span className="flex items-center gap-2"><Badge tone={MEET_TONE[row.status ?? 'open']}>{t(`records.status.${row.status ?? 'open'}`)}</Badge>{row.openActions > 0 && <span className="text-xs text-muted">{t('records.openActionsCount', { n: row.openActions })}</span>}</span>;
  if (row.type === 'stake') return <AccessBadge access={row.status as 'on' | 'off' | 'none'} />;
  if (row.type === 'chg') return <Badge tone={row.status === 'approved' ? 'success' : row.status === 'rejected' || row.status === 'cancelled' ? 'danger' : 'neutral'}>{t(`payments.change.statusOf.${row.status}`)}</Badge>;
  return row.status ? <Badge tone={row.status === 'decided' ? 'success' : 'neutral'}>{t(`records.status.${row.status}`)}</Badge> : <span className="text-muted">—</span>;
}
