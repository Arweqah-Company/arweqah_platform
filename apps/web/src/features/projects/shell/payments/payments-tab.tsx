import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Tabs, type TabItem } from '@/shared/ui';
import { useProjectContract, useProjectPayments } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { BillingPathCard } from './billing-path-card';
import { ChangesTable } from './changes-table';
import { ContractCard } from './contract-card';
import { ContractCards } from './contract-cards';
import { ContractFormDialog } from './contract-form-dialog';
import { PaymentsList } from './payments-list';

type Sub = 'contract' | 'pays';

function ContractPanel({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const query = useProjectContract(projectId);
  const [editing, setEditing] = useState(false);
  const page = query.data;
  return (
    <div className="flex flex-col gap-4">
      {query.error && <Alert tone="danger">{errorMessage(t, query.error)}</Alert>}
      {page && (
        <>
          <ContractCards page={page} />
          <ContractCard page={page} canAdd={can(PROJECT_KEYS.payAddContract)} canEdit={can(PROJECT_KEYS.payEditContract)} onOpen={() => setEditing(true)} />
          {page.contract && <BillingPathCard projectId={projectId} billing={page.billing} />}
          {page.contract && can(PROJECT_KEYS.chgView) && <ChangesTable projectId={projectId} page={page} />}
          {editing && <ContractFormDialog projectId={projectId} page={page} onClose={() => setEditing(false)} />}
        </>
      )}
    </div>
  );
}

function PaysPanel({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const query = useProjectPayments(projectId);
  return (
    <div className="flex flex-col gap-4">
      {query.error && <Alert tone="danger">{errorMessage(t, query.error)}</Alert>}
      {query.data && <PaymentsList projectId={projectId} page={query.data} />}
    </div>
  );
}

/** The «Payments and contract» tab: «Contract» (figures, card, change requests) and «Payments» (the payments table and the collection forecast). */
export function PaymentsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can, ready } = useProjectKeys(projectId);
  const [chosen, setSub] = useState<Sub | null>(null);
  const showContract = can(PROJECT_KEYS.payContract);
  const sub = chosen ?? (showContract ? 'contract' : 'pays');
  const tabs: TabItem<Sub>[] = [...(showContract ? [{ id: 'contract' as const, label: t('payments.contract') }] : []), ...(can(PROJECT_KEYS.payView) ? [{ id: 'pays' as const, label: t('payments.pay.tab') }] : [])];
  return (
    <section aria-label={t('shell.tab.payments')} className="flex flex-col gap-4" data-tour="project-payments">
      <div className="flex flex-col gap-4">
        <Tabs tabs={tabs} value={sub} label={t('shell.tab.payments')} onChange={setSub} />
        {ready && (sub === 'contract' ? <ContractPanel projectId={projectId} /> : <PaysPanel projectId={projectId} />)}
      </div>
    </section>
  );
}
