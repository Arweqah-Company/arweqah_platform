import { OVERVIEW_LATE_KINDS, type OverviewLateItemDto, type OverviewLateKind } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, Button, Select } from '@/shared/ui';
import { CardEmpty, OverviewCard } from './overview-card';

const SHOWN = 5;
/** The tab each kind of late item lives in. */
export const LATE_TAB: Record<OverviewLateKind, string> = { request: 'requests', payment: 'payments', deliverable: 'plan', activity: 'plan', cost: 'costs', decision: 'records' };

/** «Currently late»: everything past its day, the most overdue first, with a filter by kind and «Show all» (five at first). */
export function OverviewLateCard({ projectId, items }: { projectId: string; items: OverviewLateItemDto[] }) {
  const { t } = useTranslation('projects');
  const navigate = useNavigate();
  const [kind, setKind] = useState<OverviewLateKind | ''>('');
  const [all, setAll] = useState(false);
  const rows = items.filter((i) => !kind || i.kind === kind);
  return (
    <OverviewCard title={t('overview.late.title')} action={items.length > 0 ? <Badge tone="danger">{items.length}</Badge> : undefined} tour="overview-late">
      {items.length > 0 && (
        <Select aria-label={t('overview.late.filter')} value={kind} onChange={(e) => { setKind(e.target.value as OverviewLateKind | ''); setAll(false); }}>
          <option value="">{t('overview.late.allKinds')}</option>
          {OVERVIEW_LATE_KINDS.map((k) => <option key={k} value={k}>{t(`overview.late.kind.${k}`)}</option>)}
        </Select>
      )}
      {rows.length === 0 ? <CardEmpty>{t('overview.late.none')}</CardEmpty> : (
        <ul className="flex flex-col gap-1">
          {(all ? rows : rows.slice(0, SHOWN)).map((i) => (
            <li key={`${i.kind}:${i.id}`}>
              <button type="button" onClick={() => navigate(`/projects/${projectId}/${LATE_TAB[i.kind]}`)} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-sm hover:bg-neutral-50">
                <span><Badge>{t(`overview.late.kind.${i.kind}`)}</Badge> {i.title}</span>
                <span className="text-xs text-muted">{formatDate(i.due)} · {t('overview.late.days', { n: formatNumber(i.daysLate) })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!all && rows.length > SHOWN && <Button variant="secondary" size="sm" className="self-start" onClick={() => setAll(true)}>{t('overview.late.showAll', { n: formatNumber(rows.length) })}</Button>}
    </OverviewCard>
  );
}
