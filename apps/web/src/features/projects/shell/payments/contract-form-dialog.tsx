import type { ProjectContractPageDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, Dialog, DialogFooter } from '@/shared/ui';
import { useContractCall } from '../../api';
import { ContractFields } from '../../project-contract-fields';
import { useValueReason, ValueReasonField } from '../value-reason/value-reason-field';
import { contractFormOf, contractProblem, toContractInput, type ContractForm } from '../../project-contract';

const initialForm = (existing: ProjectContractPageDto['contract']): ContractForm => contractFormOf(existing && existing.value !== null && existing.vatPercent !== null ? { ...existing, value: existing.value, vatPercent: existing.vatPercent } : null);
const valueChangedOf = (existing: ProjectContractPageDto['contract'], input: ReturnType<typeof toContractInput>): boolean => !!existing && !!input && existing.value !== null && input.value !== existing.value;

/** «Add the contract» and «Edit the contract details»: the same fields as the project form; changing the value of an existing contract asks for a reason (FR-275). */
export function ContractFormDialog({ projectId, page, onClose }: { projectId: string; page: ProjectContractPageDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useContractCall(projectId);
  const existing = page.contract;
  const [form, setForm] = useState<ContractForm>(initialForm(existing));
  const input = toContractInput(form);
  const valueChanged = valueChangedOf(existing, input);
  const why = useValueReason(valueChanged);
  // The boxes of the contract show their own words live; an empty form (no input, no field wrong) is told under the form.
  const guard = useSubmitGuard({ contract: input ? undefined : t('payments.contractEmpty'), reason: why.blocked ? t('valueReason.problem') : undefined });
  const submit = async () => {
    try {
      await call.mutateAsync({ path: '/contract', method: 'put', body: { ...input, ...(why.reason && { reason: why.reason }) } });
      toast.success(t('payments.contractSaved'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t(existing ? 'payments.editContract' : 'payments.addContract')}>
      <ContractFields form={form} setForm={setForm} />
      {contractProblem(form) === null && guard.error('contract') && <p role="alert" className="text-xs text-danger-text">{guard.error('contract')}</p>}
      {valueChanged && <ValueReasonField projectId={projectId} kind="contract_value" recordId={null} value={why.reason} onChange={why.setReason} />}
      {guard.error('reason') && <p role="alert" className="text-xs text-danger-text">{guard.error('reason')}</p>}
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={call.isPending} onClick={guard.run(submit)}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
