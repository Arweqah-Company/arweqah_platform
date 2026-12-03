import type { ClientDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ApiError } from '@/core/api/api-client';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Alert, Dialog, FormField, Input, SaveBar } from '@/shared/ui';
import { useSaveClient } from './api';

interface Props {
  client: ClientDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isValid = (f: { name: string; email: string }) => f.name.trim().length >= 2 && (f.email.trim() === '' || EMAIL.test(f.email.trim()));

type ClientFormState = ReturnType<typeof useClientForm>;

/** The inputs sit in their own component so that "touched" starts fresh every time the dialog opens. */
function ClientFields({ form, setForm }: Pick<ClientFormState, 'form' | 'setForm'>) {
  const { t } = useTranslation('clients');
  const rules = useRules();
  const name = useLiveError(form.name, (v: string) => (v.trim() === '' ? t('nameRequired') : rules.text(2)(v)));
  const email = useLiveError(form.email, (v: string) => (v.trim() === '' || EMAIL.test(v.trim()) ? undefined : t('emailInvalid')));
  return (
    <>
      <FormField label={`${t('name')} *`} error={name.error}>{(p) => <Input {...p} placeholder={t('namePlaceholder')} onBlur={name.onBlur} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <FormField label={t('email')} error={email.error}>{(p) => <Input {...p} dir="ltr" type="email" placeholder="name@example.com" onBlur={email.onBlur} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</FormField>
      <FormField label={t('phone')}>{(p) => <Input {...p} dir="ltr" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}</FormField>
    </>
  );
}

function useClientForm(client: ClientDto | null, close: () => void) {
  const { t } = useTranslation('clients');
  const save = useSaveClient();
  const [form, setForm] = useState({ name: client?.name ?? '', email: client?.email ?? '', phone: client?.phone ?? '' });
  const submit = async () => {
    try {
      await save.mutateAsync({ id: client?.id, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() });
      toast.success(t(client ? 'saved' : 'added'));
      close();
    } catch {
      /* shown inside the dialog */
    }
  };
  return { form, setForm, save, submit, valid: isValid(form) };
}

export function ClientDialog({ client, open, onOpenChange }: Props) {
  const { t } = useTranslation('clients');
  const { t: tc } = useTranslation();
  const { form, setForm, save, submit, valid } = useClientForm(client, () => onOpenChange(false));
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={client ? t('edit') : t('new')}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{save.error instanceof ApiError && save.error.code === 'CLIENT_NAME_TAKEN' ? t('exists') : errorMessage(tc, save.error)}</Alert>}
        <ClientFields form={form} setForm={setForm} />
        <SaveBar onCancel={() => onOpenChange(false)} onSave={() => void submit()} disabled={!valid || save.isPending} />
      </div>
    </Dialog>
  );
}
