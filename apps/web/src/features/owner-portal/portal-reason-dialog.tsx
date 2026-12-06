import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Alert, Button, Dialog, DialogFooter, FormField, Textarea } from '@/shared/ui';
import { PortalError } from './api';

/** An action that needs a reason (a rejection, a comment): the reason is required, and the person is told whose name and when the action will be recorded under. It cannot be taken back. */
export function ReasonDialog({ title, label, confirm, name, busy, error, onSubmit, onClose }: { title: string; label: string; confirm: string; name: string; busy: boolean; error: unknown; onSubmit: (reason: string) => void; onClose: () => void }) {
  const { t } = useTranslation('owner-portal');
  const { t: tc } = useTranslation();
  const rules = useRules();
  const [reason, setReason] = useState('');
  const live = useLiveError(reason, rules.text(3));
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={title} description={t('act.recorded', { name })}>
      <div className="grid gap-4">
        <FormField label={`${label} *`} error={live.error}>{(p) => <Textarea {...p} rows={4} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} onBlur={live.onBlur} />}</FormField>
        {error instanceof PortalError && <Alert tone="danger">{error.status === 422 ? t('act.changed') : t('unavailable')}</Alert>}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={busy || reason.trim().length < 3} onClick={() => onSubmit(reason.trim())}>{confirm}</Button>
      </DialogFooter>
    </Dialog>
  );
}
