import { changeRequestCode, type ChangeRequestDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, DetailsDialog } from '@/shared/ui';
import { signed, STATUS_TONE } from './payments-model';

/** The view of one change request: its facts, the deliverables it touches, the assessment and the description. */
export function ChangeDetails({ change, onClose }: { change: ChangeRequestDto; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const by = change.createdBy ? (i18n.language === 'ar' ? change.createdBy.nameAr : change.createdBy.nameEn) || change.createdBy.nameAr : null;
  return (
    <DetailsDialog
      title={`${changeRequestCode(change.seq)} · ${change.title}`}
      onClose={onClose}
      rows={[
        [t('payments.change.status'), <Badge tone={STATUS_TONE[change.status]}>{t(`payments.change.statusOf.${change.status}`)}</Badge>],
        [t('payments.change.category'), t(`payments.change.categoryOf.${change.category}`)],
        [t('payments.change.date'), <span dir="ltr">{formatDate(change.requestedOn)}</span>],
        [t('payments.change.value'), <span dir="ltr">{signed(change.valueImpact, formatNumber)}</span>],
        [t('payments.change.duration'), <span dir="ltr">{signed(change.durationImpact, formatNumber)}</span>],
        [t('payments.change.affected'), change.deliverables.length ? change.deliverables.map((d) => `${d.code} ${d.name}`).join(', ') : null],
        [t('payments.change.assessment'), change.assessment || null],
        [t('payments.change.description'), change.description || null],
        [t('payments.change.createdBy'), by],
        [t('payments.change.decidedAt'), change.decidedAt ? <span dir="ltr">{formatDate(change.decidedAt)}</span> : null],
      ]}
    />
  );
}
