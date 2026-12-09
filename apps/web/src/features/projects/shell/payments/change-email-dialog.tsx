import type { ChangeEmailPreviewDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Dialog, DialogFooter, FormField, Input, MultiCombobox, Switch, Textarea } from '@/shared/ui';
import { useChangeEmailCall, useChangeEmailPreview } from '../../api';

interface Draft {
  to: string[];
  subject: string;
  body: string;
  attachPdf: boolean;
}

/** The window's fields: who gets it, the subject, the message (with the variables to insert) and the PDF switch. */
function EmailFields({ preview, draft, onChange, error }: { preview: ChangeEmailPreviewDto; draft: Draft; onChange: (d: Draft) => void; error: (field: string) => string | undefined }) {
  const { t } = useTranslation('projects');
  const options = preview.recipients.map((r) => ({ value: r.email, label: `${r.name} · ${r.email}`, hint: t(`payments.email.source.${r.source}`) }));
  return (
    <div className="grid gap-4">
      <FormField label={`${t('payments.email.to')} *`} hint={t('payments.email.toHint')} error={error('to')}>{(p) => <MultiCombobox {...p} label={t('payments.email.to')} values={draft.to} onChange={(to) => onChange({ ...draft, to })} options={options} />}</FormField>
      <FormField label={`${t('payments.email.subject')} *`} error={error('subject')}>{(p) => <Input {...p} maxLength={200} value={draft.subject} onChange={(e) => onChange({ ...draft, subject: e.target.value })} />}</FormField>
      <FormField label={t('payments.email.body')} hint={t('payments.email.bodyHint', { variables: preview.variables.join('  ') })}>{(p) => <Textarea {...p} rows={7} maxLength={5000} value={draft.body} onChange={(e) => onChange({ ...draft, body: e.target.value })} />}</FormField>
      <div className="flex items-center gap-3">
        <Switch checked={draft.attachPdf} onChange={(attachPdf) => onChange({ ...draft, attachPdf })} label={t('payments.email.attach')} />
        <span className="text-sm">{t('payments.email.attach')} <bdi dir="ltr" className="text-muted">{preview.pdfName}</bdi></span>
      </div>
    </div>
  );
}

function EmailForm({ projectId, changeId, preview, onClose }: { projectId: string; changeId: string; preview: ChangeEmailPreviewDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useChangeEmailCall(projectId, changeId);
  const [draft, setDraft] = useState<Draft>({ to: preview.recipients.map((r) => r.email), subject: preview.subject, body: preview.body, attachPdf: true });
  const [looking, setLooking] = useState(false);
  const guard = useSubmitGuard({ to: draft.to.length === 0 ? t('payments.email.problem.to') : undefined, subject: draft.subject.trim() === '' ? tc('validation.required') : undefined });
  const send = async () => {
    try {
      const out = await call.mutateAsync({ send: { ...draft, subject: draft.subject.trim() } });
      if (out.status === 'sent') toast.success(t('payments.email.sentOk'));
      else toast.warning(t('payments.email.sentFailed', { error: out.error ?? '' }));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <>
      {preview.recipients.length === 0 && <Alert tone="warning">{t('payments.email.noRecipients')}</Alert>}
      <EmailFields preview={preview} draft={draft} onChange={setDraft} error={guard.error} />
      {looking && <Alert tone="info"><b>{preview.renderedSubject}</b><p className="mt-2 whitespace-pre-line">{preview.renderedBody}</p></Alert>}
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button variant="secondary" onClick={() => setLooking(!looking)}>{t('payments.email.preview')}</Button>
        <Button disabled={call.isPending} onClick={guard.run(send)}>{t('payments.email.send')}</Button>
      </DialogFooter>
    </>
  );
}

/** «Send to the client»: pick the people (the client's address and the project's stakeholders), edit the subject and message, keep or drop the PDF, look at the result, send. */
export function ChangeEmailDialog({ projectId, changeId, title, onClose }: { projectId: string; changeId: string; title: string; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const preview = useChangeEmailPreview(projectId, changeId);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`${t('payments.email.title')} · ${title}`} wide>
      {preview.data ? <EmailForm projectId={projectId} changeId={changeId} preview={preview.data} onClose={onClose} /> : <p className="text-sm text-muted">{preview.error ? t('payments.email.loadFailed') : '…'}</p>}
    </Dialog>
  );
}
