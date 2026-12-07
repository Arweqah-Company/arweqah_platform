import { changeRequestCode, type ChangeRequestDto } from '@arweqah-platform/shared';
import type { TFunction } from 'i18next';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, DetailsDialog } from '@/shared/ui';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { ChangeEmailDialog } from './change-email-dialog';
import { ChangeEmailsCard } from './change-emails-card';
import { ChangeItemsView } from './change-items-view';
import { signed, STATUS_TONE } from './payments-model';

/** The fact rows of a change request; an empty one shows as a dash. */
function changeRows(change: ChangeRequestDto, t: TFunction<'projects'>, language: string): [string, ReactNode][] {
  const by = change.createdBy ? (language === 'ar' ? change.createdBy.nameAr : change.createdBy.nameEn) || change.createdBy.nameAr : null;
  return [
    [t('payments.change.status'), <Badge tone={STATUS_TONE[change.status]}>{t(`payments.change.statusOf.${change.status}`)}</Badge>],
    [t('payments.change.date'), <span dir="ltr">{formatDate(change.requestedOn)}</span>],
    [t('payments.change.value'), <span dir="ltr">{signed(change.valueImpact, formatNumber)}</span>],
    [t('payments.change.duration'), <span dir="ltr">{signed(change.durationImpact, formatNumber)}</span>],
    [t('payments.change.affected'), change.deliverables.length ? change.deliverables.map((d) => `${d.code} ${d.name}`).join(', ') : null],
    [t('payments.change.assessment'), change.assessment || null],
    [t('payments.change.description'), change.description || null],
    [t('payments.change.createdBy'), by],
    [t('payments.change.decidedAt'), change.decidedAt ? <span dir="ltr">{formatDate(change.decidedAt)}</span> : null],
  ];
}

/** The view of one change request: its facts, the deliverables it touches, the assessment and the description. */
export function ChangeDetails({ projectId, change, onClose }: { projectId: string; change: ChangeRequestDto; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const [emailing, setEmailing] = useState(false);
  const sendable = change.status !== 'draft';
  const showEmail = sendable && (can(PROJECT_KEYS.chgEmail) || can(PROJECT_KEYS.chgEmailLog));
  return (
    <>
    <DetailsDialog
      title={`${changeRequestCode(change.seq)} · ${change.title}`}
      onClose={onClose}
      rows={changeRows(change, t, i18n.language)}
    >
      <ChangeItemsView projectId={projectId} change={change} />
      {showEmail && (
        <section className="grid gap-2">
          <h3 className="font-bold">{t('payments.email.card')}</h3>
          <ChangeEmailsCard projectId={projectId} changeId={change.id} canWrite={can(PROJECT_KEYS.chgEmail)} onSend={() => setEmailing(true)} />
        </section>
      )}
    </DetailsDialog>
    {emailing && <ChangeEmailDialog projectId={projectId} changeId={change.id} title={change.title} onClose={() => setEmailing(false)} />}
    </>
  );
}
