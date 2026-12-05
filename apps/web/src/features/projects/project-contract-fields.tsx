import { PROJECT_OUR_ROLES, type ProjectOurRole } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { DateInput, FormField, Input, SectionCard, Select } from '@/shared/ui';
import { contractProblem, type ContractForm } from './project-contract';

/** The optional «Contract details» box of the project form. Once a project has a contract its value is locked here (it changes by an approved change request). */
export function ContractFields({ form, setForm, valueLocked }: { form: ContractForm; setForm: (form: ContractForm) => void; valueLocked: boolean }) {
  const { t } = useTranslation('projects');
  const set = (patch: Partial<ContractForm>) => setForm({ ...form, ...patch });
  const problem = contractProblem(form);
  return (
    <SectionCard id="project-contract" variant="inset" title={`${t('contractTitle')} ${t('contractOptional')}`} description={t('contractIntro')}>
      <FormField label={t('contractNo')} error={problem === 'needsNumber' ? t('contractNeedsNumber') : undefined}>{(p) => <Input {...p} dir="ltr" value={form.contractNo} onChange={(e) => set({ contractNo: e.target.value })} />}</FormField>
      <FormField label={t('signedOn')}>{(p) => <DateInput {...p} value={form.signedOn} onChange={(e) => set({ signedOn: e.target.value })} />}</FormField>
      <FormField label={t('contractValue')} hint={valueLocked ? t('contractValueLocked') : undefined} error={problem === 'needsValue' ? t('contractNeedsValue') : problem === 'invalidValue' ? t('contractValueInvalid') : undefined}>
        {(p) => <Input {...p} dir="ltr" type="number" min={0} step="0.01" disabled={valueLocked} value={form.contractValue} onChange={(e) => set({ contractValue: e.target.value })} />}
      </FormField>
      <FormField label={t('vatPercent')}>{(p) => <Input {...p} dir="ltr" type="number" min={0} max={100} step="0.01" value={form.vatPercent} onChange={(e) => set({ vatPercent: e.target.value })} />}</FormField>
      <FormField label={t('party')}>{(p) => <Input {...p} placeholder={t('partyPlaceholder')} value={form.party} onChange={(e) => set({ party: e.target.value })} />}</FormField>
      <FormField label={t('ourRole')}>
        {(p) => (
          <Select {...p} aria-label={t('ourRole')} value={form.ourRole} onChange={(e) => set({ ourRole: e.target.value as ProjectOurRole })}>
            {PROJECT_OUR_ROLES.map((r) => <option key={r} value={r}>{t(`ourRoleOf.${r}`)}</option>)}
          </Select>
        )}
      </FormField>
      <p className="text-xs text-muted sm:col-span-2">{t('contractDuration')}</p>
    </SectionCard>
  );
}
