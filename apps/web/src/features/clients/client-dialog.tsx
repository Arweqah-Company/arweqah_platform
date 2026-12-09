import type { ClientDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ApiError } from '@/core/api/api-client';
import { errorMessage } from '@/shared/lib/error-message';
import { useRules } from '@/shared/lib/live-validation';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Dialog, FormField, Input, SaveBar } from '@/shared/ui';
import { useSaveClient } from './api';

interface Props {
  client: ClientDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type ClientFormState = ReturnType<typeof useClientForm>;

/** The inputs: each message sits under its own field once save was pressed. */
function ClientFields({ form, setForm, guard }: Pick<ClientFormState, 'form' | 'setForm' | 'guard'>) {
  const { t } = useTranslation('clients');
  return (
    <>
      <FormField label={`${t('name')} *`} error={guard.error('name')}>{(p) => <Input {...p} placeholder={t('namePlaceholder')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <FormField label={t('email')} error={guard.error('email')}>{(p) => <Input {...p} dir="ltr" type="email" placeholder="name@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</FormField>
      <FormField label={t('phone')}>{(p) => <Input {...p} dir="ltr" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}</FormField>
    </>
  );
}

function useClientForm(client: ClientDto | null, close: () => void) {
  const { t } = useTranslation('clients');
  const rules = useRules();
  const save = useSaveClient();
  const [form, setForm] = useState({ name: client?.name ?? '', email: client?.email ?? '', phone: client?.phone ?? '' });
  const guard = useSubmitGuard({
    name: form.name.trim() === '' ? t('nameRequired') : rules.text(2)(form.name),
    email: form.email.trim() === '' || EMAIL.test(form.email.trim()) ? undefined : t('emailInvalid'),
  });
  const submit = async () => {
    try {
      await save.mutateAsync({ id: client?.id, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() });
      toast.success(t(client ? 'saved' : 'added'));
      close();
    } catch {
      /* shown inside the dialog */
    }
  };
  return { form, setForm, save, submit, guard };
}

export function ClientDialog({ client, open, onOpenChange }: Props) {
  const { t } = useTranslation('clients');
  const { t: tc } = useTranslation();
  const { form, setForm, save, submit, guard } = useClientForm(client, () => onOpenChange(false));
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={client ? t('edit') : t('new')}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{save.error instanceof ApiError && save.error.code === 'CLIENT_NAME_TAKEN' ? t('exists') : errorMessage(tc, save.error)}</Alert>}
        <ClientFields form={form} setForm={setForm} guard={guard} />
        <SaveBar onCancel={() => onOpenChange(false)} onSave={guard.run(submit)} disabled={save.isPending} />
      </div>
    </Dialog>
  );
}
