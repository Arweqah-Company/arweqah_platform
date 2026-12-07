import type { RecordRowDto, RecordType } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';
import { GRADE_TONE, gradeOf } from './records-model';

export function TypeBadge({ type }: { type: RecordType }) {
  const { t } = useTranslation('projects');
  return <Badge tone="info">{t(`records.type.${type}`)}</Badge>;
}

/** A risk shows its grade (high, medium, low) and the score; a decision or a closed risk shows its status; the other kinds show nothing. */
export function StateBadge({ row }: { row: RecordRowDto }) {
  const { t } = useTranslation('projects');
  const grade = gradeOf(row);
  if (grade) return <span className="flex items-center gap-2"><Badge tone={GRADE_TONE[grade]}>{t(`records.grade.${grade}`)}</Badge><span dir="ltr" className="text-xs text-muted">{row.severity}</span>{row.status === 'closed' && <Badge tone="success">{t('records.status.closed')}</Badge>}</span>;
  return row.status ? <Badge tone={row.status === 'decided' ? 'success' : 'neutral'}>{t(`records.status.${row.status}`)}</Badge> : <span className="text-muted">—</span>;
}
