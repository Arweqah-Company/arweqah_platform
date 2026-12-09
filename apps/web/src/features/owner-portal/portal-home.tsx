import type { PortalTab } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Tabs, tabId, type TabItem } from '@/shared/ui';
import { usePortalSummary } from './api';
import { PortalRisks, PortalTargets } from './portal-records';
import { PortalChats } from './portal-chats';
import { PortalReports } from './portal-reports';
import { PortalDecisions } from './portal-decisions';
import { PortalFiles } from './portal-files';
import { PortalPayments } from './portal-payments';
import { PortalPlan } from './portal-plan';
import { PortalRequests } from './portal-requests';
import { PortalSummary } from './portal-summary';

const PANELS: Record<PortalTab, (p: { token: string }) => React.JSX.Element> = { requests: PortalRequests, plan: PortalPlan, payments: PortalPayments, files: PortalFiles, risks: PortalRisks, targets: PortalTargets, reports: PortalReports, chats: PortalChats, decisions: PortalDecisions };

/** The signed-in person's page: the summary, then the tabs of what is shared (a tab with nothing shared is not drawn). */
export function PortalHome({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const summary = usePortalSummary(token);
  const [chosen, setChosen] = useState<PortalTab | null>(null);
  if (summary.error) return <Alert tone="danger">{t('unavailable')}</Alert>;
  if (!summary.data) return <div role="status" aria-label={t('loading')} className="h-32 animate-pulse rounded-3xl bg-white" />;
  const tabs: TabItem<PortalTab>[] = summary.data.tabs.map((id) => ({ id, label: t(`tabs.${id}`), count: id === 'requests' ? summary.data.waiting.length : undefined }));
  const value = chosen && summary.data.tabs.includes(chosen) ? chosen : summary.data.tabs[0];
  const Panel = value ? PANELS[value] : null;
  return (
    <>
      <PortalSummary summary={summary.data} />
      {value && Panel ? (
        <div>
          {tabs.length > 1 && <Tabs tabs={tabs} value={value} label={t('tabs.label')} onChange={setChosen} panelId="portal-panel" />}
          {tabs.length > 1 ? <div role="tabpanel" id="portal-panel" aria-labelledby={tabId(value)}><Panel token={token} /></div> : <div id="portal-panel"><Panel token={token} /></div>}
        </div>
      ) : <p className="text-sm text-muted">{t('empty')}</p>}
    </>
  );
}
