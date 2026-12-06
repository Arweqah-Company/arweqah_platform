import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Alert, Button, Dialog, DialogFooter, FormField, Input, Select, Textarea } from '@/shared/ui';
import { PortalError, usePortalAct, usePortalMe } from './api';

function NewRequestForm({ token, onClose }: { token: string; onClose: () => void }) {
  const { t } = useTranslation('owner-portal');
  const { t: tc } = useTranslation();
  const rules = useRules();
  const act = usePortalAct(token);
  const me = usePortalMe(token);
  const [form, setForm] = useState({ type: 'info', title: '', description: '' });
  const title = useLiveError(form.title, rules.text(3));
  return (
    <>
      <p className="mb-4 text-sm text-muted">{t('act.recorded', { name: me.data?.person.name ?? '' })}</p>
      <div className="grid gap-4">
        <FormField label={`${t('requests.type')} *`}>{(p) => <Select {...p} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="info">{t('requests.types.info')}</option><option value="approval">{t('requests.types.approval')}</option></Select>}</FormField>
        <FormField label={`${t('requests.titleField')} *`} error={title.error}>{(p) => <Input {...p} maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} onBlur={title.onBlur} />}</FormField>
        <FormField label={t('requests.description')}>{(p) => <Textarea {...p} rows={4} maxLength={4000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</FormField>
        {act.error instanceof PortalError && <Alert tone="danger">{act.error.status === 422 ? t('act.notAllowed') : t('unavailable')}</Alert>}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={act.isPending || form.title.trim().length < 3} onClick={() => act.mutate({ path: 'requests', body: { type: form.type, title: form.title.trim(), description: form.description.trim() } }, { onSuccess: onClose })}>{t('act.send')}</Button>
      </DialogFooter>
    </>
  );
}

/** «New request»: shown only while the project manager lets the owner party start requests. */
export function NewRequestButton({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="mb-3" onClick={() => setOpen(true)}><Plus className="size-4" aria-hidden />{t('act.newRequest')}</Button>
      {open && <Dialog open onOpenChange={(o) => !o && setOpen(false)} title={t('act.newRequest')} wide><NewRequestForm token={token} onClose={() => setOpen(false)} /></Dialog>}
    </>
  );
}
