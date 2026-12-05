import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert } from '@/shared/ui';
import { useProjectContract } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { ChangesTable } from './changes-table';
import { ContractCard } from './contract-card';
import { ContractCards } from './contract-cards';
import { ContractFormDialog } from './contract-form-dialog';

/** The «Payments and contract» tab: the contract figures and card, then its change requests. (The payments table comes with the next stage.) */
export function PaymentsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const query = useProjectContract(projectId);
  const [editing, setEditing] = useState(false);
  const page = query.data;
  return (
    <section aria-label={t('shell.tab.payments')} className="flex flex-col gap-4" data-tour="project-payments">
      {query.error && <Alert tone="danger">{errorMessage(t, query.error)}</Alert>}
      {page && (
        <>
          <ContractCards page={page} />
          <ContractCard page={page} canAdd={can(PROJECT_KEYS.payAddContract)} canEdit={can(PROJECT_KEYS.payEditContract)} onOpen={() => setEditing(true)} />
          {page.contract && can(PROJECT_KEYS.chgView) && <ChangesTable projectId={projectId} page={page} />}
          {editing && <ContractFormDialog projectId={projectId} page={page} onClose={() => setEditing(false)} />}
        </>
      )}
    </section>
  );
}
