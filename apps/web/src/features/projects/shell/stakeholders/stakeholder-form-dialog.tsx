import type { StakeholderDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Button, Dialog, DialogFooter, FormField, Input } from '@/shared/ui';
import { useSaveStakeholder } from '../../api';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The inputs sit in their own component so that "touched" starts fresh every time the dialog opens. */
function Fields({ form, setForm }: { form: { name: string; email: string; phone: string }; setForm: (f: { name: string; email: string; phone: string }) => void }) {
  const { t } = useTranslation('projects');
  const rules = useRules();
  const name = useLiveError(form.name, rules.text(2));
  const email = useLiveError(form.email, (v: string) => (EMAIL.test(v.trim()) ? undefined : t('stake.emailInvalid')));
  return (
    <>
      <FormField label={`${t('stake.name')} *`} error={name.error}>{(p) => <Input {...p} onBlur={name.onBlur} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <FormField label={`${t('stake.email')} *`} hint={t('stake.emailHint')} error={email.error}>{(p) => <Input {...p} dir="ltr" type="email" placeholder="name@example.com" onBlur={email.onBlur} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</FormField>
      <FormField label={t('stake.phone')}>{(p) => <Input {...p} dir="ltr" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}</FormField>
    </>
  );
}

function useStakeholderForm(projectId: string, item: StakeholderDto | null, onClose: () => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveStakeholder(projectId);
  const [form, setForm] = useState({ name: item?.name ?? '', email: item?.email ?? '', phone: item?.phone ?? '' });
  const submit = async () => {
    try {
      await save.mutateAsync({ ...(item && { id: item.id }), name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() || null });
      toast.success(t(item ? 'stake.saved' : 'stake.added'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return { form, setForm, submit, busy: save.isPending, valid: form.name.trim().length >= 2 && EMAIL.test(form.email.trim()) };
}

/** «New stakeholder» / «Edit stakeholder»: name, e-mail (the login to the owner link, unique in the project) and phone. */
export function StakeholderFormDialog({ projectId, client, item, onClose }: { projectId: string; client: string | null; item: StakeholderDto | null; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { form, setForm, submit, busy, valid } = useStakeholderForm(projectId, item, onClose);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t(item ? 'stake.editTitle' : 'stake.newTitle')}>
      <div className="grid gap-4">
        {client && <p className="text-sm text-muted">{t('stake.fromClient', { client })}</p>}
        <Fields form={form} setForm={setForm} />
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={!valid || busy} onClick={submit}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
