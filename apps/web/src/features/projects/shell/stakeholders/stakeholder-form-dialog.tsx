import type { StakeholderDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, Dialog, DialogFooter, FormField, Input } from '@/shared/ui';
import { useSaveStakeholder } from '../../api';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The inputs sit in their own component so that "touched" starts fresh every time the dialog opens. */
function Fields({ form, setForm, error }: { form: { name: string; email: string; phone: string }; setForm: (f: { name: string; email: string; phone: string }) => void; error: (field: string) => string | undefined }) {
  const { t } = useTranslation('projects');
  return (
    <>
      <FormField label={`${t('stake.name')} *`} error={error('name')}>{(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <FormField label={`${t('stake.email')} *`} hint={t('stake.emailHint')} error={error('email')}>{(p) => <Input {...p} dir="ltr" type="email" placeholder="name@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</FormField>
      <FormField label={t('stake.phone')}>{(p) => <Input {...p} dir="ltr" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}</FormField>
    </>
  );
}

function useStakeholderForm(projectId: string, item: StakeholderDto | null, onClose: () => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveStakeholder(projectId);
  const [form, setForm] = useState({ name: item?.name ?? '', email: item?.email ?? '', phone: item?.phone ?? '' });
  const guard = useSubmitGuard({
    name: form.name.trim().length < 2 ? tc('validation.minLength', { min: 2 }) : undefined,
    email: EMAIL.test(form.email.trim()) ? undefined : t('stake.emailInvalid'),
  });
  const submit = async () => {
    try {
      await save.mutateAsync({ ...(item && { id: item.id }), name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() || null });
      toast.success(t(item ? 'stake.saved' : 'stake.added'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return { form, setForm, submit, busy: save.isPending, guard };
}

/** «New stakeholder» / «Edit stakeholder»: name, e-mail (the login to the owner link, unique in the project) and phone. */
export function StakeholderFormDialog({ projectId, client, item, onClose }: { projectId: string; client: string | null; item: StakeholderDto | null; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { form, setForm, submit, busy, guard } = useStakeholderForm(projectId, item, onClose);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t(item ? 'stake.editTitle' : 'stake.newTitle')}>
      <div className="grid gap-4">
        {client && <p className="text-sm text-muted">{t('stake.fromClient', { client })}</p>}
        <Fields form={form} setForm={setForm} error={guard.error} />
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={busy} onClick={guard.run(submit)}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
