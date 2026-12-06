import type { PortalSummaryDto } from '@arweqah-platform/shared';
import { projectRequestCode } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';
import { ProgressBar, SectionCard, StatTile } from '@/shared/ui';

/** What matters first: the progress, what waits for the owner party, what is coming in 30 days, and the last things that happened. */
export function PortalSummary({ summary }: { summary: PortalSummaryDto }) {
  const { t } = useTranslation('owner-portal');
  return (
    <div className="grid gap-4" data-testid="portal-summary">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={t('summary.progress')} value={summary.progress === null ? undefined : `${summary.progress}%`} hint={summary.progress === null ? undefined : <ProgressBar value={summary.progress} label={t('summary.progress')} className="w-full" />} />
        <StatTile tone={summary.waiting.length > 0 ? 'attention' : 'neutral'} label={t('summary.waiting')} value={summary.waiting.length} />
        <StatTile label={t('summary.upcoming')} value={summary.upcoming.length} />
      </div>
      {summary.waiting.length > 0 && (
        <SectionCard id="portal-waiting" title={t('summary.waitingTitle')}>
          <ul className="grid gap-2 text-sm">{summary.waiting.map((r) => <li key={r.id}><bdi dir="ltr">{projectRequestCode(r.seq)}</bdi> · {r.title} · {formatDateTime(r.dueAt)}</li>)}</ul>
        </SectionCard>
      )}
      {summary.upcoming.length > 0 && (
        <SectionCard id="portal-upcoming" title={t('summary.upcomingTitle')}>
          <ul className="grid gap-2 text-sm">{summary.upcoming.map((u) => <li key={`${u.kind}-${u.name}-${u.date}`}>{formatDate(u.date)} · {t(`summary.kinds.${u.kind}`)} · {u.name}</li>)}</ul>
        </SectionCard>
      )}
      {summary.updates.length > 0 && (
        <SectionCard id="portal-updates" title={t('summary.updatesTitle')}>
          <ul className="grid gap-2 text-sm">{summary.updates.map((u) => <li key={`${u.title}-${u.at}-${u.action}`}>{formatDateTime(u.at)} · {u.title} · {t(`requests.actions.${u.action}`, { defaultValue: u.action })}</li>)}</ul>
        </SectionCard>
      )}
    </div>
  );
}
