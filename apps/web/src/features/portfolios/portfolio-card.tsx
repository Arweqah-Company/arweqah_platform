import type { PortfolioDto } from '@arweqah-platform/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePermissions } from '@/core/permissions/can';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge } from '@/shared/ui';
import { CorePermission } from '@arweqah-platform/shared';
import { PortfolioHealthBar } from './portfolio-health';
import { listSeparator, managersOf, usePortfolioName } from './portfolio-list';
import { PortfolioRowActions, type PortfolioDialogState } from './portfolio-row-actions';

const joined = (names: string[]) => names.join(listSeparator()) || '—';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="mt-0.5 text-sm font-medium">{children}</dd></div>;
}

/** One portfolio as a card: name, heads, the numbers (for a person with the numbers key) and the health bar. The name opens the portfolio. */
/** A percentage kept in one piece inside Arabic text (an LTR isolate, so the sign stays beside its number). */
const ltrPercent = (n: number) => `\u2066${formatNumber(n)}%\u2069`;

export function PortfolioCard({ portfolio: p, onOpen }: { portfolio: PortfolioDto; onOpen: (state: PortfolioDialogState) => void }) {
  const { t } = useTranslation('portfolios');
  const { can } = usePermissions();
  const name = usePortfolioName()(p);
  const extra = p.managers.filter((m) => m.source === 'extra' && m.role === 'manager');
  const stats = can(CorePermission.PortfoliosStats) ? p.stats : undefined;
  const num = (value: number | undefined) => (value === undefined ? '—' : <span dir="ltr">{formatNumber(value)}</span>);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {can(CorePermission.PortfoliosDetails) ? <Link to={`/projects/portfolios/${p.id}`} className="font-bold text-link hover:underline">{name}</Link> : <span className="font-bold">{name}</span>}
          <Badge tone="info">{t('badge')}</Badge>
        </div>
        <div className="flex shrink-0 items-center"><PortfolioRowActions portfolio={p} onOpen={onOpen} /></div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Fact label={t('head')}>{joined(managersOf(p, 'manager').filter((m) => m.source === 'org').map((m) => m.name))}</Fact>
        <Fact label={t('operations')}>{joined(managersOf(p, 'operations').map((m) => m.name))}</Fact>
        <Fact label={t('projects')}>{num(stats?.projects)}</Fact>
        <Fact label={t('avgProgress')}>{stats ? <span>{t('progressVsPlan', { progress: ltrPercent(stats.avgProgress), planned: ltrPercent(stats.avgPlanned) })}</span> : '—'}</Fact>
        <Fact label={t('contracts')}>{num(stats?.contractValue)}</Fact>
        <Fact label={t('spent')}>{num(stats?.spent)}</Fact>
      </dl>
      {stats && <PortfolioHealthBar stats={stats} />}
      {extra.length > 0 && <p className="text-xs text-muted">{t('extraManagers', { names: joined(extra.map((m) => m.name)) })}</p>}
    </div>
  );
}
