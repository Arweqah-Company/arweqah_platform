import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CorePermission, type ProjectOptionsDto } from '@arweqah-platform/shared';
import { usePermissions } from '@/core/permissions/can';
import { useDebounced } from '@/shared/lib/use-debounced';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Combobox, DateInput, FormField, Input } from '@/shared/ui';
import { useProjectPeople } from './api';
import { ClientQuickAdd } from './client-quick-add';
import type { ContractForm } from './project-contract';
import { ContractFields } from './project-contract-fields';

export interface ProjectForm extends ContractForm { name: string; zohoCode: string; managerUserId: string; portfolioId: string; clientId: string; startDate: string; endDate: string }
type Setter = (form: ProjectForm) => void;

/** The client drop-down: «+ new client» sits at its foot and opens the small form inside the drop-down itself; the new client is chosen at once. */
function ClientField({ form, setForm, options }: { form: ProjectForm; setForm: Setter; options: ProjectOptionsDto | undefined }) {
  const { t } = useTranslation('projects');
  const { can } = usePermissions();
  const [extra, setExtra] = useState<{ id: string; name: string }[]>([]);
  const list = [...(options?.clients ?? []), ...extra.filter((e) => !options?.clients.some((c) => c.id === e.id))];
  const create = can(CorePermission.ClientsCreate)
    ? { label: t('newClient'), render: ({ done, cancel }: { done: (id: string) => void; cancel: () => void }) => <ClientQuickAdd onCancel={cancel} onAdded={(c) => { setExtra([...extra, c]); done(c.id); }} /> }
    : undefined;
  return <FormField label={t('client')}>{(p) => <Combobox {...p} label={t('client')} clearable create={create} value={form.clientId} onChange={(v) => setForm({ ...form, clientId: v ?? '' })} options={list.map((c) => ({ value: c.id, label: c.name }))} placeholder={t('clientPlaceholder')} />}</FormField>;
}

function ManagerField({ form, setForm, initialName }: { form: ProjectForm; setForm: Setter; initialName: string | null }) {
  const { t, i18n } = useTranslation('projects');
  const [search, setSearch] = useState('');
  const people = useProjectPeople(useDebounced(search, 250), true);
  const found = (people.data ?? []).map((x) => ({ value: x.id, label: i18n.language === 'ar' ? x.nameAr : x.nameEn }));
  const options = form.managerUserId && !found.some((o) => o.value === form.managerUserId) && initialName ? [{ value: form.managerUserId, label: initialName }, ...found] : found;
  return <FormField label={t('manager')}>{(p) => <Combobox {...p} label={t('manager')} clearable value={form.managerUserId} onSearch={setSearch} onChange={(v) => setForm({ ...form, managerUserId: v ?? '' })} options={options} placeholder={t('managerPlaceholder')} />}</FormField>;
}

/** The inputs sit in their own component so that "touched" starts fresh every time the dialog opens. */
export function ProjectFields({ form, setForm, options, managerName, valueLocked }: { form: ProjectForm; setForm: Setter; options: ProjectOptionsDto | undefined; managerName: string | null; valueLocked: boolean }) {
  const { t, i18n } = useTranslation('projects');
  const rules = useRules();
  const name = useLiveError(form.name, rules.text(2));
  const set = (patch: Partial<ProjectForm>) => setForm({ ...form, ...patch });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={`${t('name')} *`} error={name.error}>{(p) => <Input {...p} onBlur={name.onBlur} value={form.name} onChange={(e) => set({ name: e.target.value })} />}</FormField>
      <FormField label={t('code')}>{(p) => <Input {...p} dir="ltr" value={form.zohoCode} onChange={(e) => set({ zohoCode: e.target.value })} />}</FormField>
      <ManagerField form={form} setForm={setForm} initialName={managerName} />
      <FormField label={t('portfolio')} hint={t('portfolioHint')}>{(p) => <Combobox {...p} label={t('portfolio')} clearable value={form.portfolioId} onChange={(v) => set({ portfolioId: v ?? '' })} options={(options?.portfolios ?? []).map((x) => ({ value: x.id, label: (i18n.language === 'ar' ? x.nameAr : x.nameEn) || x.nameAr }))} placeholder={t('portfolioPlaceholder')} />}</FormField>
      <div className="sm:col-span-2"><ClientField form={form} setForm={setForm} options={options} /></div>
      <FormField label={t('start')}>{(p) => <DateInput {...p} value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} />}</FormField>
      <FormField label={t('end')}>{(p) => <DateInput {...p} min={form.startDate || undefined} value={form.endDate} onChange={(e) => set({ endDate: e.target.value })} />}</FormField>
      <div className="sm:col-span-2"><ContractFields form={form} setForm={(next) => setForm({ ...form, ...next })} valueLocked={valueLocked} /></div>
    </div>
  );
}
