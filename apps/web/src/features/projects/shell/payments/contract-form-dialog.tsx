import type { ProjectContractPageDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, Dialog, DialogFooter } from '@/shared/ui';
import { useContractCall } from '../../api';
import { ContractFields } from '../../project-contract-fields';
import { contractFormOf, contractProblem, toContractInput, type ContractForm } from '../../project-contract';

/** «Add the contract» and «Edit the contract details»: the same fields as the project form; once the contract exists its value is locked (an approved change request moves it). */
export function ContractFormDialog({ projectId, page, onClose }: { projectId: string; page: ProjectContractPageDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useContractCall(projectId);
  const existing = page.contract;
  const [form, setForm] = useState<ContractForm>(contractFormOf(existing && existing.value !== null && existing.vatPercent !== null ? { ...existing, value: existing.value, vatPercent: existing.vatPercent } : null));
  const input = toContractInput(form);
  const submit = async () => {
    try {
      await call.mutateAsync({ path: '/contract', method: 'put', body: input });
      toast.success(t('payments.contractSaved'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(existing ? 'payments.editContract' : 'payments.addContract')}>
      <ContractFields form={form} setForm={setForm} valueLocked={!!existing} />
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={!input || contractProblem(form) !== null || call.isPending} onClick={submit}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
