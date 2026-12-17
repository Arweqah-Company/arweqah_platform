import type { OverviewUpcomingItemDto, OverviewUpcomingKind } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { formatDate } from '@/shared/lib/format-date';
import { Badge } from '@/shared/ui';
import { CardEmpty, OverviewCard } from './overview-card';

const TAB: Record<OverviewUpcomingKind, string> = { payment: 'payments', deliverable: 'plan', request: 'requests', decision: 'records' };

/** «Next 30 days»: every date coming up (payments to collect, deliverables ending, requests due, decisions to answer), soonest first. */
export function OverviewUpcomingCard({ projectId, items }: { projectId: string; items: OverviewUpcomingItemDto[] }) {
  const { t } = useTranslation('projects');
  const navigate = useNavigate();
  return (
    <OverviewCard title={t('overview.upcoming.title')} tour="overview-upcoming">
      {items.length === 0 ? <CardEmpty>{t('overview.upcoming.none')}</CardEmpty> : (
        <ul className="flex flex-col gap-1">
          {items.map((i) => (
            <li key={`${i.kind}:${i.id}`}>
              <button type="button" onClick={() => navigate(`/projects/${projectId}/${TAB[i.kind]}`)} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-sm hover:bg-neutral-50">
                <span><Badge>{t(`overview.upcoming.kind.${i.kind}`)}</Badge> {i.title}</span>
                <span className="text-xs text-muted">{formatDate(i.date)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}
