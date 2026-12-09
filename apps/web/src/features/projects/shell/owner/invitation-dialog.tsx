import type { OwnerInvitationPreviewDto } from '@arweqah-platform/shared';
import { OWNER_INVITATION_PASSWORD_VARIABLE } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Dialog, DialogFooter, FormField, Input, MultiCombobox, Switch, Textarea } from '@/shared/ui';
import { useOwnerInvitationPreview, useSendOwnerInvitation } from '../../api';

interface Draft {
  to: string[];
  subject: string;
  body: string;
  separatePassword: boolean;
}

function InvitationFields({ preview, draft, onChange, error }: { preview: OwnerInvitationPreviewDto; draft: Draft; onChange: (d: Draft) => void; error: (field: string) => string | undefined }) {
  const { t } = useTranslation('projects');
  const options = preview.recipients.map((r) => ({ value: r.id, label: `${r.name} · ${r.email}`, hint: r.hasAccess ? t('owner.invite.hasAccess') : t('owner.invite.noAccess') }));
  const missing = !draft.separatePassword && !draft.body.includes(OWNER_INVITATION_PASSWORD_VARIABLE);
  return (
    <div className="grid gap-4">
      <FormField label={`${t('owner.invite.to')} *`} hint={t('owner.invite.toHint')} error={error('to')}>{(p) => <MultiCombobox id={p.id} invalid={p['aria-invalid']} aria-describedby={p['aria-describedby']} label={t('owner.invite.to')} values={draft.to} onChange={(to) => onChange({ ...draft, to })} options={options} />}</FormField>
      <FormField label={`${t('owner.invite.subject')} *`} error={error('subject')}>{(p) => <Input {...p} maxLength={200} value={draft.subject} onChange={(e) => onChange({ ...draft, subject: e.target.value })} />}</FormField>
      <FormField label={`${t('owner.invite.body')} *`} hint={t('owner.invite.bodyHint', { variables: preview.variables.join('  ') })} error={error('body')}>{(p) => <Textarea {...p} rows={9} maxLength={5000} value={draft.body} onChange={(e) => onChange({ ...draft, body: e.target.value })} />}</FormField>
      <Switch checked={draft.separatePassword} onChange={(separatePassword) => onChange({ ...draft, separatePassword })} label={t('owner.invite.separate')} />
      {missing && <Alert tone="warning">{t('owner.invite.passwordMissing')}</Alert>}
      <Alert tone="info">{t('owner.invite.newPassword')}</Alert>
    </div>
  );
}

function InvitationForm({ projectId, preview, initial, onClose }: { projectId: string; preview: OwnerInvitationPreviewDto; initial: string[]; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const send = useSendOwnerInvitation(projectId);
  const [draft, setDraft] = useState<Draft>({ to: initial, subject: preview.subject, body: preview.body, separatePassword: false });
  const [looking, setLooking] = useState(false);
  const guard = useSubmitGuard({
    to: draft.to.length === 0 ? t('owner.invite.problem.to') : undefined,
    subject: draft.subject.trim() === '' ? tc('validation.required') : undefined,
    body: !draft.separatePassword && !draft.body.includes(OWNER_INVITATION_PASSWORD_VARIABLE) ? t('owner.invite.problem.body') : undefined,
  });
  const submit = async () => {
    try {
      const out = await send.mutateAsync({ ...draft, subject: draft.subject.trim() });
      if (out.status === 'sent') toast.success(t('owner.invite.sentOk', { count: out.recipients.length }));
      else toast.warning(t('owner.invite.sentSome', { failed: out.recipients.filter((r) => !r.sent).length }));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <>
      <InvitationFields preview={preview} draft={draft} onChange={setDraft} error={guard.error} />
      {looking && <Alert tone="info"><b>{preview.renderedSubject}</b><p className="mt-2 whitespace-pre-line">{preview.renderedBody}</p></Alert>}
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button variant="secondary" onClick={() => setLooking(!looking)}>{t('owner.invite.preview')}</Button>
        <Button disabled={send.isPending} onClick={guard.run(submit)}>{t('owner.invite.send')}</Button>
      </DialogFooter>
    </>
  );
}

/** «Send the invitation»: pick the people (each gets a new password), edit the message with its variables, choose to send the password apart, look at the result, send. */
export function InvitationDialog({ projectId, initial = [], onClose }: { projectId: string; initial?: string[]; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const preview = useOwnerInvitationPreview(projectId);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('owner.invite.title')} wide>
      {preview.data ? <InvitationForm projectId={projectId} preview={preview.data} initial={initial} onClose={onClose} /> : <p className="text-sm text-muted">{preview.error ? t('owner.invite.loadFailed') : '…'}</p>}
    </Dialog>
  );
}
