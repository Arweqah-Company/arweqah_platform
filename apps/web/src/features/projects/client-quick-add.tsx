import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useSaveClient } from '@/features/clients';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, FormField, Input } from '@/shared/ui';

/** The small form that fills the client drop-down of the project form when «+ new client» is pressed: the client is added and chosen at once, nothing typed in the project form is lost (Enter adds, Escape goes back to the list). */
export function ClientQuickAdd({ onAdded, onCancel }: { onAdded: (client: { id: string; name: string }) => void; onCancel: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveClient();
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const guard = useSubmitGuard({ name: form.name.trim().length < 2 ? tc('validation.minLength', { min: 2 }) : undefined });
  const submit = guard.run(async () => {
    try {
      const saved = await save.mutateAsync({ name: form.name.trim(), email: form.email.trim() || null, phone: form.phone.trim() || null });
      toast.success(t('clientAdded', { name: saved.name }));
      onAdded({ id: saved.id, name: saved.name });
    } catch {
      /* shown inside the box */
    }
  });
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); }
  };
  return (
    <div role="group" aria-label={t('newClient')} onKeyDown={keys} className="flex w-[min(24rem,calc(100vw-3rem))] flex-col gap-3 p-3">
      {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
      <FormField label={`${t('clientName')} *`} error={guard.error('name')}>{(p) => <Input {...p} autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label={t('clientEmail')}>{(p) => <Input {...p} dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</FormField>
        <FormField label={t('clientPhone')}>{(p) => <Input {...p} dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}</FormField>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>{tc('actions.cancel')}</Button>
        <Button disabled={save.isPending} onClick={submit}>{t('addClient')}</Button>
      </div>
    </div>
  );
}
